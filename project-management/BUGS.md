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
| BUG-011 | The order API accepts online-payment orders although checkout is cash on delivery only | HIGH | security-reviewer, review of `2bdefa5` (2026-12-02) | `DEC-026`, `REQ-018`, `REQ-010` | VERIFYING |
| BUG-012 | A customer cancel and a payment webhook can overwrite each other's order update | HIGH | security-reviewer, review of `2bdefa5` (2026-12-02) | `REQ-010`, `REQ-005`, `FR-026` | VERIFYING |
| BUG-013 | A webhook is not checked against the recorded payment's order, amount and currency | MEDIUM | security-reviewer, review of `2bdefa5` (2026-12-02) | `REQ-009`, `REQ-010`, `FR-026` | VERIFYING |
| BUG-014 | An order total written in exponent form ties up the server for seconds, or fails with 500 | MEDIUM | Claude, input-data test run (2026-12-02) | `FR-021`, `NFR-001`, `NFR-003`, `NFR-008` | VERIFYING |
| BUG-015 | Two lines of the same bouquet with very large quantities add up to a negative quantity and a negative quote | MEDIUM | Claude, input-data test run (2026-12-02) | `REQ-007`, `FR-015`, `FR-021`, `NFR-009` | VERIFYING |
| BUG-016 | Registering with an email longer than 255 characters fails with 500 instead of 400 | LOW | Claude, input-data test run (2026-12-02) | `FR-002`, `NFR-008` | VERIFYING |
| BUG-017 | A valid order with an Idempotency-Key longer than 128 characters fails with 500 | LOW | Claude, input-data test run (2026-12-02) | `FR-021`, `NFR-004`, `NFR-008` | VERIFYING |
| BUG-018 | Names are length-checked before trimming and may consist of invisible characters | LOW | Claude, input-data test run (2026-12-02) | `FR-002`, `FR-021`, `NFR-013` | VERIFYING |
| BUG-019 | A fractional quantity such as 1.5 is silently accepted as 1 | LOW | Claude, input-data test run (2026-12-02) | `FR-014`, `FR-021` | VERIFYING |
| BUG-020 | Password characters after the first 72 bytes are ignored at login | LOW | Claude, input-data test run (2026-12-02) | `FR-003`, `NFR-007` | VERIFYING |
| BUG-021 | The revenue report counts an order on a period boundary in both adjacent periods | LOW | Claude, input-data test run (2026-12-02) | `FR-034`, `REQ-005` | VERIFYING |
| BUG-022 | The payment webhook secret falls back to a value published in the repository | MEDIUM | security-reviewer, review of the BUG-014/015 fix (2026-12-02) | `REQ-009`, `REQ-010` | OPEN |
| BUG-023 | A webhook amount in exponent form is parsed in full, and three decimals are accepted | LOW | security-reviewer, review of the BUG-014/015 fix (2026-12-02) | `REQ-009`, `FR-026`, `NFR-008` | VERIFYING |
| BUG-024 | A product price or refund amount with more than 17 digits fails with 500 | LOW | security-reviewer, review of the BUG-014/015 fix (2026-12-02) | `REQ-004`, `NFR-008` | VERIFYING |
| BUG-025 | A branch delivery radius of 10,000 km or more fails with 500 | LOW | security-reviewer, review of the BUG-014/015 fix (2026-12-02) | `REQ-014`, `NFR-008` | VERIFYING |
| BUG-026 | A stock transfer that names the same product twice fails with 500 | LOW | security-reviewer, review of the BUG-014/015 fix (2026-12-02) | `REQ-015`, `REQ-008`, `NFR-008` | VERIFYING |
| BUG-027 | Validation errors and a missing Idempotency-Key come back without an error code or field errors | MEDIUM | security-reviewer, review of the BUG-016 to BUG-021 fix; confirmed by Claude (2026-12-02) | `FR-002`, `FR-021`, `NFR-004`, `NFR-008` | VERIFYING |
| BUG-028 | The backend uses Spring Security 6.4.3, which is affected by CVE-2025-22228 (bcrypt and long passwords) | MEDIUM | security-reviewer, review of the BUG-016 to BUG-021 fix (2026-12-02) | `FR-003`, `NFR-007` | VERIFYING |
| BUG-029 | A slug, SKU or branch code with spaces around it passes the duplicate check and fails with 500 | LOW | security-reviewer, review of the BUG-016 to BUG-021 fix (2026-12-02) | `FR-004`, `FR-007`, `NFR-008` | VERIFYING |
| BUG-030 | The failed-login audit entry is built by joining strings, and login time shows whether an account exists | LOW | security-reviewer, review of the BUG-016 to BUG-021 fix (2026-12-02) | `FR-003`, `REQ-008` | OPEN |
| BUG-031 | Names and reasons may contain text-direction control characters that reverse text on staff screens | LOW | security-reviewer, review of the BUG-016 to BUG-021 fix (2026-12-02) | `FR-002`, `FR-021`, `REQ-008` | VERIFYING |
| BUG-032 | Spring Boot 3.4 no longer gets free security updates | MEDIUM | security-reviewer, review of the BUG-028 fix (2026-12-04) | `BUG-028`, `DEC-031`, `NFR-007` | OPEN |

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

### BUG-008: A later webhook for an already recorded transaction is acknowledged and dropped
- Severity: CRITICAL (payments). CONFIRMED by reading the code (`PaymentService`, lookup by transaction ID before the event is recorded); no test yet.
- Found: 2026-12-02, security-reviewer, review of the BUG-006 fix (note 2); the code dates from `31daf77`.
- Related: `REQ-010`, `FR-026`; CLAUDE.md §8 requires handling retries and out-of-order delivery.
- Steps to reproduce: 1. Send a verified webhook, event E1, for transaction T with status `FAILED`. 2. Send event E2 for the same T with status `CAPTURED`.
- Expected: E2 is recorded; the payment becomes captured and the order paid, or E2 is flagged if that transition is not allowed.
- Actual: E2 matches the existing payment by transaction ID, gets `200 ALREADY_PROCESSED_IDEMPOTENT` and is not recorded. The order stays unpaid although the money was captured, and no webhook event row exists for E2.
- Fix: not started. Needs the allowed payment status transitions, which depend on the payment provider (not decided yet).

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
