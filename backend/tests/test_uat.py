from copy import deepcopy
from datetime import date

from app.db_models import ShoppingList
from app.household_models import MenuSlot
from app.planning import match_slots
from test_recipe_management import payload

DAY = "2026-12-29"
MENU = f"/api/menus/{DAY}"
SHOP = f"/api/shopping/{DAY}"


def create(client, name, roles, ingredients=None):
    data = payload(title=name, cuisines=["Chinese", "Italian"], menu_roles=roles)
    if ingredients:
        data["ingredients"] = ingredients
    response = client.post("/api/library/recipes", json=data)
    assert response.status_code == 201
    return response.json()


def seed_menu(client):
    create(client, "Soup", ["Main"], [
        {"name": "Flour", "quantity": 0.1, "unit": "kg"},
        {"name": "Salt", "quantity": None, "unit": ""},
    ])
    response = client.post(MENU, json={"slots": [{"dish_type": "Main", "servings": 2}]})
    assert response.status_code == 201
    return response.json()


def change(client, menu, servings):
    response = client.patch(MENU, json={"version": menu["version"], "servings": servings})
    assert response.status_code == 200
    return response.json()


def test_augmenting_path_resolves_flexible_roles_and_prevents_duplicates(client, db, monkeypatch):
    from app.db_models import Recipe
    a = create(client, "Flexible AC", ["A", "C"])
    b = create(client, "Flexible ABC", ["A", "B", "C"])
    c = create(client, "Only B", ["B"])
    monkeypatch.setattr("app.planning.shuffle", lambda _: None)
    slots = [MenuSlot(dish_type=role, servings=2) for role in "ABC"]
    catalog = [db.get(Recipe, dish["id"]) for dish in (a, b, c)]
    assert [dish.id for dish in match_slots(catalog, slots)] == [b["id"], c["id"], a["id"]]
    rules = {"slots": [slot.model_dump() for slot in slots]}
    response = client.post(MENU, json=rules)
    assert response.status_code == 201
    assert len({item["recipe_id"] for item in response.json()["dishes"]}) == 3
    impossible = {"slots": [MenuSlot(dish_type="A", servings=2).model_dump()] * 3}
    assert client.post("/api/menus/2026-12-30", json=impossible).status_code == 409
    invalid = {"slots": [{"dish_type": "A", "servings": 0}]}
    assert client.post("/api/menus/2026-12-30", json=invalid).status_code == 422


def test_classification_survives_legacy_edits_and_amounts_scale_from_original(client):
    dish = create(client, "Tomato and egg", ["Protein", "Vegetable", "protein"])
    assert dish["cuisines"] == ["Chinese", "Italian"]
    assert dish["menu_roles"] == ["Protein", "Vegetable"]
    old_url = f"/api/recipes/{dish['id']}"
    new_url = f"/api/library/recipes/{dish['id']}"
    legacy = client.get(old_url).json()
    assert "menu_roles" not in legacy
    assert client.put(old_url, json=legacy | {"title": "Egg with tomato"}).status_code == 200
    assert client.get(new_url).json()["menu_roles"] == dish["menu_roles"]
    for servings, quantity in ((8, 2), (3, .75), (2, .5)):
        amounts = client.get(new_url + "/amounts", params={"servings": servings}).json()
        assert [row["quantity"] for row in amounts] == [quantity, None]


def test_pristine_shopping_tracks_servings_and_regeneration(client):
    menu = seed_menu(client)
    initial = client.post(SHOP).json()
    menu = change(client, menu, 6)
    totals = client.get(MENU + "/requirements").json()
    assert [row["quantity"] for row in totals["dishes"][0]] == [.3, None]
    assert [row["quantity"] for row in totals["requirements"]] == [300, None]
    current = client.get(SHOP).json()
    assert current["version"] != initial["version"]
    assert current["items"][0]["id"] == initial["items"][0]["id"]
    assert current["items"][0]["quantity"] == 300
    assert client.get(SHOP + "/reconciliation").json() is None
    response = client.put(MENU, json={"version": menu["version"], "slots": [{"dish_type": "Main", "servings": 2}]})
    assert response.status_code == 200
    assert client.get(SHOP).json()["items"][0]["quantity"] == 100


