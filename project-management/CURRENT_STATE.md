# Current state

- **Last updated:** 2026-12-09
- **Read this first** at the start of every session, then follow the `project-orchestration` skill.

## Where we are

| Item | State |
|---|---|
| Phase | **Live COD implemented; production readiness not yet verified.** `TASK-018` and `TASK-019` are in `TESTING`. |
| Backend (`backend/`) | 12 Spring Boot modules and 10 Flyway migrations. `mvnw.cmd -o verify -B` built successfully with 12 unit/Modulith tests passing; all 6 PostgreSQL integration tests were skipped locally because Docker was unavailable. |
| Frontend (`frontend/`) | `/checkout` and `/order-delivery` use the live COD API. Locally, `npm run typecheck`, `npm test -- --reporter=dot` (9 passed), `npm run build`, and `npm run test:e2e` with `CI=true` (3 passed against demo or stubbed APIs) succeeded. |
| Infrastructure & CI/CD | `.github/workflows/backend-ci.yml`, `.github/workflows/frontend-ci.yml`, `infra/Dockerfile.backend`, `infra/Dockerfile.frontend`, `infra/docker-compose.yml`, and `docs/deployment/README.md` complete. |
| Security & Hooks | `protect-secrets` hook active and verified (`27/27 PASS`); `REQ-001`..`017` baseline business rules enforced in DB constraints, service logic, API controllers, and UI components. |

## Online payment and integrations (2026-12-09, on `main` since `a5e2246`; Backend and Frontend CI passed)

