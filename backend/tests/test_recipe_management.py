def payload(**changes):
    return {
        "title": "Baked squash",
        "category": "Main",
        "servings": 2,
        "ingredients": [
            {"name": "Squash", "quantity": 0.5, "unit": "kg"},
            {"name": "Salt", "quantity": None, "unit": ""},
        ],
        "steps": [{"instruction": "Roast until tender."}],
        "cuisine": "German",
        "dish_type": "Vegetable",
        "tags": ["Weeknight"],
        "preparation_minutes": 5,
        "cooking_minutes": 30,
    } | changes


def test_preview_validates_without_saving_or_reusing_export_identity(client):
    before = len(client.get("/api/recipes").json())
    response = client.post("/api/library/recipe-preview", json=payload(id="recipe-001", is_favorite=True))
    assert response.status_code == 200
    assert {"id", "is_favorite"}.isdisjoint(response.json())
    assert len(client.get("/api/recipes").json()) == before
    invalid = client.post("/api/library/recipe-preview", json=payload(
        servings=0, ingredients=[{"name": "Salt", "quantity": 2}],
    ))
    assert invalid.status_code == 422
    assert {tuple(issue["loc"]) for issue in invalid.json()["detail"]} >= {
        ("body", "servings"), ("body", "ingredients", 0, "unit"),
    }


def test_managed_writes_and_legacy_edits_keep_shared_recipe(client):
    created = client.post("/api/library/recipes", json=payload())
    assert created.status_code == 201
    recipe = created.json()
    legacy_url = f"/api/recipes/{recipe['id']}"
    managed_url = f"/api/library/recipes/{recipe['id']}"
    assert recipe["ingredients"][1]["quantity"] is None
    assert recipe["cooking_minutes"] == 30
    legacy = client.get(legacy_url).json()
    assert "cuisine" not in legacy
    assert legacy["ingredients"] == payload()["ingredients"][:1]
    legacy["title"] = "Roasted squash"
    assert client.put(legacy_url, json=legacy).status_code == 200
    assert client.put(f"{legacy_url}/favorite", json={"is_favorite": True}).status_code == 200
    managed = client.get(managed_url).json()
    assert managed["title"] == "Roasted squash"
    assert managed["tags"] == ["Weeknight"]
    assert managed["ingredients"][1]["name"] == "Salt"
    updated = client.put(managed_url, json=payload(cooking_minutes=20)).json()
    assert updated["cooking_minutes"] == 20
    assert updated["is_favorite"] is True
    assert client.delete(legacy_url).status_code == 204
    assert client.get(managed_url).status_code == 404


def test_unknown_only_recipe_preserves_unknown_amount(client):
    response = client.post("/api/library/recipes", json=payload(ingredients=[{"name": "Salt", "quantity": None}]))
    assert response.status_code == 201
    assert response.json()["ingredients"] == [{"name": "Salt", "quantity": None, "unit": ""}]
