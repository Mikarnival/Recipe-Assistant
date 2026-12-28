# Recipe Assistant

A recipe assistant designed to make cooking instructions easier to follow, especially when recipes come from videos or long-form content.

The project currently focuses on building a recipe library where users can browse, search, filter, sort, favorite, and view recipe details.

The WeChat Mini Program is an official, long-term frontend. The independent Web frontend supports browsing, title search, category and favorites filters, title sorting, favorite updates, and recipe details. Both clients use the same FastAPI backend and SQLite database.

---

## Repository Structure

```text
backend/           FastAPI application, migrations, seeds, and pytest suite
miniprogram/       Official WeChat Mini Program and its own npm lockfile
apps/web/          Independent React Web app and its own npm lockfile
docs/              Product, requirements, and architecture documents
.github/workflows/ Independent Backend CI and Web CI
```

## Project Status

Current development status:

| User Story | Feature | Status |
|---|---|---|
| US-001 | Browse recipes | ✅ Completed |
| US-002 | Search recipes | ✅ Completed |
| US-003 | View recipe details | ✅ Completed |
| US-004 | Favorite recipes | ✅ Completed |
| US-005 | Filter recipes by category | ✅ Completed |
| US-006 | Sort recipes | ✅ Completed |

The table tracks the Mini Program. It also supports manual recipe creation, editing, deletion, step-by-step cooking, and device-local preferences. The Web app adds installability to the recipe library, details, and favorite editing.

---

## Features

### Recipe Library

Users can browse available recipes and see basic information such as:

- Recipe title
- Category
- Servings
- Favorite status

### Search

Users can search recipes by title.

Example:

```text
Beef
```

The backend supports case-insensitive title search.

Example API request:

```http
GET /api/recipes?q=Beef
```

### Category Filter

Users can filter recipes by category.

Example:

```http
GET /api/recipes?category=Main
```

Filtering can also be combined with search.

```http
GET /api/recipes?q=Beef&category=Main
```

### Sorting

Recipes can currently be sorted by title.

Supported values:

```text
title_asc
title_desc
```

Examples:

```http
GET /api/recipes?sort=title_asc
```

```http
GET /api/recipes?sort=title_desc
```

Search, category filtering, and sorting can be combined.

```http
GET /api/recipes?q=Beef&category=Main&sort=title_asc
```

### Favorite Recipes

Each recipe contains an `is_favorite` state.

Users can toggle the favorite state from the recipe list.

Example:

```http
PUT /api/recipes/recipe-001/favorite
```

The favorite button uses a separate tap event so that favoriting a recipe does not open the recipe details page.

### Recipe Details

Users can open a recipe from the Recipe Library and view its detailed information.

The application also handles:

- Loading state
- Recipe not found state
- Backend request errors

---

## Product Vision

Cooking from online recipes can be inconvenient when important information is spread across videos, descriptions, comments, or multiple timestamps.

Recipe Assistant aims to convert recipes into a structured cooking experience.

The long-term product direction includes:

- Importing recipes from videos or text
- Extracting ingredients and cooking steps
- Organizing cooking steps into a clear sequence
- Summarizing seasoning and marinade information
- Providing spoon-based measurement support
- Estimating ingredient weight from photos
- Estimating calories
- Supporting personal recipe preferences
- Improving the step-by-step cooking experience

---

## User Story Structure

The project is organized into several Epics.

### Epic 1: Recipe Library

The Recipe Library provides the basic recipe management and discovery experience.

Current User Stories:

```text
US-001 Browse recipes
US-002 Search recipes
US-003 View recipe details
US-004 Favorite recipes
US-005 Filter recipes by category
US-006 Sort recipes
```

### Epic 2: Recipe Import

Planned functionality for importing and structuring recipes from external sources.

### Epic 3: Cooking Experience

Planned functionality for step-by-step cooking guidance.

### Epic 4: Personalization

Planned functionality for user-specific settings and recipe preferences.

---

## Tech Stack

### Backend

- Python
- FastAPI
- Pydantic
- Uvicorn
- pytest
- HTTPX

### Frontends

- WeChat Mini Program
- TypeScript
- WXML
- WXSS
- WeChat Mini Program APIs
- React, TypeScript, Vite, and CSS for Web

### Documentation

- Markdown
- PlantUML
- Graphviz

### Project Management

- Git
- GitHub
- GitHub Issues
- GitHub Projects
- GitHub Milestones

---

## Architecture

The current application uses a simple client-server architecture.

