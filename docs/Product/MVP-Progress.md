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

## UAT refinement

Multiple cuisines and menu roles use additive nullable fields with fallback to the original single values. Menu generation uses randomized bipartite matching so a flexible recipe can move to another slot. Both the ingredient preview and the shopping generator use the original recipe amounts and servings.

Shopping reconciliation tracks generated rows, their original requirements, and amounts already handled through edits, removal, purchase, or availability. Pristine lists update with the menu. Other lists show a read-only proposal and require confirmation. An older list without provenance can update automatically only if it exactly matches the previous requirements. All other legacy items are treated as manually maintained.

The Web interface ships an English/Simplified Chinese message catalog and saves the selection in local storage. Recipe text and custom labels stay in the language supplied by the user. Remaining shopping items can be shared or copied as text.

Verification covered 78 backend tests and 32 Web unit tests, including maximum matching, stale reconciliation, changed purchased quantities, language persistence, and share fallback. A 390 px Chromium preview against the migrated database copy confirmed the cross-screen flow. The migration preserved three recipes and their ingredients, one existing menu, and one existing shopping list. The original SQLite database matched its pre-test snapshot.

### UAT checklist

1. Assign two cuisines and two roles to a recipe. Generate a menu where it could fill more than one slot, then try a rule with too few candidates. The valid menu uses distinct recipes. The failed request leaves it intact.
2. Change a recipe from its original servings to a higher count and back. Adjust a single menu dish and then all servings. Compare ingredient requirements with the original amounts, including an unknown amount and an incompatible unit.
3. Generate a list from the menu. Mark one row purchased, mark another available, and add an item with an aisle group. Check readable rows, the edit dialog, the remaining filter, and the share preview.
4. With an untouched list, regenerate or replace a dish and check automatic synchronization. With the edited list, increase a purchased quantity and verify that the preview retains the purchase and adds only the remaining amount as needed.
5. Switch to 中文 and refresh. Check navigation, labels, and validation, then confirm recipe names and custom tags remain unchanged. Review on a phone-width viewport and reopen the same recipe in the Mini Program against a private test backend.

## Verification and manual acceptance

- Alembic upgraded a fresh database and a disposable copy of the existing database to `2d58cf190ab3`. All original recipe and child rows matched. `alembic check` and SQLite integrity checks passed. The original local database matched its pre-test snapshot.
- At 390 px, Chromium exercised JSON review, recipe editing, daily menu generation, servings adjustment, shopping aggregation, saving, copying, and recipe deletion. Reopening the shopping list verified persistence.
- For local acceptance, create a recipe with a dish type, review a valid JSON import, and try an invalid quantity. Generate a menu with a matching rule and an impossible rule. Replace a dish, change its servings, and generate the shopping list. Add and remove an item, set both statuses, save, reopen, and copy. Open the Mini Program against the same controlled backend to check the original library flow.

## Mobile shopping UAT

