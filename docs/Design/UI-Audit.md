# Recipe Assistant UI/UX baseline

The redesign starts from `f34caaa`, the merge of PR #44 into `main`. The current React, TypeScript and Vite application uses a shared CSS file, routed page modules, typed API calls, a localized message catalog and separate PWA status handling. The Web frontend shares FastAPI and SQLite with the Mini Program. This phase compares design proposals and leaves the application source intact.

## What users encounter today

| Surface | What already works | Redesign priority |
|---|---|---|
| App shell | Skip link, route focus, language persistence and visible selected navigation for top-level pages. | Clarify navigation on detail and editor routes. Give each screen a meaningful title. Keep keyboard focus clear of any pinned mobile toolbar and account for safe-area insets. |
| Library | URL-backed filters, return to the same filtered list, favorites and separate empty/error states. | At 390 px the hero, image and full filter form push the first result below the initial viewport. Make search and saved recipes easier to reach. Use one compact watercolor and give advanced filters a clear applied state. |
| Recipe detail | Amounts scale from the original recipe, ingredients are separate from preparation and cooking instructions. | Bring quantities and servings closer to the title. Reduce repeated classification treatments. Move recipe deletion into contextual actions, and verify focus when confirmation opens and closes. |
| Create and edit | English and Chinese classification controls, recipe ingredients, steps and validation. | Use section rhythm and local validation to make long forms navigable. Keep quantity, unit, unknown amount and row removal discoverable with the iPhone keyboard open. |
| JSON import | File and paste entry lead to a review step before save. | Clarify the order of file or paste, review and save. Put malformed JSON feedback next to its input, and keep the preview or form when retrying. |
| Daily menu | Date navigation, independent role pickers, serving changes, replacement and requirements. | Repeated per-dish actions and long labels make the mobile page tall. Separate document-level rules from per-dish actions, and give the active date and next task clear priority. |
| Shopping | Single purchase checkbox, distinct availability, item overflow, completed disclosure, edit sheet and explicit save. The reconciliation view shows previous, current and proposed quantities. | At 390 px the full reconciliation comparison pushes the first actionable row below the initial viewport. Give the pending review a concise entry point and retain the complete comparison with an explicit Apply action. Keep ingredient, amount and overflow columns stable and the date readable. |
| Loading, empty, missing, error and offline | Shared status and recovery components, service worker shell, and explicit PWA update control. | Keep status near the affected surface, reserve predictable layout space, show retry or reset where applicable, and distinguish offline from an empty collection. |

Baseline contrast measurements include a 3.05:1 field boundary on the paper surface and 2.81:1 on the body background. Use the stronger control-border token from the design system where the boundary identifies a control. A light paper rule can divide content visually. Existing shopping checkbox glyphs are 19 px, with a larger wrapping hit area. Test the actual hit area and focus, including interactions that move a row to Completed or remove the focused row.

Native dialogs already give shopping flows modal semantics and Escape support. For the later implementation, define where focus returns if a row moves, and verify a dialog can still reach its confirm or cancel action with the software keyboard open. Keep purchase feedback immediate. If animation adds useful context, test interruption and reduced motion before changing durations or adding new transitions.

At 390 px, triggering the baseline recipe-delete confirmation with Enter moved focus to the document body. The baseline shopping edit sheet focused the item name and Escape returned focus to the item's overflow trigger. Preserve the latter behavior and correct the former during rollout.

## Evidence and comparison

- [Baseline and prototype gallery](../../apps/web/playwright-report/ui-redesign/index.html). Baseline images are stored locally in the ignored Playwright report directory.
- Chromium baseline covers library, recipe detail, daily menu, shopping list, create, edit, import, and missing routes at 375×812, 390×844, 430×932 and 1440×1000. Additional 390 px captures cover the four representative screens in Simplified Chinese and library loading, empty, error and offline states. None of the 40 captured views overflowed horizontally.
- The sample uses the repository’s Tomato and Egg Stir-Fry, Beef Noodle Soup and Mapo Tofu recipes and a fixed December 29 menu and shopping review. It does not read or write the local database. The offline baseline image uses simulated offline and request-failure state. Existing PWA tests exercise service worker behavior separately.
- [Design system and comparison](UI-Design-System.md) · [Browser prototype](prototypes/index.html).

The review gallery adds 63 prototype captures, including open reconciliation views. The proposal switcher is omitted from the screenshots so the content starts at the same point as the baseline. Chromium checks covered 120 combinations of theme, page, language and viewport, including a 320 px stress width. The sampled views had no horizontal overflow, broken images, unlabelled visible form fields or page errors. Sampled prototype text, focus and control-border contrast met their respective AA thresholds.

The final interaction pass verified that the first tap on a filtered recipe opens it in each theme. It also checked that Escape restores focus from the item editor, purchasing blocks reconciliation until the draft is saved, and applying changes closes the review. Physical iPhone acceptance remains for the selected direction.

Baseline validation passed 80 backend tests, 38 frontend tests, 10 Playwright tests, TypeScript checking and a production build. Prototype edits are in memory and reset on reload. Real API writes, native image sharing and service worker behavior remain in the existing application.

Start the browser prototype from the repository root in Git Bash:

```bash
python -m http.server 4181 --bind 127.0.0.1 --directory docs/Design/prototypes
```

Open `http://127.0.0.1:4181/`. The prototype runs locally with sample data. You can also open its HTML file directly in a browser. To serve the screenshot gallery in a separate terminal, run `python -m http.server 4182 --bind 127.0.0.1 --directory apps/web/playwright-report/ui-redesign` and open `http://127.0.0.1:4182/`.

The [botanical illustration](prototypes/assets/botanical.webp) was created with the built-in ImageGen tool and encoded as WebP for the prototype. The prompt requested a wide watercolor field study of rosemary, bay and sage sprigs on warm ivory paper, muted sage and a restrained terracotta fleck, with breathing room and no text, prepared food, photo treatment, gradients or shadows.

## Acceptance checks after visual approval

1. Compare the selected direction in English and Chinese at all four widths. Include long recipe and ingredient names, mixed Chinese/Latin content, 200% zoom, text contrast and 44 px touch targets.
2. Walk every screen with Tab and Shift+Tab. Check focus after route changes, opening and closing sheets, cancellation, confirmation, purchase and removal. Repeat the relevant actions with VoiceOver and reduced motion on an iPhone.
3. Use a disposable menu and shopping list to check replacement, scaling, reconciliation, save, delete, regeneration and sharing. Confirm the software keyboard and bottom safe area do not cover the current action.
4. Verify empty and error recovery, offline launch, update prompts and recovery after reconnecting. Re-run backend, frontend and Playwright coverage and compare before/after screenshots. Keep device findings separate from browser emulation.

## Proposed commit structure

1. `docs(design): record the UI audit and project design skills` for the evaluation, approved-for-review design references and project-scoped skill files.
2. `docs(design): add three botanical UI prototypes` for the standalone HTML/CSS/JavaScript and its watercolor asset.
3. Keep the approved production React/CSS redesign and its regression coverage in later commits. Screenshot captures stay in the local Playwright report directory.
