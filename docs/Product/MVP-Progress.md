# Household MVP development progress

Base commit `5b4c06b` (PR #42). Branch `feature/household-mvp`.

| Milestone | Work and verification |
|---|---|
| 1. Recipe management and structured import | Verified. Web manages recipe metadata and has a validated JSON preview. The legacy API keeps its response shape. |
| 2. Daily menus | Verified. One saved menu per date supports configurable dish slots, servings, and individual replacement. |
| 3. Ingredient aggregation and shopping | Verified. Backend consolidation feeds saved shopping lists with editable rows and status. |
| 4. Release verification | Passed 70 backend tests, 28 frontend tests, 3 Playwright tests, TypeScript checks, and the production build. |

Use the existing FastAPI service, Alembic migrations, and two independent frontends. Keep local data and configuration outside commits. The household MVP is for private use.

## Decisions

- The extended recipe API lives under `/api/library`. The Mini Program keeps its existing API paths and measured ingredient shape. Unmeasured ingredients are stored separately and shown in the extended recipe.
- JSON preview uses the same draft schema as editing. A future extractor can supply that schema and reuse validation and user review before any write.
- Menu entries snapshot recipe data when selected so a saved menu remains usable after a recipe is edited or deleted. The backend reserves exact dish-type matches before filling open slots. Saves use revision tokens to reject stale edits.
- A shopping list starts from a saved menu and then becomes an independent snapshot. Recipe and menu edits leave manual changes, purchased items, and available items intact.
- Ingredient names use Unicode normalization, case folding, and collapsed whitespace. Known mass, metric volume, and count units merge independently. Unknown units and unknown amounts stay separate.

## Resume

Start with `git status --short --branch`. Preserve the two local JSON drafts, the SQLite database, and `.codex/`. The MVP is ready for local review. The [README](../../README.md) contains Git Bash test and startup commands.

## Verification and manual acceptance

- Alembic upgraded a fresh database and a disposable copy of the existing database to `2d58cf190ab3`. All original recipe and child rows matched. `alembic check` and SQLite integrity checks passed. The original local database matched its pre-test snapshot.
- At 390 px, Chromium exercised JSON review, recipe editing, daily menu generation, servings adjustment, shopping aggregation, saving, copying, and recipe deletion. Reopening the shopping list verified persistence.
- For local acceptance, create a recipe with a dish type, review a valid JSON import, and try an invalid quantity. Generate a menu with a matching rule and an impossible rule. Replace a dish, change its servings, and generate the shopping list. Add and remove an item, set both statuses, save, reopen, and copy. Open the Mini Program against the same controlled backend to check the original library flow.