```text
┌──────────────────────────────┐
│      WeChat Mini Program     │
│                              │
│  Recipe Library              │
│  Recipe Details              │
│  Search / Filter / Sort      │
│  Favorite Toggle             │
└───────────────┬──────────────┘
                │
                │ HTTP
                ▼
┌──────────────────────────────┐
│        FastAPI Backend       │
│                              │
│  GET /api/recipes            │
│  GET /api/recipes/{id}       │
│  PUT /api/recipes/{id}/      │
│      favorite                │
└───────────────┬──────────────┘
                │
                ▼
┌──────────────────────────────┐
│       Recipe Data Layer      │
└──────────────────────────────┘
```

FastAPI persists recipe data in SQLite through SQLAlchemy. Alembic manages the schema. The diagram shows the original recipe library routes. The API also supports creation, editing, and deletion. The [2.0 audit and architecture proposal](docs/Decisions/Recipe-Assistant-2.0-Audit.md) lists the full compatibility contract and the proposed two-client architecture.

---

## API

### Get Recipes

```http
GET /api/recipes
```

Optional query parameters:

| Parameter | Description |
|---|---|
| `q` | Search recipe titles |
| `category` | Filter recipes by category |
| `sort` | Sort recipe results |

Example:

```http
GET /api/recipes?q=Beef&category=Main&sort=title_asc
```

Supported sort values:

```text
title_asc
title_desc
```

An unsupported sort value returns:

```text
400 Bad Request
```

Empty or whitespace-only sort values are treated as no sorting.

---

### Get Recipe Details

```http
GET /api/recipes/{recipe_id}
```

Example:

```http
GET /api/recipes/recipe-001
```

If the recipe does not exist, the API returns a not-found response.

---

### Toggle Favorite

```http
PUT /api/recipes/{recipe_id}/favorite
```

Example:

```http
PUT /api/recipes/recipe-001/favorite
```

The API updates the recipe's favorite state and returns the updated recipe information.

---

## Recipe Data Model

A recipe summary currently contains fields such as:

```json
{
  "id": "recipe-001",
  "title": "Beef Noodle Soup",
  "category": "Main",
  "servings": 2,
  "is_favorite": false
}
```

The recipe detail model contains additional information required by the recipe details page.

---

## Search, Filter, and Sort Behavior

The backend handles recipe queries instead of performing the main filtering logic in the frontend.

The operations can be combined.

Conceptually:

```text
All Recipes
    │
    ▼
Search by title
    │
    ▼
Filter by category
    │
    ▼
Sort results
    │
    ▼
Return recipes
```

For example:

```http
GET /api/recipes?q=Beef&category=Main&sort=title_desc
```

returns recipes that:

1. Match the search term
2. Match the selected category
3. Are sorted by title in descending order

---

## Testing

The [household MVP progress record](docs/Product/MVP-Progress.md) tracks recipe management and import, daily menus, shopping lists, and verification.

Backend API behavior is covered with automated tests using `pytest` and an isolated SQLite test database. [Backend CI](.github/workflows/backend.yml) runs the suite on Python 3.13 for pull requests and pushes to `main`.

The test suite currently covers areas such as:

- Recipe list retrieval
- Recipe summary fields
- Recipe search
- Empty search values
- Category filtering
- Sorting
- Search and category combinations
- Search and sorting combinations
- Search, category, and sorting combinations
- Unsupported sort values
- Empty sort values
- Whitespace sort values
- Favorite state
- Favorite toggle

From `backend/`, run the backend tests in Git Bash:

```bash
./.venv/Scripts/python.exe -m pytest
```

For verbose output:

```bash
./.venv/Scripts/python.exe -m pytest -v
```

Mini Program functionality is validated in WeChat Developer Tools. The Web app uses Vitest and React Testing Library. From `apps/web/`, run:

```bash
npm test
npm run typecheck
npm run build
```

[Web CI](.github/workflows/web.yml) checks a clean install, unit tests, types, the production build, and the Chromium Playwright suite on Node.js 24.

---

## Local Development

### Shared FastAPI backend

Use Python 3.13 to match CI. Run the following from the repository root in Git Bash, with `python` pointing to that interpreter. Run Alembic and Uvicorn from `backend/` so they use the same local `recipe_assistant.db` file.

```bash
cd backend
python -m venv .venv
./.venv/Scripts/python.exe -m pip install -r requirements.txt
./.venv/Scripts/python.exe -m alembic upgrade head
./.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --reload
```

For an existing database, use the existing environment and review the pending Alembic revisions before applying them. The backend is available at `http://127.0.0.1:8000` and serves OpenAPI docs at `http://127.0.0.1:8000/docs`. To load recipes into a fresh development database, run `./.venv/Scripts/python.exe -m scripts.import_recipes` from `backend/`. This command reads every JSON file in `seed_data/` and rolls back if any file fails validation.

### Household MVP