def test_reconciliation_preserves_edits_manual_items_and_splits_increases(client):
    menu = seed_menu(client)
    shopping = client.post(SHOP).json()
    edited = deepcopy(shopping["items"])
    edited[0]["status"] = "purchased"
    edited[1]["status"] = "available"
    edited.append({"id": "manual", "name": "Milk", "quantity": 1, "unit": "l", "status": "needed"})
    saved = client.put(SHOP, json={"version": shopping["version"], "items": edited}).json()
    menu = change(client, menu, 4)
    assert client.get(SHOP).json() == saved
    preview = client.get(SHOP + "/reconciliation").json()
    assert preview["previous"][0]["quantity"] == 100
    assert preview["requirements"][0]["quantity"] == 200
    assert [(item["quantity"], item["status"]) for item in preview["proposed"] if item["name"] == "Flour"] == [
        (100, "purchased"), (100, "needed"),
    ]
    assert preview["proposed"][0]["source_key"] == preview["proposed"][-1]["source_key"]
    apply = {key: preview[key] for key in ("version", "menu_version")}
    assert client.post(SHOP + "/reconciliation", json=apply).status_code == 200
    assert client.post(SHOP + "/reconciliation", json=apply).status_code == 409
    updated = client.get(SHOP).json()["items"]
    assert next(item for item in updated if item["id"] == "manual") == edited[-1]
    assert [item["status"] for item in updated if item["name"] == "Salt"] == ["available"]
    menu = change(client, menu, 1)
    preview = client.get(SHOP + "/reconciliation").json()
    client.post(SHOP + "/reconciliation", json={key: preview[key] for key in ("version", "menu_version")})
    change(client, menu, 4)
    preview = client.get(SHOP + "/reconciliation").json()
    assert sum(item["quantity"] for item in preview["proposed"] if item["name"] == "Flour" and item["status"] == "needed") == 100


def test_legacy_and_deleted_shopping_items_are_preserved(client, db):
    menu = seed_menu(client)
    legacy = {"id": "legacy", "name": "Personal item", "quantity": None, "unit": "", "status": "available"}
    db.add(ShoppingList(day=date.fromisoformat(DAY), version="old", items=[legacy]))
    db.commit()
    preview = client.get(SHOP + "/reconciliation").json()
    assert preview["legacy"] is True
    assert preview["proposed"][0]["id"] == "legacy"
    applied = client.post(SHOP + "/reconciliation", json={"version": "old", "menu_version": menu["version"]}).json()
    items = [item for item in applied["items"] if item["name"] != "Flour"]
    assert client.put(SHOP, json={"version": applied["version"], "items": items}).status_code == 200
    change(client, menu, 4)
    proposed = client.get(SHOP + "/reconciliation").json()["proposed"]
    assert [(item["name"], item["quantity"]) for item in proposed if item["name"] == "Flour"] == [("Flour", 100)]
    assert proposed[0]["id"] == "legacy"


def test_replacement_updates_pristine_list_without_retaining_removed_requirements(client):
    create(client, "Rice", ["Side"], [{"name": "Rice", "quantity": 100, "unit": "g"}])
    create(client, "Carrots", ["Side"], [{"name": "Carrots", "quantity": 150, "unit": "g"}])
    menu = client.post(MENU, json={"slots": [{"dish_type": "Side", "servings": 2}]}).json()
    initial = client.post(SHOP).json()
    replaced = client.post(f"{MENU}/dishes/0/replacement", json={"version": menu["version"]})
    assert replaced.status_code == 200
    latest = client.get(SHOP).json()
    assert len(latest["items"]) == 1
    assert latest["items"][0]["name"] != initial["items"][0]["name"]
    assert client.get(SHOP + "/reconciliation").json() is None


def test_manual_quantity_edit_is_preserved_and_stale_menu_preview_is_rejected(client):
    menu = seed_menu(client)
    shopping = client.post(SHOP).json()
    changed = deepcopy(shopping["items"])
    changed[0] |= {"quantity": 60, "name": "Bread flour", "group": "Baking"}
    assert client.put(SHOP, json={"version": shopping["version"], "items": changed}).status_code == 200
    menu = change(client, menu, 4)
    preview = client.get(SHOP + "/reconciliation").json()
    change(client, menu, 6)
    stale = {key: preview[key] for key in ("version", "menu_version")}
    assert client.post(SHOP + "/reconciliation", json=stale).status_code == 409
    preview = client.get(SHOP + "/reconciliation").json()
    flour = [(row["name"], row["quantity"]) for row in preview["proposed"] if row["name"] != "Salt"]
    assert flour == [("Bread flour", 60), ("Flour", 200)]
    assert preview["proposed"][0]["group"] == "Baking"


def test_legacy_list_updates_only_if_it_exactly_matches_the_old_requirements(client, db):
    menu = seed_menu(client)
    db.add(ShoppingList(day=date.fromisoformat(DAY), version="old", items=[
        {"id": "keep-flour-id", "name": "Flour", "quantity": 100, "unit": "g", "status": "needed"},
        {"id": "keep-salt-id", "name": "Salt", "quantity": None, "unit": "", "status": "needed"},
    ]))
    db.commit()
    change(client, menu, 4)
    rows = client.get(SHOP).json()["items"]
    assert rows[0]["id"] == "keep-flour-id"
    assert [row["quantity"] for row in rows] == [200, None]
    assert client.get(SHOP + "/reconciliation").json() is None
