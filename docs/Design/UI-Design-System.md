# Recipe Assistant Web design system

**Status** · Black-and-white Paper Kitchen is the default in the React/PWA. Pixel Kitchen is available in Settings. The standalone comparison remains available with sample data. Physical-device acceptance is pending.

## Compare the two themes

Use the [comparison board](prototypes/comparison.html?v=9) to review both designs with the same recipes and shopping tasks. Start at phone width, then check the desktop layout and both languages. The [earlier audit](UI-Audit.md) and [skill evaluation](Skill-Evaluation.md) remain the baseline references.

| Theme | Visual identity | Recipe Library | Shopping List |
|---|---|---|---|
| [Paper Kitchen · 纸感厨房](prototypes/index.html#paper-kitchen/library/zh) | Default. Two-dimensional cartoon illusion with a black-and-white palette. Heavy outlines and solid black shapes mark interactive objects. | A black search block with a white capsule field, outlined filter sticker and a reverse-color favorite. | Outlined date controls and checkboxes, a reverse-color checked state and quiet separators for ingredients and quantities. |
| [Pixel Kitchen · 像素厨房](prototypes/index.html#pixel-kitchen/library/zh) | Optional. Retain the original retro inventory, pixel-art food icons, outlines and palette. Use readable sans-serif type for instructions and Chinese. | Retain collectible-style tiles, recipe links and the existing favorite state. | Retain inventory-like rows, checked state and compact grouping with the same shopping actions. |

### Paper Kitchen component rules

- Translate the visual principle of cartoon-illusion accessories into original interface silhouettes. Use black `#000` and white `#FFF`. Solid black carries the search block, active navigation, selected favorites and primary actions. White sheets and outlined controls keep ordinary text easy to read. Reverse the checkbox fill and tick together when checked.
- Use a 2.5 CSS px ink outline on key controls. Use a capsule for search and active navigation, circular stickers for favorites and small rounded rectangles for checkboxes and action buttons. Keep plain recipe and ingredient rows separated by fine rules and space.
- Use short hard-edged offsets on a few controls and move an active primary button one pixel on press. Keep the dialog body plain beneath a colored title area. Use solid fills with clear text contrast and honor reduced-motion preferences.
- Use original simple line icons for actions that benefit from them. Keep decorative food, botanical banners and generated imagery outside the theme. Pixel Kitchen alone retains the approved local pixel-art food assets. [Asset sources](prototypes/Asset-Sources.md)

Preserve the readable English typography established in the review. Give Chinese headings their own font stack, weight and line height. Keep a readable Chinese sans for buttons, fields and body text. The prototype uses system fonts and device fallbacks. [W3C 中文排版需求](https://www.w3.org/TR/clreq/)

## Shared design contract

| Layer | Common contract | Theme controls |
|---|---|---|
| Color and state | Use semantic CSS custom properties for page, panel, selected and error surfaces, primary and muted text, action fills and labels, subtle and control borders, danger, and focus. Pair color with an icon, shape or text whenever it conveys state. | Paper Kitchen uses black fills, white controls, inverse selection and short hard offsets. Pixel Kitchen retains its retro palette, squared outlines and inventory grid. |
| Typography | Start around 16 px for body text and inputs. Supporting labels at 14 px still need clear contrast. Use tabular quantities where available. Translate interface labels in English and Simplified Chinese and preserve user-entered text. | Use system fallbacks in both languages and keep dense instructions in readable faces. |
| Layout | Start at phone widths with logical properties, wrapping titles and content in DOM reading order. Give task controls a 44 × 44 CSS px touch target. Preserve browsing, keyboard navigation, validation, status feedback and safe areas. | Keep Paper's text-led grouping and Pixel's recipe inventory presentation. Expand columns on larger screens without changing the order of controls. |
| Interaction | Keep one primary action per task. Provide visible labels, visible keyboard focus, purposeful status announcements and accessible names for icons. Allow cancel and return focus from dialogs and sheets. | Hover, press and selection styling can differ. Reserve motion for feedback that clarifies the action. |
| Assets | Use original or appropriately licensed assets. Record source, applicable terms and local location. Give informative images a meaningful description and decorative ones empty alt text. | Paper uses typography and CSS for its visual identity, with simple outline controls. Pixel loads the existing original food icons only where they render. |

Check text contrast at 4.5:1 for standard text and 3:1 for qualifying large text. Functional boundaries and state indicators need sufficient contrast against adjacent colors. Check defaults, selected and focus states separately. [WCAG 2.2 contrast requirements](https://www.w3.org/TR/WCAG22/#contrast-minimum) · [Non-text contrast](https://www.w3.org/TR/WCAG22/#non-text-contrast)

## Shared workflows

- **Library and recipes.** Keep URL-backed search and filters, ordinary recipe links, favorite state and a labeled independent favorite button. Preserve detail, serving scale, create/edit, deletion and the JSON review-before-import path.
- **Menus.** Preserve date selection, role pickers, serving changes, recipe replacement, menu regeneration, and generation of a shopping list from the active menu.
- **Shopping.** Keep the purchase checkbox, wrapped name/status, aligned quantity and overflow control. Retain the distinct purchased and available states, separate collapsible Completed group, explicit save, add/edit sheet, deletion with confirmation, and text or PNG sharing.
- **Reconciliation.** Keep the review before editable items where applicable. Show previous requirements, current requirements and proposed rows in that order. Keep explicit Apply and the existing draft-save guard. A review disclosure can change visual treatment between themes.
- **States.** Both themes provide loading, empty, error, offline and pending-update states. Keep request retry, anchored field errors, duplicate-submission guards, and the explicit PWA update control. Keep the existing PWA and sharing rules.

## Production architecture

The [theme provider](../../apps/web/src/themes.tsx) wraps the stable application tree and uses a typed registry:

```ts
type ThemeId = 'paper-kitchen' | 'pixel-kitchen'

interface ThemeDefinition {
  label: string
  description: string
  chromeColor: string
  recipeArt?: Readonly<Record<string, string | undefined>>
}
```

The registry covers both IDs at compile time. The provider applies one `data-theme` attribute on the document and updates the browser's theme color. [Theme CSS](../../apps/web/src/styles/themes.css) scopes tokens and presentation to that attribute. Shared recipe cards use the original pixel icon for the three known sample recipes and a neutral inventory symbol for other recipes. Paper Kitchen renders the same recipes as text rows. Both use the same forms, API clients and mutations.

The [Settings dialog](../../apps/web/src/components/ThemeSettings.tsx) provides a small appearance preview and applies the selection immediately. The provider stores the canonical ID under `recipe-assistant-theme` in `localStorage`, separately from locale and application data. It maps legacy `pixel` to `pixel-kitchen` and unknown or missing values to `paper-kitchen`. When storage is unavailable, the user can still switch themes for the session.

Theme changes keep the current route and mounted editor state. The styles cover the library, recipe details and editing, JSON import, menus, shopping lists, sharing, settings, sheets and request states. Meal tracking, recipe collections, achievements, account-based preference sync and household collaboration stay in the product roadmap.

## Verification and release sequence

For visual review, compare Paper Kitchen's Library and Shopping at narrow mobile and desktop widths using the same sample data as Pixel Kitchen. Switch languages and themes in place. The prototype uses an isolated theme preference key, `recipe-ui-preview-theme`. Sample data resets on reload. Check selection, content wrapping, touch targets and Pixel icon loading. Reuse the [existing baseline](UI-Audit.md) for broader coverage. Device acceptance and production preference persistence belong to the implementation phase.

Production verification passed 80 backend tests, 38 frontend tests, 13 Playwright tests, TypeScript checks and the production build. The new browser tests cover in-place switching, reload persistence, legacy and invalid preferences, independent locale, pixel assets, and unsaved filters and shopping edits. Existing Playwright coverage exercises PWA installability, offline launch and update acceptance. A separate Chromium pass checked 36 route/theme views at 320, 390 and 1440 CSS pixels with sample data. Representative screenshots are under `apps/web/playwright-report/ui-redesign/production/`.

On iPhone Safari and the installed PWA, switch themes during a search and an unsaved edit, then reopen the app to check the stored theme. Check VoiceOver, keyboard and sheet focus, reduced motion, reachability above the keyboard and safe area, purchase/reconciliation/delete flows, and sharing and offline recovery. Compare device results separately from browser emulation.

Proposed commit separation, subject to approval:

1. Product vision, user stories and roadmap.
2. Two-theme review prototype, targeted captures, design system and project skill.
3. Production theme registry and settings, application styles, approved pixel assets and regression tests.
