# Restaurant UX changelog

## Baseline

- Starting commit: `f9f2c20` (`Add NFC setup to restaurant tables`).
- Baseline checks on 2026-11-20: `npx tsc --noEmit`, `npm run lint`, and `npm run build` all pass.
- `docs/CHANGELOG-restaurant.md` was not present. History shows the restaurant system was introduced in `4f71153`; subsequent changes include onboarding/role boundaries (`fcb17bf`), visual polish (`4e084b4`), and NFC table links (`f9f2c20`). There is no earlier admin-by-section split, guest session, or payment audit flow.
- No database migrations have been applied as part of this UX work. New schema changes must be run manually against the intended Supabase project.

## Work log

| Block | Scope | Status | Commit |
|---|---|---|---|
| Documentation | Current and target flow maps; guest baseline screenshot | Complete | `7250396` |
| Admin architecture | Split restaurant panel by section before role/payment changes | Complete | `82bd211` |
| P0 guest | A1, A2, A5, A6, A7; order tracking details from A8 | Core complete; A13 states and full e2e remain | `aad12c0` |
| P0 access | B1, B2 | Not started | — |
| P0 payment | B5 | Not started | — |
| P1 guest | A3, A4, A7–A11, A14–A17 | Not started | — |
| P1 staff | B3, B4, B6, B7 | Not started | — |
| P2 and cross-cutting | A8, A12, B8–B13, C1–C3 | Not started | — |
| Plov City visual redesign | Bright Uzbek national theme, gold naksh, responsive guest menu and cart | Complete | Pending commit |

## Before / after summary

| Path | Before | Target |
|---|---|---|
| Guest cart | React-only state; disappears on navigation or reload | Versioned 12-hour device session, reconciled with current menu |
| Order success | Tracking page with a small brand link back to menu | Persistent “Меню” and “Заказать ещё” paths; no duplicate on retry |
| Reviews | Only after delivered/completed; plain stars and comment | Accessible rating, structured feedback, duplicate-safe response, and clear next actions |
| Staff access | Sign-in goes to analytics; restaurant sections are not filtered | Role-specific entry point and navigation, backed by server authorization |
| Payment | A select change records payment immediately | Explicit amount/method confirmation, audited record, and authorized correction path |

## Outstanding measurements

- Lighthouse LCP / CLS / INP before and after: not measured yet. Do not infer values from build output.
- Kitchen baseline screenshot: not captured because the admin route is protected and there was no mocked kitchen fixture.
- Playwright/axe suites, guest-session unit tests, responsive after-screenshots, and CI integration: not run or added yet.

## Roadmap

- Telegram notices for new orders and low reviews.
- NFC/QR scan events for restaurant table links.
- Real Payme, Click, or Uzum payment-provider integration only after merchant credentials and provider onboarding.
- Plov City menu captures: `docs/ux/after/plov-city-menu-360x800.png`, `docs/ux/after/plov-city-menu-1440x900.png`, and `docs/ux/after/plov-city-cart-mobile.png`.
