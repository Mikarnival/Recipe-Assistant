from test_recipe_management import payload

DAY = "2026-12-27"
MENU = f"/api/menus/{DAY}"
SHOPPING = f"/api/shopping/{DAY}"


def create(client, title, dish_type, ingredients=None):
    fields = {"title": title, "dish_type": dish_type}
    if ingredients is not None:
        fields["ingredients"] = ingredients
    response = client.post("/api/library/recipes", json=payload(**fields))
    assert response.status_code == 201
    return response.json()["id"]


def amount(name, quantity, unit=""):
    return {"name": name, "quantity": quantity, "unit": unit}


def test_generation_reserves_exact_slots_and_rejects_insufficient_matches(client):
    meat = create(client, "Chicken", "Meat")
    vegetable = create(client, "Cabbage", "Vegetable")
    rules = {"slots": [{"servings": 2}, {"dish_type": " meat ", "servings": 3}, {"dish_type": "Vegetable", "servings": 4}]}
    response = client.post(MENU, json=rules)
    assert response.status_code == 201
    dishes = response.json()["dishes"]
    assert [dish["recipe_id"] for dish in dishes[1:]] == [meat, vegetable]
    assert len({dish["recipe_id"] for dish in dishes}) == 3
    assert [dish["servings"] for dish in dishes] == [2, 3, 4]
    assert client.get("/api/menus").json() == [DAY]
    assert client.post(MENU, json=rules).status_code == 409
    missing = f"/api/menus/2026-12-28"
    assert client.post(missing, json={"slots": [{"dish_type": "Fish", "servings": 2}]}).status_code == 409
    assert client.get(missing).status_code == 404


def test_replace_isolated_slot_and_save_servings_with_revision_checks(client):
    alternatives = {create(client, name, "Meat") for name in ("Chicken", "Beef")}
    create(client, "Cabbage", "Vegetable")
    menu = client.post(MENU, json={"slots": [
        {"dish_type": "Meat", "servings": 3}, {"dish_type": "Vegetable", "servings": 4},
    ]}).json()
    original = menu["dishes"]
    response = client.post(f"{MENU}/dishes/0/replacement", json={"version": menu["version"]})
    assert response.status_code == 200
    next_menu = response.json()
    assert next_menu["dishes"][0]["recipe_id"] in alternatives - {original[0]["recipe_id"]}
    assert next_menu["dishes"][0]["servings"] == 3
    assert next_menu["dishes"][1] == original[1]
    assert client.patch(f"{MENU}/dishes/0", json={"version": menu["version"], "servings": 8}).status_code == 409
    assert client.post(f"{MENU}/dishes/1/replacement", json={"version": next_menu["version"]}).status_code == 409
    assert client.get(MENU).json() == next_menu
    changed = client.patch(f"{MENU}/dishes/1", json={"version": next_menu["version"], "servings": 7}).json()
    assert [dish["servings"] for dish in changed["dishes"]] == [3, 7]
    assert client.delete(MENU, params={"version": changed["version"]}).status_code == 204
    recreated = client.post(MENU, json={"slots": [{"servings": 2}]}).json()
    assert recreated["version"] != menu["version"]
    assert client.delete(MENU, params={"version": menu["version"]}).status_code == 409


def test_shopping_aggregates_scaled_units_and_keeps_unknown_or_incompatible_amounts(client):
    meat = create(client, "Chicken", "Meat", [
        amount(" Flour ", 0.5, "kg"), amount("Stock", 1, "l"),
        amount("Salt", None), amount("Pepper", 1, "pinch"), amount("Flour", 2, "ml"),
    ])
    create(client, "Cabbage", "Vegetable", [
        amount("flour", 250, "grams"), amount("stock", 400, "ml"),
        amount("salt", None), amount("pepper", 1, "pinch"),
    ])
    menu = client.post(MENU, json={"slots": [
        {"dish_type": "Meat", "servings": 4}, {"dish_type": "Vegetable", "servings": 1},
    ]}).json()
    # Saved menus are snapshots, even if an old recipe is removed from the library.
    assert client.delete(f"/api/recipes/{meat}").status_code == 204
    response = client.post(SHOPPING)
    assert response.status_code == 201
    shopping = response.json()
    assert [(row["name"].casefold(), row["quantity"], row["unit"]) for row in shopping["items"]] == [
        ("flour", 1125, "g"), ("stock", 2200, "ml"), ("salt", None, ""),
        ("pepper", 2, "pinch"), ("flour", 4, "ml"), ("salt", None, ""), ("pepper", 0.5, "pinch"),
    ]
    assert client.post(SHOPPING).status_code == 409
    assert client.get("/api/shopping").json() == [DAY]
    assert client.delete(MENU, params={"version": menu["version"]}).status_code == 204
    assert client.get(SHOPPING).json() == shopping


