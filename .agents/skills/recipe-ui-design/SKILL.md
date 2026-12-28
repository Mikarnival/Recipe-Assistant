---
name: recipe-ui-design
description: Design and review Recipe Assistant's bilingual React/PWA screens, Paper Kitchen and Pixel Kitchen themes, shared mobile workflows, visual prototypes, and responsive regression checks. Apply to Web UI/UX work in this repository.
---

# Recipe Assistant UI design

Read [UI Design System](../../../docs/Design/UI-Design-System.md) for the theme identities, component contract and planned registry. Read [UI Audit](../../../docs/Design/UI-Audit.md) for the previous baseline when testing a route or planning device QA. [Skill Evaluation](../../../docs/Design/Skill-Evaluation.md) records the third-party skill decisions.

- Respect the current approval scope. While visual approval is pending, keep the review in `docs/Design/prototypes/` with common sample data. Present Paper Kitchen's Library and Shopping at 390 CSS px first, then a targeted desktop view. Reuse the Pixel Kitchen prototype and earlier audit captures.
- Paper Kitchen is the default paper-kitchen theme. Use original comic-outline controls with bold dark contours, black and white fills, reverse-color selection, and short hard-edged offsets. Keep ordinary text on white. Pixel Kitchen is the optional pixel-kitchen theme. Retain its approved inventory layout, original food icons and retro palette. Record asset provenance.
- Keep shared routes, actions and accessibility across both themes. On a phone, prioritize prominent ingredient names, aligned amounts, visible purchase status and contextual actions. Preserve shopping reconciliation preview, confirmation, completed group, manual additions, distinct purchased and available states, deletion, sharing and explicit save.
- After approval, use a single validated theme registry and CSS semantic tokens in a stable React tree with existing API clients. Persist the theme independently of locale. Migrate legacy `pixel` to `pixel-kitchen` and use `paper-kitchen` for other old or invalid preferences. Keep navigation, URL filters, drafts, menu choices and shopping state intact on a theme change.
- Use localized labels, leave user-authored text as supplied, and check both Simplified Chinese and English. Size key touch targets to at least 44 CSS px where space permits. Keep focus visible and modal actions reachable with the iOS keyboard open. Honor reduced motion and provide equivalent keyboard and screen-reader feedback.
- Verify representative widths, assets, workflow state and failure recovery. Preserve PWA update behavior, Mini Program compatibility and FastAPI contracts. Validate with fixtures or disposable data. Keep private hostnames, local databases, local seeds and device configuration outside design artifacts and commits. Leave meal tracking, recipe collections, gamification and household collaboration in the roadmap. Report browser checks and physical-device observations separately.
