# Deployment, CI/CD, and Production Readiness Runbook

- **Status:** APPROVED
- **Last updated:** 2026-12-04
- **Owner:** devops-engineer · **Phases:** 11 & 12 (Deployment Preparation & Production Readiness)

---

## 1. Infrastructure Artifacts

| Artifact | Path | Purpose |
|---|---|---|
| **Backend Dockerfile** | `infra/Dockerfile.backend` | Multi-stage Eclipse Temurin JDK 21 build producing a minimal non-root JRE 21 Alpine container (`USER flowerchain`). |
| **Frontend Dockerfile** | `infra/Dockerfile.frontend` | Multi-stage Node 22 build compiling `@flowerchain/shared`, `@flowerchain/storefront`, and `@flowerchain/admin` static bundles into Nginx 1.27 Alpine. |
| **Docker Compose Stack** | `infra/docker-compose.yml` | Reproducible full-stack environment with PostgreSQL 16 (`postgres:16-alpine`), Spring Boot 3.4 Modular Monolith (`backend`), and Nginx static host (`frontend`). |
| **Backend CI Pipeline** | `.github/workflows/backend-ci.yml` | Runs `sh ./mvnw verify -B` on Ubuntu with JDK 21 (Temurin) and Docker for PostgreSQL 16 Testcontainers integration tests (`DEC-015`). |
| **Frontend CI Pipeline** | `.github/workflows/frontend-ci.yml` | Installs dependencies with `npm ci`, runs typecheck, Vitest and both builds, then installs Chromium and runs the Playwright demo journeys. |

---

## 2. Environment Variables & Secrets Policy (`CLAUDE.md` §8)

Never commit `.env` files or real credentials. Copy `backend/.env.example` to a local untracked `.env` or inject environment variables via your secret store:

| Variable | Required | Default (Dev Fallback) | Description |
|---|---|---|---|
| `SPRING_DATASOURCE_URL` | Yes | `jdbc:postgresql://localhost:5432/flowerchain` | PostgreSQL 16 JDBC connection URL |
| `SPRING_DATASOURCE_USERNAME` | Yes | `flowerchain` | Database user |
| `SPRING_DATASOURCE_PASSWORD` | Yes | *(must be supplied via secret store)* | Database password |
| `FLOWERCHAIN_PAYMENT_WEBHOOK_SECRET` | Yes | *(no default; must be supplied via secret store)* | Cryptographic HMAC-SHA256 secret used to verify `/api/v1/webhooks/payments/{provider}` (`REQ-009`). The backend refuses to start when it is missing, shorter than 32 bytes, or a value published in the repository (`BUG-022`). `run-local.bat` makes a random one for each local run when it is not set. |
| `FLOWERCHAIN_CORS_ALLOWED_ORIGINS` | Yes | `http://localhost:5173,http://localhost:5174` | Comma-separated allowed origins for Storefront and Admin apps |

---

## 3. Local & Staging Execution Commands

### 3.1 Backend Build & Verification
```bash
cd backend
./mvnw test -B        # Runs JUnit 5 unit tests + Spring Modulith acyclic boundary verification
./mvnw verify -B      # Runs full suite including PostgreSQL 16 Testcontainers integration tests (in CI or with Docker running)
```

### 3.2 Frontend Build & Verification
```bash
cd frontend
npm ci
npm run typecheck     # Strict TypeScript verification across shared, storefront, and admin
npm test              # Runs Vitest UI Acceptance Criteria suite
npm run build         # Builds production bundles for storefront and admin
npx playwright install chromium
npm run test:e2e      # Runs the demo journeys on isolated storefront (15173) and admin (15174) ports
```

### 3.3 Storefront URLs, Search Console and Google Ads

The frontend container uses the origin root for the public storefront, `/admin/` for the workbench and `/api/` for the backend proxy. Public landing pages are rendered as HTML at build time. The sitemap lists only public pages, and Nginx applies `noindex` to admin and private storefront routes.

Supply storefront settings to Compose before building. Vite includes these settings in the published frontend.
For a standalone storefront build, copy `frontend/storefront/.env.example` to `frontend/storefront/.env.local`, fill in the values, and run `npm run build --workspace=@flowerchain/storefront` from `frontend/`. The standalone site URL can include a mount path. An unconfigured build sets `noindex` and omits the sitemap.

| Build variable | Use |
|---|---|
| `VITE_STOREFRONT_URL` | Public HTTPS origin with no path or query. The build uses it for canonical URLs and the sitemap. |
| `VITE_STOREFRONT_CONTACT_PHONE` | Published business telephone number in international format, starting with `+`. |
| `VITE_GOOGLE_ADS_ID` | Google Ads tag ID beginning with `AW-`. |
| `VITE_GOOGLE_ADS_CALL_CONVERSION_LABEL` | Google Ads conversion label for clicks on the published phone link. |
| `VITE_GOOGLE_ADS_CONVERSION_LABEL` | Purchase label for a future verified checkout integration. Leave it unset unless verified purchase tracking is approved and implemented. |

Check the release from the repository root.

```bash
docker compose -f infra/docker-compose.yml up --build -d
curl -I http://localhost:8081/bouquets/rrb-01
curl -I http://localhost:8081/robots.txt
curl -I http://localhost:8081/admin/
curl -I http://localhost:8081/checkout
curl -I 'http://localhost:8081/storefront/bouquets/rrb-01?utm_source=ads'
curl -I http://localhost:8081/bouquets/unknown
```