def test_shopping_edits_statuses_removals_and_stale_saves(client):
    create(client, "Cabbage", "Vegetable")
    assert client.post(SHOPPING).status_code == 404
    client.post(MENU, json={"slots": [{"dish_type": "Vegetable", "servings": 2}]})
    generated = client.post(SHOPPING).json()
    edited = [
        generated["items"][0] | {"status": "purchased", "quantity": 2},
        amount("Olive oil", None) | {"id": "manual-1", "status": "available"},
    ]
    response = client.put(SHOPPING, json={"version": generated["version"], "items": edited})
    assert response.status_code == 200
    assert client.get(SHOPPING).json()["items"] == edited
    assert client.put(SHOPPING, json={"version": generated["version"], "items": []}).status_code == 409
    duplicate = client.put(SHOPPING, json={"version": response.json()["version"], "items": [edited[0], edited[0]]})
    assert duplicate.status_code == 422


def test_delete_shopping_keeps_menu_and_recipe_and_requires_explicit_regeneration(client):
    recipe_id = create(client, "Cabbage", "Vegetable", [amount("Cabbage", 200, "g")])
    recipe_url = f"/api/library/recipes/{recipe_id}"
    recipe = client.get(recipe_url).json()
    menu = client.post(MENU, json={"slots": [{"dish_type": "Vegetable", "servings": 2}]}).json()
    shopping = client.post(SHOPPING).json()
    items = shopping["items"] + [amount("Manual item", 1) | {"id": "manual"}]
    saved = client.put(SHOPPING, json={"version": shopping["version"], "items": items}).json()

    deleted = client.delete(SHOPPING, params={"version": saved["version"]})
    assert deleted.status_code == 204
    assert deleted.content == b""
    assert client.get(SHOPPING).status_code == 404
    assert client.get(f"{SHOPPING}/reconciliation").status_code == 404
    assert client.get("/api/shopping").json() == []
    assert client.get(MENU).json() == menu
    assert client.get(recipe_url).json() == recipe
    assert client.delete(SHOPPING, params={"version": saved["version"]}).status_code == 404

    changed = client.patch(MENU, json={"version": menu["version"], "servings": 4})
    assert changed.status_code == 200
    assert client.get(SHOPPING).status_code == 404
    assert client.get("/api/shopping").json() == []
    regenerated = client.post(SHOPPING)
    assert regenerated.status_code == 201
    assert [(item["name"], item["quantity"]) for item in regenerated.json()["items"]] == [("Cabbage", 400)]
    assert regenerated.json()["version"] != saved["version"]


def test_delete_shopping_rejects_revisions_from_an_edited_or_replaced_list(client):
    create(client, "Cabbage", "Vegetable")
    client.post(MENU, json={"slots": [{"dish_type": "Vegetable", "servings": 2}]})
    shopping = client.post(SHOPPING).json()
    saved = client.put(SHOPPING, json={"version": shopping["version"], "items": []}).json()
    assert client.delete(SHOPPING, params={"version": shopping["version"]}).status_code == 409
    assert client.get(SHOPPING).json() == saved

    assert client.delete(SHOPPING, params={"version": saved["version"]}).status_code == 204
    regenerated = client.post(SHOPPING).json()
    assert client.delete(SHOPPING, params={"version": saved["version"]}).status_code == 409
    assert client.get(SHOPPING).json() == regenerated