- `TASK-043` DONE (register of the `3250645` adapters). `TASK-044` (UI wiring: online payment, Turnstile, Ahamove button, email/Zalo) and `TASK-045` (VNPay IPN and PayOS webhooks) are in `TESTING`. First security review: REQUEST CHANGES; re-review: **APPROVE WITH FINDINGS for merging**, go-live still blocked (`BLK-004`). All findings of both reviews that belong to this branch are fixed.
- Evidence: Backend CI `48270402657` on `a5e2246`: 85 unit and 27 PostgreSQL integration tests, 0 failures, 0 skipped (`TEST-062`, `TEST-063`, `TEST-068`, `TEST-070` PASSING); Frontend CI `48270402636` passed.
- **Go-live gate for online payment** (all needed before any live gateway key is set):
  1. Done 2026-12-09 at the owner's request ("MERGE BUG-011 012 022 VÀO MAIN"): `fix/BUG-022-webhook-secret` (`b581f54`), `fix/BUG-012-013-026-review-follow-ups` (`6196a34`, also fixes review finding #2: a staff cancel can overwrite PAID) and `fix/BUG-011-cod-only-checkout` (`d8ab4e2`) merged into `main`. Settled check: only `PENDING_PAYMENT` + `UNPAID` can be paid, any other capture is `NEEDS_REFUND` (`TEST-049` updated). `POST /storefront/orders` answers `ONLINE_CHECKOUT_REQUIRED` for `ONLINE_GATEWAY` and `COD_DELIVERY_REQUIRED` for anything else but DELIVERY + COD. Local `sh ./mvnw -o -B test`: 124 run, 0 failures. security-reviewer check of the conflict resolutions and CI on `main`: see `PROGRESS.md`.
  2. Owner answers `B13` (how long an unpaid online order holds stock, `BUG-038`) and `B25` (refund a late capture automatically or after staff review, `BUG-043`).
  3. security-reviewer re-review of this branch; CI green including `TEST-068`.
  4. One real sandbox payment each with VNPay and PayOS (owner's merchant accounts, public notification URL).
  5. Production keeps `FLOWERCHAIN_PAYMENT_SANDBOX_WEBHOOK_ENABLED` and `FLOWERCHAIN_PAYMENT_SANDBOX_CHECKOUT_ENABLED` false and sets `FLOWERCHAIN_VNPAY_PAY_URL` to the production URL.
  6. Page copy still says "COD only" and must change when online payment goes live: `HomeLandingSections.tsx` lines 12, 113, 143; `StorefrontApp.tsx` around lines 696, 831, 836, 871; `LiveStorefrontPages.tsx` line 722.
- New bugs from the reviews, not fixed yet: `BUG-037` (courier double booking, MEDIUM), `BUG-038` (stock held by unpaid online orders, MEDIUM), `BUG-043` (no staff screen for `NEEDS_REFUND`, MEDIUM), `BUG-039` to `BUG-042` (LOW). `BUG-044` (payment notifications visible to every branch, LOW) is fixed on this branch.
- `BLK-004`: until the gate is met, live VNPay/PayOS keys, the Ahamove key and `FLOWERCHAIN_PAYMENT_SANDBOX_WEBHOOK_ENABLED` stay unset in every shared environment.

## Open blockers

- `BLK-003` is resolved for the first live slice: cash on delivery only. Online payment and recording cash collection are deferred.
- PostgreSQL verification runs on `main`: 22 integration tests, one per case, 0 failures, 0 skipped (Backend CI run `46830178384`, `4635fb0`). `BUG-004` is closed.
- **Online payment must not be enabled** until `BUG-007` (two captures for one order, suspected) and `BUG-008` (a later event for a recorded transaction is dropped) are fixed. Both are CRITICAL, older than this work, and do not affect cash on delivery. `BUG-006` (concurrent duplicate webhooks got `500`) is fixed on `main`. `BUG-011` to `BUG-013` and `BUG-022` (the webhook secret falls back to a value published in the repository) must also be fixed first.

## Next step

1. Done: the five branches (`fix/BUG-004-backend-ci`, `chore/TASK-022-boundary-tests`, `fix/BUG-005-stock-overflow`, `fix/TASK-023-postgresql-scenarios`, `feat/TASK-026-storefront-landing`) were merged into `main` in that order (`4635fb0`, 2026-12-02). Another session merged them locally, without pull requests, and pushed. `main` CI passed: Frontend run `46830178322`, Backend run `46830178384` (47 unit, 22 integration, 0 skipped).
   Still open:
   - The owner reviews the redesigned homepage (TASK-035, branch `feat/TASK-035-storefront-landing-redesign`, pushed for a pull request), which replaces the TASK-026 layout.
   - The owner decides whether the storefront cards keep TASK-030's 3D tilt and flip-in, or TASK-026's flat lift.
   - `B24` (the SEO text).
2. Then finish `TASK-018` and `TASK-019`: their PostgreSQL tests (`TEST-022`, `TEST-023`, `TEST-025`) passed on the fix branch. Do not run the new sequence migration while older application instances are still writing documents.
3. Fixes waiting for the owner to open and merge the pull requests. CI passed on each; the security review result is given where one was needed:
   - `fix/BUG-010-home-shop-reset` (LOW; storefront display only, no review needed).
   - `fix/BUG-011-cod-only-checkout` (HIGH; APPROVE WITH FOLLOW-UPS, done in `d474dc4`). Merged into `main` 2026-12-09 (`d8ab4e2`).
   - `fix/BUG-014-015-order-input-guards` (MEDIUM; APPROVE).
   - `fix/BUG-016-021-input-validation` (LOW, plus `BUG-027` MEDIUM; APPROVE WITH FOLLOW-UPS, done).
   - `fix/BUG-028-spring-boot-upgrade` (MEDIUM, `DEC-031`; APPROVE WITH FOLLOW-UPS, done in `297f58c`).
   - `fix/BUG-031-bidi-control-characters` (LOW; stacked on the BUG-016 branch, so merge that one first; APPROVE WITH FOLLOW-UPS, done in `b73ebba`).
   - Merge conflicts (`git merge-tree`, 2026-12-04), to resolve on the second branch of each pair after the first is merged: BUG-016 (and BUG-031) with BUG-011 and BUG-014, in the errors table of `docs/api/errors-auth-and-examples.md` only; BUG-016 (and BUG-031) with BUG-028, in `CustomerService.register` (two neighbouring lines); TASK-035 with BUG-010, in three storefront files. Every other pair merges cleanly.
   - `fix/BUG-022-webhook-secret` (MEDIUM; APPROVE WITH FOLLOW-UPS, done in `2297bf1`). Merged into `main` 2026-12-09 (`b581f54`). A backend started by hand now needs `FLOWERCHAIN_PAYMENT_WEBHOOK_SECRET` (random, at least 32 bytes); `run-local.bat` makes one.
   - `fix/BUG-012-013-026-review-follow-ups` (HIGH; APPROVE WITH FOLLOW-UPS, done in `eec9ea7`). Merged into `main` 2026-12-09 (`6196a34`).
   - `fix/BUG-023-025-number-bounds` (`e5b0314`): overlaps `20b30c6` on `main`; keep or drop is the owner's decision.
   - Open: `BUG-032` (MEDIUM: needs the owner's decision on the Spring Boot line), `BUG-030`, `BUG-033`, `BUG-034`, `BUG-035` (LOW). `BUG-023` to `BUG-025` and `BUG-029` are fixed on `main` (`20b30c6`) but have no tests yet.
   - Since 2026-12-04 another session pushes code straight to `main` without pull requests or reviews (`5110031`, `20b30c6`, `91985e6`, `519112a`). `5110031` conflicts with `TASK-035` in `storefront.css` and adds a homepage section; the owner decides which homepage to keep.
4. Test strategy A12 (how audit rows are kept immutable, needs a DEC) and A13 (tests for `BUG-007`, `BUG-008`); A11 rollback test (`BUG-005` is merged); review TASK-020, TASK-022 and TASK-024.