The product and robots URLs return `200`. Admin and checkout responses include `X-Robots-Tag: noindex, nofollow`. The legacy product URL returns a permanent redirect with the original query, and the unknown product returns `404`. With the public origin configured, verify `/sitemap.xml` on that origin.

1. Verify your public domain in Search Console and submit `sitemap.xml`. Use URL Inspection on a catalog or product URL to confirm the live canonical and rendered page. [Search Console ownership verification](https://support.google.com/webmasters/answer/9008080) · [Inspect or request recrawl](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl)
2. Create a dedicated phone-link click conversion in Google Ads. Rebuild with the tag ID, call conversion label and business number. In Tag Assistant, open a public storefront page, choose **Allow measurement** under **Advertising preferences**, and check a test click on the phone link. The event records the click. [Google Ads phone-link guidance](https://support.google.com/google-ads/answer/6095878) · [Tag Assistant verification](https://support.google.com/google-ads/answer/10031686)

### 3.4 Place a live COD order

1. In a disposable or approved test environment, confirm the backend has an active branch covering the test address, a sellable product with a branch price, positive inventory, and an active staff account authorized for that branch. An empty database cannot accept a customer order until these records are set up.
2. Open `/order-delivery` (or `/checkout`). Choose products from a live branch catalog and register or sign in as a customer. Enter the recipient details and the latitude and longitude of the delivery pin. This release does not geocode street addresses.
3. Request a quote. Confirm the processing branch and cash total, then place the order. Keep the number on the server receipt. The order is `CONFIRMED`, with payment method `COD` and payment status `UNPAID`.
4. Sign in to **Live delivery** in `/admin/` as staff for the processing branch and locate the same order number. Verify the recipient and COD total. A staff account for another branch must not see it.

The same-origin proxy must route `/api/v1` to the backend. The two checkout pages are not indexed; they do not display a successful receipt if the API is unavailable. The old simulated checkout is development-only (`?demo=1` on `/checkout`). Customer sign-in currently uses process-local backend sessions: a backend restart requires a new sign-in. Do not assume sessions work across independent backend replicas. If the response to a submission is lost, use **Retry same order** in the same checkout rather than starting a new order; the retry attempt is not retained on a page reload.

### 3.5 Workbench live delivery

Open **Live delivery** in the workbench and sign in with an active staff account from the backend. The workbench uses the same-origin `/api/v1` proxy and shows persisted delivery orders within the account’s authorized branch scope, including live storefront COD orders. Order details show the COD total and whether collection has been recorded; this flow does not record collection.

1. Select a backend order and check the pickup and drop-off details. Use **Start preparing** and **Mark ready for delivery** as the branch prepares the order.
2. Book the delivery through the carrier’s official portal or app. Enter the carrier, the returned reference and any handover note in the workbench. **Save carrier reference** persists these fields through `PUT /api/v1/admin/orders/{orderId}/delivery`.
3. Use **Mark handed to courier** after physical handoff and **Mark delivered** after confirming delivery to the recipient. Check progress in the carrier portal or app. Automatic booking and carrier status updates require a separate API integration.

- **beDelivery** provides staging and production access to approved partners. Use its onboarding guide for quoting, booking and callback requirements. [beDelivery partner API](https://developers.be.com.vn/docs/delivery-api-13/open-api-be-deli-overview-%24d-27)
- **GrabExpress** coordinates API access through its business partner program. [Grab Vietnam partnerships](https://www.grab.com/vn/business/partnerships/)
- **SPX Express** restricts its API and token access to authorized customers under Section 11 of its Vietnam terms. **ShopeeFood** documents a merchant integration for stores selling on ShopeeFood. [SPX Express API terms](https://spx.vn/vi/dieu-khoan-su-dung.html) · [ShopeeFood merchant integration](https://merchant.shopeefood.vn/edu/article/huong-dan-tich-hop-shopeefood-tren-sapo)

---

## 4. Production Go-Live & Backup/Restore Checklist (Phase 12)

1. **Database Migrations (`CLAUDE.md` §6):**
   - Flyway migrations `V202611240100` through `V202612020100` run automatically on application startup with Hibernate `ddl-auto: validate`.
   - Take a `pg_dump -Fc` snapshot prior to any production release.
   - For the first deployment of `V202611240900`, stop all older backend instances and other writers to orders, goods receipts, and stock transfers before the migration runs. Do not run both number allocators at once. Seed the sequences while writes are paused, then resume traffic only on the upgraded version. If existing numbers came from manual imports rather than the application, verify that their `ORD-`, `GR-`, and `TRF-` numeric suffixes fit in a PostgreSQL `bigint` with room for the next allocated number before rollout.
2. **Baseline Guardrails Verification (`REQ-001`..`017`):**
   - Database `CHECK` constraints enforce `available_stock >= 0` (`REQ-007`) and `signature_verified = true` (`REQ-009`).
   - Database `UNIQUE` constraints enforce `(provider, provider_event_id)` and `(provider, provider_transaction_id)` (`REQ-010`).
   - Health endpoint `/actuator/health` returns `200 OK` without exposing sensitive environment details.
