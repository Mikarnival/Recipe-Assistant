# Recipe Assistant 2.0 project audit and architecture proposal

**Status:** For architecture review. The WeChat Mini Program remains an official, long-term frontend. The next development priority is an independent responsive Web/PWA frontend. New Mini Program feature work may pause during Web/PWA delivery. Its maintenance and compatibility checks continue. Preserve its source, configuration, assets, functionality, and project path. Any relocation requires separate review and explicit approval.

The opening status and repository audit describe the original baseline. The [post-MVP development roadmap](#post-mvp-development-roadmap) records the current sequence of planned work.

## Repository audit

The audit ran on `feature/sqlite-persistence` at `a114873`. The working tree already contained untracked `.codex/` content and two local recipe JSON files. The audit preserved those files.

| Area | Current implementation and gaps |
|---|---|
| FastAPI | `backend/app/main.py` exposes six recipe routes. `crud.py` handles queries, writes, and serialization. Pydantic validates recipe requests, and SQLAlchemy manages persistence. The API has neither authentication nor browser CORS configuration today. |
| Data | SQLite stores recipes and ordered child records for ingredients, preparation tasks, and cooking steps. Favorites are a flag on each recipe. The model uses a single category, string ingredient names and units, and a numeric quantity. There are no household, menu, shopping list, or canonical ingredient tables. |
| Existing recipe data | The local database was inspected read-only. Revision `7faa3ff01969` contains 3 recipes, 11 ingredients, 4 preparation tasks, and 14 cooking steps. All three tracked JSON seeds validated. Of the two untracked seeds, `pork_filet.json` validated and `toothpick_beef_recipe.json` failed the ID, serving, and preparation-task type checks. The importer skips existing IDs and rolls back an import if any input fails validation. The older `app/data.py` recipe list is outside the active API path. |
| WeChat Mini Program | TypeScript, WXML, WXSS, and `wx.request` implement browsing, title search, category and favorite filters, sorting, details, manual creation, editing, and deletion. Cooking mode has step navigation and session-local progress. Settings store preferences and spoon profiles on the device. Several pages repeat the loopback API URL. Serving-scaling and volume-conversion helpers exist but have no call sites in the current Mini Program. |
| Partial and planned features | JSON import is a developer CLI. User-facing import, richer classification, menu planning, ingredient normalization and aggregation, shopping lists and sharing, supermarket lookup, and AI extraction are planned. Shared preference sync and cross-device cooking progress have no backend implementation. |
| Tests and docs | The existing pytest suite passed all **63 tests** on Python 3.13.2. It uses isolated in-memory SQLite and checks recipe queries, validation, writes, and deletion. The Alembic upgrade also ran against in-memory SQLite. The Mini Program npm test script is a placeholder, and device behavior was inspected in source only. The README, product vision, user stories, use cases, and decision notes provide the current documentation structure. |

Reuse FastAPI, existing Pydantic and SQLAlchemy models, SQLite data, Alembic, the JSON importer, and the pytest contract tests. Keep the existing Mini Program features available during Web/PWA delivery. The main risks are shared unauthenticated writes, stale or device-specific client state, the duplicated Mini Program endpoint setting, limited release regression coverage, importer validation, and documentation that predates SQLite persistence.

## Target architecture

```text
WeChat Mini Program (wx.request) ──┐
                                   ├── FastAPI REST API ── SQLAlchemy ── one SQLite database
Responsive Web/PWA (fetch) ────────┘
```

Both frontends use the same backend deployment and database per environment. Each owns its UI, navigation, platform APIs, and local UI state. FastAPI owns validation, persistence, search and filters, serving and unit rules, ingredient normalization and merging, menu rules, and shopping-list generation. Keep quantity calculations deterministic. When backend quantity endpoints are available, clients consume the results and format the display. Leave device-local settings and cooking-session state in place until their storage and synchronization requirements are decided.

**Proposed Web/PWA stack:** React, TypeScript, and Vite fit an independent browser client backed by the existing REST API. Use a typed API module and keep WeChat APIs out of the web bundle. Use a local Vite proxy for `/api` and prefer same-origin routing in deployment. If the web and API origins differ, allowlist the required browser origins in FastAPI. Use a configurable API base URL and keep client configuration free of secrets. [Vite server options](https://vite.dev/config/server-options#server-proxy)

**Proposed PWA behavior:** Start with a manifest, icons, and a service worker that caches the versioned app shell and static assets. Fetch recipe data from the network and show a clear offline state when it is unavailable. Defer API response caching and offline writes. Verify home-screen installation and standalone launch on iOS Safari and Android Chrome over HTTPS, as well as responsive layouts on desktop. [PWA installation requirements](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)

**Future Capacitor packaging:** Produce a standalone web build, keep the production API origin configurable, and isolate browser-specific storage and service-worker registration from UI code. A later packaging spike can point Capacitor at the web build and validate networking, deep links, storage, and installed-app behavior. [Capacitor documentation](https://capacitorjs.com/docs)

### API compatibility and migration

| Method and path | Contract to preserve |
|---|---|
| `GET /api/recipes` | Recipe summaries and the current behavior of `q`, `category`, `favorite`, and `sort`, including blank parameters and the unsupported-sort error. |
| `GET /api/recipes/{recipe_id}` | Full recipe detail, ordered child data, and 404 for an unknown recipe. |
| `PUT /api/recipes/{recipe_id}/favorite` | Sets the requested `is_favorite` boolean, returns a summary, and retains the 404 behavior. |
| `POST /api/recipes` | Existing request and detail shapes, validation behavior, and 201 on creation. |
| `PUT /api/recipes/{recipe_id}` | Existing recipe update semantics, including retention of ID and favorite state. |
| `DELETE /api/recipes/{recipe_id}` | Existing delete behavior, 204 with no body on success, and 404 for an unknown recipe. |

Prefer compatible additions and new endpoints. A breaking change requires its own approved plan. If one is necessary, keep the current `/api` routes live and introduce the affected contract under `/api/v2`. Serve both versions through the same application logic and data, with contract tests for both. Use additive Alembic changes, backfill on a database copy and verify it against existing records, then update clients independently. Verify the Mini Program release in use before considering retirement of any legacy route. Destructive migrations require a verified backup, a restore plan, and explicit approval.

## Approved repository layout

```text
Recipe-Assistant/
├── backend/         # Existing FastAPI app, migrations, seeds, and tests
├── miniprogram/     # Existing official WeChat frontend and project files
├── .github/
│   └── workflows/  # Backend CI
├── docs/            # Existing product, requirements, and decision records
└── README.md        # Entry points and setup for the backend and both clients
```

Create `apps/web/` when Web/PWA implementation begins. Keep the two frontend dependency installs and builds independent. Consider a shared package if both clients later need the same generated API types and the WeChat toolchain can consume them.

| Component | Proposed implementation scope |
|---|---|
| `apps/web/` | Add React/Vite project, lockfile, environment example, typed requests, screens, PWA assets, build configuration, tests, and standalone development instructions. Planned commands are `npm ci`, `npm run dev`, and `npm run build` from this directory. |
| `backend/app/`, `backend/tests/` | Reuse current routes. Add compatibility coverage where the Web/PWA exposes a gap. Add backend services and Alembic revisions in later feature increments. Add narrow CORS configuration only if deployment uses separate origins. |
| `miniprogram/` | Keep its current location, source, configuration, and assets. Use WeChat Developer Tools and the backend startup instructions in the root README. A follow-up may centralize API endpoint configuration if device or hosted testing needs it. |
| Existing project docs | Update the README, product vision and stories in place. Add new business acceptance criteria to the existing stories and use cases as each increment is designed. |

## Prioritized backlog and development roadmap

| Priority and phase | Deliverable | Acceptance criteria |
|---|---|---|
| P0 · 1. Review and baseline | Confirm the two-client architecture, startup paths, and API contract. Capture a Mini Program baseline in WeChat Developer Tools. | Existing API tests pass. A Mini Program smoke checklist covers browsing, search, filters, favorites, details, CRUD, cooking steps, and settings. |
| P0 · 2. Web recipe library | Build the responsive web shell and port library flows from US-001–US-006. | Browse, search, filter, sort, favorite, and open details using existing endpoints. Both clients read the same backend records and favorite state. Verify loading, empty, not-found, and error states on phone and desktop. |
| P0 · 3. Web/PWA release | Add installation, app-shell caching, and independent startup/build instructions, then validate the release. | Install and launch from iOS and Android home screens. Verify offline feedback, service-worker updates, and normal browser use. Run backend regression tests, Web E2E checks for critical flows, and Mini Program smoke checks against the same test backend. |
| P1 · 4. Recipe management and cooking | Add Web create, edit, delete, and cooking flows using US-007–US-015. Extend classification for cuisine, dish type, cooking method, and tags. | Validate round trips for servings, ingredients, quantities, units, and ordered instructions. Preserve old records and fields. Verify preparation and step navigation. Schedule Web preference parity from US-016–US-020 against the agreed settings scope. |
| P1 · 5. Menu planning | Add random recipe selection, configurable dish rules, and daily and weekly plans. | A menu meets chosen rules or reports why they cannot be met. Replacing a dish preserves other entries. Plan servings can be adjusted. |
| P1 · 6. Ingredients and shopping | Add canonical ingredient names, aliases and multilingual names, compatible unit conversion, serving scaling, and aggregation. Generate shopping lists from recipes or menus. Add editing, pantry and purchased states, then sharing. | The backend scales quantities, merges compatible items, and preserves incompatible quantities separately. Users can add, edit, remove, and mark items. Sharing follows the approved household access model. |
| P2 · Ongoing Mini Program development | Resume new Mini Program features after the Web/PWA milestone and review shared features for rollout. | Map selected backlog items to Mini Program screens using the same API. Check current mini-program releases whenever a shared endpoint or data model changes. |
| Later · Recipe schema compatibility | Review the import rejection of the local `toothpick_beef_recipe.json` alongside the AI recipe extraction work. The current schema expects a string ID, a positive integer serving count, and preparation tasks as strings. | Define which alternate shapes can be normalized without guessing. Return field-level errors for ambiguous input and add a sanitized example to the extraction evaluation dataset. Existing valid imports continue to pass. |
| Later | User-facing recipe import from text, JSON, images, and video. Supermarket product links, pricing, pack-size and basket comparisons. AI extraction, validation, ingredient normalization assistance, recommendations, and natural-language interaction. | Keep these outside the initial delivery. Price comparisons require reliable data sources. Evaluate AI extraction against a golden dataset. Deterministic calculations remain backend code. |

## Post-MVP development roadmap

The next delivery goal after Phase 04 is date-based sharing of saved menus and shopping lists. A recipient can open the selected date in Recipe Assistant and use a copy in their own app. The numbered roadmap below retains the broader planned work. [Sharing acceptance criteria](../Product/MVP-Progress.md#next-phase-share-a-saved-menu-and-shopping-list)

The initial delivery backlog above preserves the original 2.0 scope. The eight stages below describe planned work after the Household MVP. Stage 1 is at the visual review checkpoint. Production theme implementation and all later stages are pending. [Household MVP progress](../Product/MVP-Progress.md) · [Post-MVP stories](../Product/UserStories.md#planned-post-mvp-stories)

| Stage | Planned capability | Scope and dependencies |
|---|---|---|
| 1 | Multi-theme UI design and implementation | Web implementation available for physical-device acceptance. Paper Kitchen is the default, with Pixel Kitchen available in Settings. Theme IDs, tokens, presentation, and local preferences stay in the Web client. Navigation, workflow state, API calls, SQLite, and the Mini Program remain independent of appearance. |
| 2 | Meal Journal and cooking history | Record confirmed or manually entered actual meals. Show daily and weekly history separately from the daily menu. Decide the API and data model in this stage. |
| 3 | Recipe collection and discovery | Build illustrated collections, cooking frequency, and discovery views from real meal records introduced in Stage 2. Keep the existing recipe library and saved favorites available. |
| 4 | Food collection challenges and achievements | Add optional weekly goals, qualifying meal-driven tiles, three-dish collections, points, and achievements. Use stable meal record identities to make reward processing idempotent. Verify that ordinary workflows remain independent of challenges. |
| 5 | Multi-user accounts and household collaboration | Define identity, household membership, access, and concurrent editing behavior. Account-based theme preference synchronization can be evaluated once account ownership exists. |
| 6 | Production deployment and continuous delivery | Establish release checks and deployment and recovery procedures after access and data handling requirements are defined. |
| 7 | AI-assisted recipe extraction and recommendation | Validate extracted drafts and recommendations with representative evaluation data. Keep recipe quantities and deterministic calculations under the existing validation rules. |
| 8 | Supermarket price and shopping integration | Evaluate reliable product and price sources, then design unit, pack-size, and basket comparisons. |

## Decisions for review

1. Confirm React/TypeScript/Vite for the Web/PWA. The repository layout has been approved.
2. Confirm the proposed first release scope. Recipe library and installability come first. Web editing, cooking, and settings follow while the Mini Program keeps its existing capabilities.
3. Decide who can access a hosted deployment before enabling public writes. Current favorites and recipes are global. Decide household ownership, authentication, and sharing permissions before implementing cross-household features.
4. Confirm whether app-shell-only offline support meets the first-release needs, and whether preference sync should come before later Web settings work.

Repository setup uses `feature/repository-structure`. After the Web/PWA design review, use a separate `feature/web-pwa` branch from the agreed base. Run regression checks after each increment. Update API and database documentation with contract and schema changes. The implementation and any Mini Program path changes remain gated on review.