- Use **Create recipe**, **Edit recipe**, or **Import JSON** in the Web library. Imports use the Web recipe fields listed under `/api/library/recipe-preview` in OpenAPI. The backend previews and validates the draft before any save. Omit an unknown ingredient quantity or use `null`.
- Add **Cuisines**, **Descriptive tags**, and **Menu roles** independently. Choose built-in cuisines or roles or enter custom labels. The EN / 中文 switch remembers the interface language. Recipe text stays as entered.
- In **Menus**, select a date and add slots with optional roles and servings. A recipe may qualify for multiple roles. The generator assigns distinct dishes and rejects impossible combinations. Use the recipe detail serving control, per-dish counts, or **Apply to all dishes** to calculate amounts from the original recipe.
- Review **Ingredient requirements** in the menu before selecting **Generate Shopping List**. Use the row checkbox to mark an item purchased. Open the row’s **More actions** menu to mark it already available, edit it, or remove it. Expand **Completed** to review purchased and already-available items. Use **Group items** to group rows by aisle, **Show remaining only** to hide completed items, and **Save list** to persist your changes.
- **Share Shopping List** previews the current list, including any unsaved edits. Choose **Remaining items** or **All items**. With **Text**, use **Copy text** and paste into WeChat or another chat. The preview stays selectable if clipboard access is denied. With **PNG image**, preview, download, or use **Share PNG** where file sharing is available. You can also save the image manually and attach it in the messaging app. Long lists have numbered PNG pages.
- Pristine shopping lists follow menu changes automatically. For an edited list, review the previous and current requirements and the proposed rows before applying changes. A purchased amount remains purchased and newly needed quantities appear separately. Older lists with no source history keep their existing rows during review.
- To delete a saved list, open the **Shopping list actions** menu beside its date heading and confirm **Delete shopping list**. The list and its items are removed, and the menu and recipes are preserved. Menu edits leave the list deleted. Select **Generate shopping list** to start a new one from the saved menu.
- Web recipe management uses `/api/library`. Daily menus and shopping lists use `/api/menus` and `/api/shopping`. Legacy clients keep `/api/recipes` with its existing response shapes. Run the Alembic upgrade before starting the new backend. The UAT migration adds nullable classification and shopping provenance columns.

#### Mobile shopping acceptance

