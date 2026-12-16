# FlowerChain — Comprehensive Project Audit (`PROJECT_AUDIT.md`)

> **Audit Date:** 2026-12-16  
> **Scope:** Full-stack discovery of the existing FlowerChain Multi-Branch Flower Commerce platform (Storefront, Admin Workbench, Backend Modular Monolith, PostgreSQL Schema, External Integrations, Visual/UX Baseline).  
> **Safety Constraint:** Strictly scoped to `web_ite` (FlowerChain). Zero modifications outside this workspace.

---

## 1. Executive Summary & Health Baseline

| Layer | Technology Stack | Verified Status |
|---|---|---|
| **Backend** | Java 21 · Spring Boot 3.5 · Spring Modulith · PostgreSQL 16 · Flyway | **124/124 tests PASS** (`mvnw.cmd -o test -B`), 12 clean Modulith boundaries |
| **Storefront** | React 19 · TypeScript · Vite 6 SSR + Prerender · Three.js `0.187` | **SSR + 8 prerendered pages + 9 route shells PASS** |
| **Admin Portal** | React 19 · TypeScript · Vite 6 · Shared Design Package | **Production Build PASS** |
| **Automated QA** | Vitest (`75/75 PASS`) · Playwright Chromium E2E (`5/5 PASS`) | **0 horizontal overflow** at `1440×900` & `390×844` |
| **Git State** | `origin/main` (`cc8d74e`) | Cleanly synced; local-only `.claude/` & `.taste-skill/` untouched |

---

## 2. Backend Architecture Inventory (`backend/`)

### 2.1 Modular Monolith — 12 Spring Modulith Modules
`audit`, `branch`, `catalog`, `customer`, `delivery`, `identity`, `inventory`, `notification`, `order`, `payment`, `reporting`, `shared`.

### 2.2 REST API Surface — 16 Controllers
- **Storefront & Customer:** `BranchController`, `GeocodingController`, `CatalogController`, `StorefrontCustomerController`, `OrderController`, `PaymentCheckoutController`, `PaymentController`, `TurnstileConfigController`, `NotificationController`.
- **Admin & Operations:** `AdminIdentityController`, `AdminAuditController`, `InventoryController`, `DeliveryController`, `CourierDispatchController`, `MediaUploadController`, `ReportingController`.

### 2.3 Database & Migrations — 11 Flyway SQL Scripts
1. `V202611240100__create_shared_and_branch_tables.sql`
2. `V202611240200__create_audit_logs_table.sql`
3. `V202611240300__create_identity_and_customer_tables.sql`
4. `V202611240400__create_catalog_and_branch_prices_tables.sql`
5. `V202611240500__create_inventory_and_transfers_tables.sql`
6. `V202611240600__create_orders_and_deliveries_tables.sql`
7. `V202611240700__create_payments_webhooks_and_refunds_tables.sql`
8. `V202611240800__create_notifications_table.sql`
9. `V202611240900__create_document_number_sequences.sql`
10. `V202612020100__add_declared_order_payment_method.sql`
11. `V202612090100__create_payment_checkout_sessions.sql`

### 2.4 Security, RBAC & Validation
- **Authentication:** JWT HS256 (`FlowerChainPrincipal` with `actorType`: `CUSTOMER` / `STAFF` and `actorId`).
- **Authorization:** Branch-scoped RBAC via `BranchAuthorizationGuard` (`SYSTEM_OWNER`, `HQ_MANAGER`, `BRANCH_MANAGER`, `STAFF`).
- **Exception Handling:** Complete RFC 7807 `ProblemDetail` mapping in `GlobalExceptionHandler.java`.
- **Temporal & Expiry Rules:** Enforced product availability windows (`availableFrom`/`availableUntil`), delivery time slot validation, and half-open reporting windows `[from, to)`.

