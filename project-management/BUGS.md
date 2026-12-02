# Bugs

- **Last updated:** 2026-12-02
- **Statuses:** `OPEN` → `FIXING` → `VERIFYING` → `CLOSED` (or `WONT_FIX` with the owner's approval)
- **Severity:** `CRITICAL` (data loss, security, payments, negative stock) · `HIGH` · `MEDIUM` · `LOW`
- **Rules:** every bug has steps to reproduce, the expected and actual results, and the TEST ID that proves the fix. Critical and high bugs block a release. Log every defect, including one found and fixed inside the same task ([test-strategy.md](../docs/testing/test-strategy.md), P4).

| ID | Title | Severity | Found by / in | Related REQ / TASK | Status |
|---|---|---|---|---|---|
| BUG-001 | Checkout with an empty bag still offered order submission | MEDIUM | Engineering, TASK-018 (2026-12-01) | `REQ-005`, `FR-021`, TASK-018 | CLOSED |
| BUG-002 | Document numbers allocated inside the application process could collide | HIGH | Engineering, TASK-018 (2026-12-01) | `REQ-005`, `REQ-015`, `FR-018`, `FR-020`, `FR-021`, TASK-018 | CLOSED |
| BUG-003 | Simultaneous dispatch or receipt of one transfer could change stock twice | HIGH | Engineering, TASK-018 (2026-12-01) | `REQ-008`, `REQ-011`, `REQ-015`, `FR-018`, TASK-018 | CLOSED |
| BUG-004 | Backend CI never ran the PostgreSQL integration tests | HIGH | Claude (QA), TASK-020 (2026-12-02) | `DEC-015`, TASK-018 | CLOSED |
| BUG-005 | A very large received quantity overflows the stock counter and returns 500 | LOW | Claude (QA), TASK-022 (2026-12-02) | `REQ-007`, `FR-015`, `FR-018`, `B23`, TASK-022 | CLOSED |
| BUG-006 | Concurrent duplicate payment webhooks get HTTP 500 | CRITICAL | Claude (QA), TASK-024 (2026-12-02) | `REQ-010`, `FR-026`, TASK-024 | CLOSED |
| BUG-007 | Two different captured payments for one order can both be recorded (suspected) | CRITICAL | security-reviewer, BUG-006 review (2026-12-02) | `REQ-010`, `FR-025`, `FR-026` | VERIFYING |
| BUG-008 | A later webhook for an already recorded transaction is acknowledged and dropped | CRITICAL | security-reviewer, BUG-006 review (2026-12-02) | `REQ-010`, `FR-026` | VERIFYING |
| BUG-009 | Every prerendered storefront page contained the homepage | MEDIUM | Claude, TASK-026 (2026-12-02) | `FR-009`, `NFR-002`, TASK-026 | CLOSED |
| BUG-010 | Coming back to the homepage resets the chosen shop and reloads the bouquets | LOW | Claude, monitoring TASK-030 on main (2026-12-02) | TASK-026, TASK-030, `NFR-013` | VERIFYING |
| BUG-011 | The order API accepts online-payment orders although checkout is cash on delivery only | HIGH | security-reviewer, review of `2bdefa5` (2026-12-02) | `DEC-026`, `REQ-018`, `REQ-010` | OPEN |
| BUG-012 | A customer cancel and a payment webhook can overwrite each other's order update | HIGH | security-reviewer, review of `2bdefa5` (2026-12-02) | `REQ-010`, `REQ-005`, `FR-026` | OPEN |
| BUG-013 | A webhook is not checked against the recorded payment's order, amount and currency | MEDIUM | security-reviewer, review of `2bdefa5` (2026-12-02) | `REQ-009`, `REQ-010`, `FR-026` | OPEN |

Entries BUG-001 to BUG-003 were logged on 2026-12-02 (TASK-020) from the TASK-018 records in TASKS.md and PROGRESS.md. Their steps are reconstructed from those records, and their severities were assigned by QA and have not been reviewed yet.

### BUG-001: Checkout with an empty bag still offered order submission
- Severity: MEDIUM
- Found: 2026-12-01, engineering, storefront demo checkout (before `31daf77`)
- Related: `REQ-005`, `FR-021`, TASK-018
- Steps to reproduce: 1. Add a product to the storefront bag, then remove it. 2. Open `/checkout` directly.
- Expected: an empty-bag state with no order-submit action.
- Actual: the order-submit action was shown. Whether the backend would also have accepted an empty order was not recorded.
- Fix verified by: `TEST-021` (`npm test -- -t TEST-021` failed before the fix and passed after it, 2026-12-01).

### BUG-002: Document numbers allocated inside the application process could collide
- Severity: HIGH
- Found: 2026-12-01, engineering, backend (before `31daf77`)
- Related: `REQ-005`, `REQ-015`, `FR-018`, `FR-020`, `FR-021`, TASK-018
- Steps to reproduce: 1. Run two backend instances against one database. 2. Create an order, goods receipt or transfer on each at the same time.
- Expected: every document gets a unique, persistent number.
- Actual: numbers came from an in-memory counter in each process (`static AtomicLong` starting at 2000 in `OrderService` and at 1000 in `InventoryService`, commit `5589216`). Two instances, or one instance after a restart, could issue the same number.
- Fix: numbers allocated by PostgreSQL sequences (migration `V202611240900__create_document_number_sequences.sql`).
- Fix verified by: `TEST-022`, passed in CI run `46800967777` (2026-12-02, PostgreSQL 16; code identical to `main` apart from the Testcontainers fix for BUG-004).

### BUG-003: Simultaneous dispatch or receipt of one transfer could change stock twice
- Severity: HIGH
- Found: 2026-12-01, engineering, backend inventory module (before `31daf77`)
- Related: `REQ-008`, `REQ-011`, `REQ-015`, `FR-018`, TASK-018
- Steps to reproduce: 1. Create a stock transfer from Branch A to Branch B. 2. Send two dispatch requests for it at the same time (or, later, two receipt requests).
- Expected: one request succeeds, the other fails with `INVALID_TRANSFER_STATE`, and stock changes once per branch.
- Actual: both requests could pass the state check and move stock twice.
- Fix: the transfer row is locked for each dispatch and receipt (`StockTransferRepository`).
- Fix verified by: `TEST-023`. The unit part (wrong branch fails before the lock) passed locally; the PostgreSQL concurrency part passed in CI run `46800967777` (2026-12-02).

### BUG-004: Backend CI never ran the PostgreSQL integration tests
- Severity: HIGH. No PostgreSQL integration test had ever run, so every fix that depends on one was unverified.
- Title changed on 2026-12-02 from "Backend CI job fails before any test runs" once the root cause was found.
- Found: 2026-12-02, Claude (QA) through the public GitHub Actions API, commit `31daf77`
- Related: `DEC-015`, TASK-018 (acceptance criterion "CI runs backend verification")
- Steps to reproduce: 1. Push to `main`. 2. Open the Backend CI run.
- Expected: `sh ./mvnw verify -B` compiles, runs unit and Modulith tests, then the Testcontainers PostgreSQL tests.
- Actual: all three Backend CI runs so far failed in the Maven step: `46785797037` (`31daf77`), `45594267171` (`d943467`) and `45534295196` (`5589216`). In run `46785797037` the step failed about 1 second after it started and the whole job took 7 seconds, so Maven did not reach dependency download or compilation. The step log needs a GitHub sign-in and has not been read. On Windows, a clean checkout of `31daf77` with an empty Maven home runs `sh ./mvnw -v` successfully (Maven 3.9.16 downloaded from Maven Central), so the failure is specific to the Linux runner.
- Investigation (2026-12-02, branch `fix/BUG-004-backend-ci`):
  1. On failure, the workflow now publishes the last 40 Maven lines as an error annotation, readable without signing in (`b6a0848`). That run, and `main` at `dbd01bd` with the old workflow, both **passed**. The earlier failures about 1 second in were not reproduced; their cause is unknown (no log).
  2. Both passing runs spent only about 15 seconds in the verify step. The workflow now publishes the test totals and fails if Failsafe skipped any integration test (`5b39038`). Run `46800459241` then showed the **root cause**: `Tests run: 6, Skipped: 6`. Testcontainers 1.20.5, managed by Spring Boot 3.4.3, reported "Could not find a valid Docker environment" although `docker info` succeeded. `FlowerChainPostgreSqlIT` uses `@Testcontainers(disabledWithoutDocker = true)`, so it skipped silently and the job was green.
  3. Fix: `<testcontainers.version>1.21.4</testcontainers.version>` in `backend/pom.xml` (`f7a0baa`). 1.21.4 is the release that "makes version 1.21.x work with recent Docker Engine changes" (default Docker API version 1.44, testcontainers-java#11216). Test scope only; no new dependency.
- Fix verified by: CI run `46800967777` (2026-12-02): unit 12 run, 0 failures; integration 6 run, 0 failures, **0 skipped**; verify step 52 seconds. Moves to CLOSED when `fix/BUG-004-backend-ci` is merged and `main`'s Backend CI shows the same totals.
- Closed: Merged to `main` in `4635fb0` (2026-12-02, merged locally by another session without a pull request, then pushed). `main` Backend CI run `46830178384`: unit 47 run, integration 22 run, 0 failures, **0 skipped**.
- Note for TASK-021 (Spring Boot 4.2 reconciliation): keep the skipped-test guard in `backend-ci.yml`, and make sure the Testcontainers version used there includes the Docker API fix (1.21.4+, or 2.0.2+).

### BUG-005: A very large received quantity overflows the stock counter and returns 500
- Severity: LOW. Stock is not corrupted: PostgreSQL's `CHECK (available_stock >= 0)` rejects the wrapped value and the transaction rolls back. The caller gets an unhelpful error, and the case depends on a missing upper limit (`B23`).
- Found: 2026-12-02, Claude (QA), boundary tests for TASK-022 (commit `31daf77`)
- Related: `REQ-007`, `FR-015`, `FR-018`, `B23`, TASK-022
- Steps to reproduce: 1. Branch A holds 1 unit of product P. 2. Record a goods receipt for P at Branch A with `receivedQuantity` = `2147483647`, which passes `@Min(1)`. A transfer receipt into Branch A takes the same path (`InventoryService`, `targetInv.addAvailableStock`).
- Expected: the request is rejected with `400` Problem Details naming the field, and stock stays at 1.
- Actual, verified at unit level: `BranchInventoryEntity.addAvailableStock(Integer.MAX_VALUE)` on a row with 1 unit throws nothing, and the `int` wraps to a negative value. Actual end to end, inferred from the code and not run (needs PostgreSQL): the database `CHECK` rejects the flush and `GlobalExceptionHandler` answers `500 INTERNAL_ERROR`.
- Fix: `B23` was answered on 2026-12-02 with "no limit beyond available stock", so there is no business maximum to add. The fix is a technical guard: stock additions must not overflow and must be rejected with a `400` Problem Details. Inventory change, so it also needs the security-reviewer.
- Reproduced by: `TEST-028` `test028_addingStockBeyondTheIntegerRangeIsRejected`, `@Disabled` on branch `chore/TASK-022-boundary-tests`. Run with JUnit's disabled condition switched off (2026-12-02): `FAIL`, "Expecting code to raise a throwable".
- Fixed on branch `fix/BUG-005-stock-overflow` (`678e1cb`, `ff0a79f`): on-hand stock (available + reserved) may not exceed `Integer.MAX_VALUE`. Goods receipts, transfer receipts and positive stocktake adjustments that would exceed it get `400 QUANTITY_TOO_LARGE`, with no stock change and no movement row. Because reserved stock is counted, releasing a reservation can no longer overflow (found by the security review).
- Security review (security-reviewer, 2026-12-02): first pass APPROVE WITH NOTES; its notes 3 and 4 are fixed in `ff0a79f`; second pass APPROVE. Rows that already exceed the limit cannot exist yet, because nothing is in production.
- Fix verified by: `TEST-028` (overflow case enabled, plus 4 on-hand-stock cases) and `TEST-029`. `sh ./mvnw -o -B test` (2026-12-02): 46 run, 0 failures, 0 skipped. Moves to CLOSED when merged.
- Closed: Merged to `main` in `4635fb0` (2026-12-02, merged locally by another session without a pull request, then pushed). `main` Backend CI run `46830178384`: unit 47 run, integration 22 run, 0 failures, **0 skipped**.
- Follow-ups (not blocking): a PostgreSQL test that a rejected multi-line receipt rolls back its header, lines and movements; a rejected receipt still uses up a receipt number from the sequence; the 400 has no per-field `errors` map.

BUG-006 to BUG-008 are payment defects, so they are `CRITICAL` by the scale above. Online payment is not live yet (`BLK-003`: the live slice is cash on delivery), so they block enabling online payment, not the COD slice.

### BUG-006: Concurrent duplicate payment webhooks get HTTP 500
- Severity: CRITICAL (payments). `REQ-010` still held: the event and the payment were recorded once. The losing deliveries got `500`, so a provider would keep retrying and monitoring would report false errors.
- Found: 2026-12-02, Claude (QA), TASK-024 (test strategy A4), CI run `46804098700`, commit `a2cdaee`
- Related: `REQ-010`, `FR-026`, `NFR-004`, TASK-024
- Steps to reproduce: 1. Place an `ONLINE_GATEWAY` order. 2. Send the same signed webhook event 6 times at the same moment.
- Expected: all 6 get `200`: one `PROCESSED`, five `ALREADY_PROCESSED_IDEMPOTENT`; one payment row and one event row.
- Actual: one `200 PROCESSED` and five `500 INTERNAL_ERROR`. `processWebhook` was `@Transactional` and caught the unique-constraint `DataIntegrityViolationException` from `saveAndFlush` inside the transaction. The transaction was already marked rollback-only, so the commit threw `UnexpectedRollbackException`.
- Fix (branch `fix/TASK-023-postgresql-scenarios`, `fb915ad`, `0ee0899`): the signature and payload checks run outside any transaction, and the database work runs through `TransactionOperations`. On a unique-constraint failure that transaction rolls back; the delivery is acknowledged if the event or the transaction is then found committed, and any other integrity error is rethrown. The payment insert is flushed, so a duplicate transaction ID also fails inside the transaction.
- Security review (security-reviewer, 2026-12-02): APPROVE WITH NOTES. The signature is still checked before any database access, and a rolled-back duplicate publishes nothing. Note 1 and note 2 are older defects, logged as `BUG-007` and `BUG-008`. Note 3 (flush the payment insert) and note 4 (assert one PAID transition and one audit entry) are done in `0ee0899`. Note 5 (the unsupported-provider error repeats the path value) is unchanged.
- Fix verified by: `TEST-012`. The concurrent case failed in CI run `46804098700` (before the fix) and passed in run `46805025297` (`fb915ad`: 13 unit, 22 integration, 0 skipped). The unit test `test012_duplicateRejectedByTheUniqueConstraintIsAcknowledgedButOtherIntegrityErrorsAreNot` covers the acknowledge-or-rethrow decision; it uses mocks, so it cannot reproduce the rollback itself. Moves to CLOSED when merged.
- Closed: Merged to `main` in `4635fb0` (2026-12-02, merged locally by another session without a pull request, then pushed). `main` Backend CI run `46830178384`: unit 47 run, integration 22 run, 0 failures, **0 skipped**.

### BUG-007: Two different captured payments for one order can both be recorded (suspected)
- Severity: CRITICAL (payments). **SUSPECTED**: found by reading the code, not reproduced yet.
- Found: 2026-12-02, security-reviewer, review of the BUG-006 fix (note 1); the code dates from `31daf77`.
- Related: `REQ-010`, `FR-025`, `FR-026`
- Steps to reproduce: 1. Place an unpaid `ONLINE_GATEWAY` order. 2. At the same moment, send two verified `CAPTURED` webhooks for its full amount, with different event IDs and different transaction IDs.
- Expected: one payment is recorded and the order becomes paid once; the second capture is flagged.
- Actual (inferred from the code): the "already paid" check reads the order without a lock (`PaymentService`, `OrderService.markOrderPaidByVerifiedWebhook`; `OrderEntity` has no `@Version`). Both deliveries can record a payment, move the order to PAID and publish `PaymentVerifiedEvent`.
- Fix: not started. Lock the order row (or use a conditional update) before the check, and add a PostgreSQL concurrency test. What happens to the second capture (refund or manual review) is a business decision.
- Fix attempt: `2bdefa5` (2026-12-02), committed straight to `main` without a pull request or review. The webhook now locks the order row (`findByIdForUpdate`), so two webhooks for one order run one after the other. CI passed.
- Security review of `2bdefa5` (2026-12-02, security-reviewer, run by Claude while monitoring `main`): REQUEST CHANGES. Keep this bug at VERIFYING, not CLOSED:
  - The lock orders webhooks only against each other. Other order writes still have no lock and no `@Version` (`BUG-012`).
  - The database does not prevent a second CAPTURED payment for one order, although CLAUDE.md §6 asks for the rule in the database too. It needs a partial unique index on `payments(order_id) WHERE status = 'CAPTURED'`, and the code should refuse to mark an order paid twice.
  - The new tests do not prove the lock:
    - The unit test fails on the old code only because a mocked method was renamed.
    - The PostgreSQL test passes without the lock whenever one request commits before the other reads.
    - Force the interleaving with a latch.
  - The lock method silently releases its lock outside a transaction; use `Propagation.MANDATORY`. No lock timeout is set.
  - Found before this commit: all providers share one HMAC secret, and the signature covers neither the provider nor a timestamp. A signed body can be replayed to another provider's URL as a new event.

### BUG-008: A later webhook for an already recorded transaction is acknowledged and dropped
- Severity: CRITICAL (payments). CONFIRMED by reading the code (`PaymentService`, lookup by transaction ID before the event is recorded); no test yet.
- Found: 2026-12-02, security-reviewer, review of the BUG-006 fix (note 2); the code dates from `31daf77`.
- Related: `REQ-010`, `FR-026`; CLAUDE.md §8 requires handling retries and out-of-order delivery.
- Steps to reproduce: 1. Send a verified webhook, event E1, for transaction T with status `FAILED`. 2. Send event E2 for the same T with status `CAPTURED`.
- Expected: E2 is recorded; the payment becomes captured and the order paid, or E2 is flagged if that transition is not allowed.
- Actual: E2 matches the existing payment by transaction ID, gets `200 ALREADY_PROCESSED_IDEMPOTENT` and is not recorded. The order stays unpaid although the money was captured, and no webhook event row exists for E2.
- Fix: not started. Needs the allowed payment status transitions, which depend on the payment provider (not decided yet).
- Fix attempt: `2bdefa5` (2026-12-02) handles FAILED→CAPTURED for the same order. CI passed, and the review found its BUG-008 tests valid.
- Security review of `2bdefa5` (2026-12-02, security-reviewer, run by Claude while monitoring `main`): REQUEST CHANGES. Still open:
  - A CAPTURED webhook for an order already PAID under another transaction (a real double charge), or for a CANCELLED order, is stored only as an `IGNORED_STALE` event.
  - Neither case gets a payment row, an audit entry or an alert. A refund needs a payment ID, so the money cannot be returned.
  - The owner decides what happens to such money (`B25`).
  - Keep this bug at VERIFYING.

### BUG-009: Every prerendered storefront page contained the homepage
- Severity: MEDIUM. Search engines and first page loads got the homepage body under the metadata of another page, and the browser then hit a hydration mismatch and re-rendered.
- Found: 2026-12-02, Claude, TASK-026, while checking `npm run build` output (code from `31daf77`)
- Related: `FR-009`, `NFR-002`, TASK-026
- Steps to reproduce: 1. `npm run build` in `frontend/`. 2. Open `storefront/dist/branches/index.html` or `dist/bouquets/index.html`.
- Expected: each file contains its own page.
- Actual: both contained the homepage hero ("Flowers for the occasion."). `StorefrontApp` set its path to `/` whenever `window` was undefined and ignored `initialPath`, which the prerender passes.
- Fix (branch `feat/TASK-026-storefront-landing`, `46031e0`): on the server the path comes from `initialPath`.
- Fix verified by: `TEST-031`: 2 of 3 cases fail with the old line and all 3 pass with the fix; after `npm run build`, `/branches` holds the shop list and no hero. Moves to CLOSED when merged.
- Closed: Merged to `main` in `4635fb0` (2026-12-02, merged locally by another session without a pull request, then pushed). `main` Frontend CI run `46830178322` passed.

### BUG-010: Coming back to the homepage resets the chosen shop and reloads the bouquets
- Severity: LOW. A visitor who chose a shop on the homepage, went to another page and came back saw the first shop again and a loading grid. The loading placeholders also tilted on hover and flipped in like real cards.
- Found: 2026-12-02, Claude, while checking `main` after TASK-030 (3D page transitions) and TASK-026 (live homepage bouquets) were both merged.
- Related: TASK-026, TASK-030, `NFR-013`
- Steps to reproduce: 1. Open `/` and choose another shop under "Browsing shop". 2. Open the catalog. 3. Return to the homepage.
- Expected: the same shop, with its bouquets shown at once.
- Actual: the first shop and a loading grid. TASK-030 remounts the page area on every page change, so the bouquet section's own state (the chosen shop and the last answer) was lost.
- Fix (branch `fix/BUG-010-home-shop-reset`, `f7f906c`):
  - The chosen shop and the product answers live at app level (`useHomeCollection`). Coming back shows the last answer for that shop at once and refreshes it.
  - Placeholders keep still: no hover tilt and no flip-in.
  - Real cards keep TASK-030's 3D motion; the owner chose this on 2026-12-02.
- Fix verified by:
  - `TEST-032` (new case): it fails on `main` without the fix and passes with it.
  - Chrome 158 against the local backend: the shop is kept and 4 cards show at once; the placeholders have `transform: none` and no animation; real cards still tilt.
- Moves to CLOSED when merged.

### BUG-011: The order API accepts online-payment orders although checkout is cash on delivery only
- Severity: HIGH. CONFIRMED by reading the code (2026-12-02).
- Found: 2026-12-02, security-reviewer (review of `2bdefa5`), confirmed by Claude.
- Related: `DEC-026` (live checkout accepts cash on delivery only), `REQ-018`, `REQ-010`
- Steps to reproduce: as a signed-in customer, `POST` an order with `paymentMethod: "ONLINE_GATEWAY"` and no `confirmedProcessingBranchId`.
- Expected: rejected, because only cash on delivery is offered.
- Actual:
  - `OrderController.PlaceOrderRequest` allows `ONLINE_GATEWAY|COD|PAY_AT_PICKUP`.
  - `OrderService` enforces cash on delivery only when `confirmedProcessingBranchId` is sent, so an `ONLINE_GATEWAY` order is accepted and left in `PENDING_PAYMENT`.
  - No payment provider is connected, so such an order is never paid.
  - It is also the entry point for the race in `BUG-012`.
- Fix: not started. Reject every payment method except `COD` at the API until online payment is approved, and add a test.

### BUG-012: A customer cancel and a payment webhook can overwrite each other's order update
- Severity: HIGH. CONFIRMED by reading the code; not reproduced yet.
- Found: 2026-12-02, security-reviewer, review of `2bdefa5`.
- Related: `REQ-010`, `REQ-005`, `FR-026`
- Steps to reproduce:
  1. Place an unpaid `ONLINE_GATEWAY` order (`BUG-011`).
  2. The customer cancels it. The cancel reads the order without a lock.
  3. Meanwhile a verified CAPTURED webhook locks the order, marks it PAID and CONFIRMED, and commits.
  4. The cancel then writes its copy of the order.
- Expected: one of the two wins cleanly; the other is refused or flagged.
- Actual (inferred from the code): `OrderEntity` has no `@Version`, and only the webhook path locks the order (`OrderService`). The cancel overwrites every column, so the order ends CANCELLED and UNPAID with its stock released, while the payment row says CAPTURED. The customer is charged and no refund is raised.
- Fix: not started. Lock the order in every path that writes it, or add optimistic locking, and add a PostgreSQL race test.

### BUG-013: A webhook is not checked against the recorded payment's order, amount and currency
- Severity: MEDIUM. CONFIRMED by reading the code.
- Found: 2026-12-02, security-reviewer, review of `2bdefa5`.
- Related: `REQ-009`, `REQ-010`, `FR-026`
- Steps to reproduce:
  - Case (a): transaction T is recorded FAILED for order X, then a signed CAPTURED webhook for T names order Y.
  - Case (b): a signed webhook carries the right amount in another currency (`USD` for a VND order).
- Expected: both are rejected and audited.
- Actual:
  - Case (a): order Y is locked and marked PAID using X's payment row, and X's payment row turns CAPTURED.
  - Case (b): the currency is never compared, so the order is paid.
- Fix: not started. Require the webhook to match the recorded payment's order, amount and currency, and the order's currency.

## Template

```markdown
### BUG-xxx: <short title>
- Severity: HIGH
- Found: <date>, <agent or person>, <environment / commit>
- Related: REQ-xxx, TASK-xxx
- Steps to reproduce: 1. … 2. …
- Expected: …
- Actual: …
- Fix verified by: TEST-xxx (<command and result>)
```