Physical iPhone UAT passed for the latest sharing implementation except for text sharing to WeChat. Use the existing private HTTPS test origin for the payload comparison and follow the [physical-device checklist](docs/Product/MVP-Progress.md#physical-device-checklist).

### WeChat Mini Program

1. From the repository root in Git Bash, run `cd miniprogram && npm ci`.
2. If `project.config.json` is missing, copy `project.config.example.json` to `project.config.json` and set your WeChat AppID. Keep existing project configuration when it is already present.
3. Start the shared backend, then import the `miniprogram/` directory in WeChat Developer Tools and compile for the desktop simulator. The current request URLs target `http://127.0.0.1:8000`. Use the simulator's local-development domain-check bypass if needed.
4. For device testing, use a backend address reachable from the device and configure the request domain in WeChat. The current loopback setting is intended for the desktop simulator.

### Web app

Open **Settings → Appearance** to switch between **Paper Kitchen** and **Pixel Kitchen**. Paper Kitchen is the default. The change applies in place and the browser remembers your selection separately from the language. The recipe and shopping workflows are shared by both themes.

Use Node.js 24 LTS and npm. Start the shared backend using the instructions above. In a separate Git Bash terminal at the repository root, run:

```bash
cd apps/web
npm ci
npm run dev
```

Open `http://127.0.0.1:5173`. Vite proxies browser requests to `/api` to FastAPI at `http://127.0.0.1:8000`. The library and detail screens read the same data as the Mini Program. The API client validates incoming fields and reports connection failures, HTTP errors, malformed responses, and missing recipes.

To change the API configuration, copy `apps/web/.env.example` to `apps/web/.env.local` and restart Vite:

| Variable | Use |
|---|---|
| `API_PROXY_TARGET` | FastAPI origin used by Vite development and local preview, such as `http://127.0.0.1:8001`. |
| `VITE_API_BASE_URL` | Public API prefix, default `/api`. Set this at build time for a controlled deployment with a different prefix. A separate API origin would require browser CORS support from that environment. Keep secrets out of this variable. |

Build and preview locally from `apps/web/`:

```bash
npm run build
npm run preview
```

The static output is written to `apps/web/dist/`. A controlled test host serving that output needs to forward the API path to FastAPI and serve `index.html` for direct visits to frontend routes such as `/recipes/recipe-001`. Configure HTTP revalidation for `index.html`, `sw.js`, and the manifest. Asset filenames under `/assets/` are content-hashed and can use immutable caching. Both local servers bind to loopback by default. Keep the current unauthenticated backend on loopback or behind controlled test access.

Use **Apply filters** to combine title search, category, favorite-only, and title sorting. **Reset filters** restores the full library in backend order. Opening a recipe and returning preserves applied filters through the URL. The category selector uses values from the current backend recipe catalog.

Favorites are shared recipe flags in the backend. Both clients read that flag and send `PUT /api/recipes/{recipe_id}/favorite` with the desired value. The Web app refreshes the current view after a write. Reopen or refresh the other client to see external changes. Verify this in a controlled environment by toggling a favorite in Web, reopening the Mini Program library against the same backend, and then reversing the change in the Mini Program and refreshing Web.

The Web app can launch offline after its service worker has installed the app shell. Recipe content and favorite writes require a working connection to FastAPI. Recipe responses stay on the network. The app reloads recipe data when the browser reconnects and leaves unsent favorite changes for the user to retry.

### Git Bash startup and verification

With the backend environment already installed, start FastAPI in one Git Bash terminal:

```bash
cd backend
./.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --reload
```

In another Git Bash terminal, run from the repository root:

```bash
cd apps/web
npm ci
npm test
npm run typecheck
npm run build
npx playwright install chromium
npm run test:e2e
npm run preview
```

The PWA is registered in the production preview at `http://127.0.0.1:4173`. Use `npm run dev` for normal editing at port 5173. For backend regression tests in a separate terminal, run `cd backend && ./.venv/Scripts/python.exe -m pytest`. On macOS or Linux, the equivalent virtual-environment interpreter is `./.venv/bin/python`.

### Install and verify the PWA

- **Desktop Chrome or Edge.** Open the production preview online. Use the install action in the address bar or browser menu, then open Recipe Assistant from the launcher and check that it opens in its own window.
- **iOS Safari.** Open the app on a controlled HTTPS test origin. In the Share menu, choose **Add to Home Screen** and enable **Open as Web App** when offered. Check the home-screen icon and launch from it to verify standalone display.
- **Android Chrome.** On the same controlled HTTPS test origin, open the Chrome menu and choose **Install app** or **Add to Home screen**, depending on the browser. Confirm the icon and launch from the home screen.

For each device, open a recipe directly while online. After the app shell has loaded and the service worker controls the page, disconnect the network and reopen the app. Check that the shell opens, recipe data shows a connection message, and favorite changes are unavailable. Reconnect and verify that the recipe data refreshes. To verify an update, leave the installed app open while deploying a second build to the same origin. Reopen or revisit it so the browser checks for the worker. When **Update app** appears, confirm that the current view remains open until you select it and that the refreshed view preserves applied filters.

The service worker precaches the versioned app shell and static assets, including icons. Only library and recipe-detail navigations fall back to the shell. A downloaded update waits for the user's confirmation before it activates and reloads the page. Favorite writes have no offline queue and only proceed when the app is online.

Use a private HTTPS test environment or a controlled HTTPS reverse proxy for real devices, with FastAPI kept private. The first visit needs connectivity to install the shell. A browser can evict cached assets or withhold installation controls. The app does not cache recipes for offline reading. [Browser installation guidance](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)

---

## Development Workflow

Development follows a User Story and GitHub Issue based workflow.

A typical feature flow is:

```text
User Story
    ↓
GitHub Issue
    ↓
Feature / Batch Branch
    ↓
Implementation
    ↓
Automated Tests
    ↓
Manual Acceptance Test
    ↓
Pull Request
    ↓
Merge
    ↓
Close Issue
```

For related features, development may use batch issues so that backend or frontend changes can be implemented and tested together.

For example:

```text
US-004 Favorite recipes
US-005 Filter recipes by category
US-006 Sort recipes

        │
        ├── Backend Batch
        │
        └── Frontend Batch
```

After both batches are completed, each User Story is validated as a complete frontend-to-backend flow.

---

## Documentation

Project documentation includes:

- Product Vision
- User Stories
- Use Case Diagram
- Use Case Specifications
- Architecture decisions
- Open questions
- API behavior
- GitHub Issues and acceptance criteria

PlantUML is used for UML diagrams.

Example workflow:

```text
PlantUML
   │
   ├── Java
   └── Graphviz
        │
        ▼
       SVG
```

---

## Roadmap

The [2.0 audit and architecture proposal](docs/Decisions/Recipe-Assistant-2.0-Audit.md) contains the prioritized backlog, release checks, and decisions for review. Phase 03.3 covers installation and the offline app shell. The Mini Program remains supported throughout development and continues as a long-term feature target.

## License

License information will be added before the project is published as an open-source project.