The original share button called the native API from a click and awaited it before attempting to copy on failure. Sharing consumes transient user activation. A subsequent clipboard call can fail because browser clipboard policies may also require activation. The original handler quietly returned on `AbortError`, which can mean the user dismissed the sheet or no share targets were available. The app can check whether it can share a text payload. The operating system and installed apps determine which destinations are offered. [Web Share specification](https://www.w3.org/TR/web-share/), [Navigator.share](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share), [Clipboard.writeText](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/writeText).

Physical iPhone UAT confirmed that the share sheet opened for the plain-text payload `{ text }` and that WeChat rejected it as an unsupported sharing type. The text preview and copy flow remain available. **System share** and **Copy text** run from separate taps on a secure origin. Cancelling leaves the preview open, and a clipboard error leaves the text available for manual selection. Clipboard access and share availability can vary between browser tabs and installed web apps. [Navigator.canShare](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/canShare).

**PNG image** generates files entirely in the browser. Each page includes the shopping date and scope, and uses the selected English or Chinese interface language for headings and statuses. Ingredient names and units stay as entered. Long lists wrap across numbered pages to keep each canvas within mobile dimensions. Use the page selector to share or save every page of a long list. The file-share action runs on a separate tap with `{ files: [pngFile] }` and no link. Browser capability detection checks whether the payload can be handed to the system. WeChat still decides whether it accepts the file. **Download PNG**, **Open image**, and touch-and-hold saving offer a manual path, depending on the browser. [Navigator.share file example](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share#sharing_files), [Canvas dimensions](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/canvas#maximum_canvas_size).

### Physical-device checklist

1. Rebuild and restart preview from Git Bash using the [Web startup instructions](../../README.md#git-bash-startup-and-verification), then open the update through the existing private HTTPS origin. Apply **Update app** if prompted. Use a disposable shopping list.
2. On iPhone, repeat the following in Safari and from the installed Home Screen web app. On Android, repeat in Chrome and after installing from its menu.
3. Check long ingredient names, aligned amounts, the purchase checkbox, **More actions** and the **Completed** section. Open the ingredient sheet and check that its fields and action buttons remain reachable with the keyboard open. Edit an item, remove one, set both completion statuses, save and reopen the list. Change the menu and review the proposal before reconciling.
4. With **Text** selected, tap **Copy text**, switch to WeChat and paste into a test chat. Compare line breaks, dates and quantities for both scopes. If the browser denies clipboard access, select and copy from the preview manually. Confirm cancelling **System share** leaves the preview available.
5. With **PNG image** selected, check that both scopes include the expected date, quantities and statuses. Switch between English and Chinese and use a long list with a long ingredient name. View the first and last pages at full size and check for missing characters or clipped lines.
6. Tap **Share PNG**, cancel once, then try sending to a test WeChat chat if offered. Verify the received image in the chat. Repeat in Safari and the Home Screen app and record either the result or the rejection message for each. Download a PNG or use **Open image** and the touch-and-hold save menu, then attach it from Files or Photos in WeChat.

### Sharing follow-up

The latest physical-device UAT passed apart from direct text sharing to WeChat. The current text action sends a `ShareData` object with one field, `text`, containing the plain-text preview. The image action sends `files` containing one PNG. The temporary, local A–E comparison tests text, title and text, URL, text and URL, and PNG independently. Record the browser result and what WeChat does with each payload. A browser result alone does not confirm delivery.

### Saved shopping list deletion

The shopping list stores its items and reconciliation state in the same row. The Web confirmation sends the saved list’s revision to `DELETE /api/shopping/{day}?version=…`. A stale revision must be reloaded before another attempt. The menu and recipes are independent records. Menu updates synchronize existing lists only, so after deletion the date remains available for explicitly generating a fresh list from the menu.

### Next phase: Share a saved menu and shopping list

- The sender selects a saved date and shares the full menu, the full shopping list, or both. Preserve the date, dishes and servings, shopping items, amounts, and purchased or already-available statuses.
- A second user opens the share on another device in Recipe Assistant, sees the selected day's content, and can save and use their own copy. The recipient can view the menu and check off shopping items without changing the sender's records.
- Verify the complete flow with two users on separate devices. Opening a share must grant access only to the selected content. The existing unauthenticated backend stays on private infrastructure. Review access controls, expiry and revocation before releasing shareable links.
- Live household collaboration, concurrent edits and QR codes remain in the backlog.

## Post-MVP design checkpoint

The initial UI audit, skill evaluation, baseline screenshots, and prototype rounds are complete. The Web app now offers Paper Kitchen as the default and Pixel Kitchen as an optional theme. Settings applies the preference in place and stores it in the browser independently of language and recipe data. Physical iPhone acceptance remains pending. [Theme documentation](../Design/UI-Design-System.md)

Meal Journal, recipe collection and discovery, optional cooking challenges, accounts and collaboration, production delivery, AI assistance, and supermarket integration are planned. Theme proposals use no achievement state or meal history as live product data. [Product direction](Vision.md#11-planned-product-directions) · [Post-MVP stories](UserStories.md#planned-post-mvp-stories) · [Development roadmap](../Decisions/Recipe-Assistant-2.0-Audit.md#post-mvp-development-roadmap)
