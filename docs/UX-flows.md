# Restaurant UX flows

This is the baseline recorded before the UX changes. It is based on the current routes, components, and API handlers; Bella Italia's menu is synthetic demo data.

Baseline screenshot: [guest menu at 360 × 800](ux/before/guest-360.png). It captures the full page, so the saved PNG is 360 × 2407. The kitchen route is protected by Supabase authentication and no mocked kitchen fixture existed yet; a truthful pre-change kitchen screenshot could not be captured without adding that fixture.

## Current guest flow

```mermaid
flowchart TD
  Q[Scan table QR / tap NFC] --> M[Menu for restaurant and table]
  M --> C[Add dishes to in-memory cart]
  C -->|Submit| O[Create order through public API]
  O -->|Success| T[Tracking link]
  T -->|Poll every 5 seconds| S[Status and total]
  S -->|Delivered or completed| R[Optional rating and comment]
  R -->|Review submitted| E[Thank-you message]
  E -. no order-again action .-> X[Guest has to find the menu link]
  C -. reload / leave page .-> L[Cart is lost]
  T -. browser back .-> B[Previous browser history entry]
```

### Observed gaps

- Cart, cart notes, and review form state live only in React state. Reloading or leaving the menu loses the cart; tracking does not show a device order list.
- The tracking screen links to the menu through a small BirTapCard brand link. It has no persistent menu action or clear “Заказать ещё” action after review.
- A review is only offered for `delivered` and `completed`; the UI does not distinguish “already reviewed” from other submit errors.
- The cart sends product IDs and quantities, but not per-item notes or modifier selections. It has no client idempotency key or structured price-change recovery.
- The menu has no allergen filter or visible allergen chips, even though allergen data is returned.
- Tracking polls every five seconds even when its tab is hidden. Order states expose six labels to guests, including “Завершён”.
- Menu loading/not-found failures do not explain whether a restaurant or table is unavailable.

## Current staff flow

```mermaid
flowchart TD
  I[Sign in] --> D[/dashboard]
  D --> RA[Restaurant workspace]
  RA --> N[All six sections appear in navigation]
  N --> ORD[Orders]
  N --> KIT[Kitchen]
  N --> MEN[Menu]
  N --> TAB[Tables]
  N --> REV[Reviews]
  N --> TEAM[Team]
  ORD --> PAY[Choose payment method in select]
  PAY -->|onChange writes immediately| PAID[Payment recorded]
  KIT -->|same shared panel| ORD
```

### Observed gaps

- Sign-in routes to `/dashboard`, regardless of restaurant role.
- The restaurant shell does not filter its sections by the active user's role.
- Payment selection is submitted immediately from a select control, without a confirmation step or recovery path.
- The orders and kitchen screens share one large panel and use a global busy flag for actions.

## Target guest flow

```mermaid
flowchart TD
  Q[Scan QR / tap NFC] --> M[Menu for the selected table]
  M --> F[Search, category, allergen filters]
  F --> D[Dish details, allergens, modifiers, item note]
  D --> C[Persistent cart and per-item notes]
  C -->|Confirm order| API[Idempotent server order creation]
  API -->|Created| T[Tracking: restaurant, table, status, items, total]
  T -->|Menu| M
  T -->|Order more| M2[Same table, clean cart]
  T -->|Eligible status| R[Review with accessible rating and tags]
  R --> THANKS[Thank you]
  THANKS -->|Order more / return to menu| M2
  T --> O[My orders for this table]
  M --> O
  O -->|Choose an order| T
  C -. offline / timeout .-> REC[Keep cart and retry safely]
```

## Target staff flow

```mermaid
flowchart TD
  I[Sign in] --> ROUTE{Restaurant roles}
  ROUTE -->|Kitchen| K[Kitchen workspace]
  ROUTE -->|Staff| O[Orders workspace]
  ROUTE -->|Restaurant admin| A[Restaurant setup and management]
  ROUTE -->|Super admin| S[Network dashboard]
  A --> TEAM[Invite team]
  A --> MENU[Edit menu / stop list]
  A --> TABLES[Tables and QR/NFC]
  O --> ORDERS[Filter, search, fulfil orders]
  ORDERS --> CONFIRM[Confirm payment details]
  CONFIRM --> AUDIT[Audited payment record and correction path]
  K --> KITCHEN[Large, role-specific kitchen queue]
```

## Status

The target diagram is the acceptance direction, not a claim that every item is implemented. Progress and deferred work are tracked in [UX-changelog.md](UX-changelog.md).