### 2.5 External Production Integrations (All Wired with Safe Local Fallbacks)
1. **Goong Maps Geocoding** (`GET /api/v1/storefront/geocode` + Vietnam fallback).
2. **Resend Email & Zalo ZNS** (`ExternalNotificationGateway`).
3. **Cloudflare R2 / S3 SigV4 Media Storage** (`POST /api/v1/admin/media/upload` + local fallback `GET /api/v1/media/{fileName}`).
4. **Cloudflare Turnstile** (`TurnstileVerifier` + `TurnstileConfigController`).
5. **VNPay HMAC-SHA512 / PayOS VietQR / Sandbox Checkout** (`POST /api/v1/storefront/payments/checkout-session`).
6. **Ahamove Courier Dispatch** (`POST /api/v1/admin/orders/{orderId}/delivery/dispatch-courier`).

---

## 3. Frontend Architecture Inventory (`frontend/`)

- **Storefront (`frontend/storefront/src/` — 35 files):**
  - Routes: `/`, `/bouquets`, `/products/:sku`, `/branches`, `/order-delivery`, `/orders`, `/account`, `/saved`, `/seasonal`, `/flower-care`, `/payment-status`.
  - Flagship Interactive Modules:
    - **3D Bouquet Teardown Studio v2** (`BouquetTeardown3D.tsx`, `bouquetModel.ts`): 5-layer procedural Three.js bouquet, explode slider, X-Ray, CAD wireframe + polar grid, vertical cross-section clipping plane, 3 lighting moods (`Studio`, `Hoàng hôn`, `Dạ tiệc`), and floating botanical particles.
    - **Atelier Intelligence Lab** (`AtelierTechHub.tsx`, `techModels.ts`): 4-axis AI Floral Sommelier, interactive Haversine Branch Routing Radar, Arrhenius Botanical Freshness Curve Simulator.
    - **Editorial Product Detail & Live Cart:** Lightbox zoom, 3D teardown toggle, gift occasion + free card note persisted into Cart Drawer, cross-branch stock/price table, Live Wishlist (`/saved`).
- **Admin Workbench (`frontend/admin/src/` — 13 files):**
  - 6-step operational workbench + **Live Admin Operations Hub** (`LiveAdminOperations.tsx`) for live branch inventory, goods receipt, stock adjustment, transfers, revenue/audit reports, and R2/S3 product photo upload.
- **Visual Assets (`frontend/storefront/public/images/`):**
  - 17 unique curated botanical photos (`.webp` / `.jpg`), zero broken images verified in Chromium.

---

## 4. Visual & UX Baseline Audit (Verified in Live Chromium)

- **Strengths:**
  - Clean **Minimalism + Editorial** aesthetic with strict **60–30–10** brand color balance (`#f7f2ea` linen / `#2c2220` espresso / `#682735` rose-burgundy on Storefront; `#f4f6f1` / `#172b22` / `#2f633f` on Admin).
  - Strong Vietnamese typography (`Cormorant Garamond` + `Be Vietnam Pro`), `tabular-nums`, custom browser surfaces (`::selection`, `caret-color`, `scrollbar-color`, `scroll-padding-top`).
  - Zero horizontal overflow at `1440×900` and `390×844` across both apps.
- **Next-Generation Gaps (Opportunities to Reach Portfolio / Awwwards Tier):**
  1. **Interactive Bespoke Bouquet Composer (3D Co-Creation):** Currently users can *inspect* 5 preset bouquets in 3D, but cannot *compose* their own custom bouquet (choosing primary flower species, secondary accent blooms, wrap material, ribbon tone, stem count, and seeing live price + live 3D update + "Thêm bó hoa tự thiết kế vào giỏ").
  2. **Command Palette / Instant Editorial Search (`Ctrl+K`):** Power shoppers & florists lack an instant spotlight search overlay for bouquets, occasions, branches, and 3D inspection.
  3. **Scroll-Choreographed Editorial Storytelling & Live Scent/Origin Specimen Sheet:** Product detail pages can be elevated with a botanical specimen dossier (origin altitude e.g., Đà Lạt 1,500m, fragrance intensity scale, petal longevity index, and interactive care timeline).
  4. **Checkout & Payment UX Elevation:** Surface the already-built **VNPay / PayOS VietQR** checkout session alongside COD directly in the customer checkout flow with clear visual payment method cards.
  5. **Admin Executive Command View:** Upgrade Admin with real-time branch health indicators, keyboard navigation hints, and one-click Ahamove courier dispatch trigger directly from live order rows.
