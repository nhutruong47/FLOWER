# Bugs

- **Last updated:** 2026-12-09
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
| BUG-022 | The payment webhook secret falls back to a value published in the repository | MEDIUM | security-reviewer, review of the BUG-014/015 fix (2026-12-02) | `REQ-009`, `REQ-010` | VERIFYING |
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
| BUG-033 | An order whose line total or total passes 99,999,999,999,999,999.99 fails with 500 | LOW | security-reviewer, review of `20b30c6` (2026-12-04) | `REQ-006`, `NFR-008` | OPEN |
| BUG-034 | A signed webhook refused for a mismatch leaves no record, so the provider retries it and nobody sees it | LOW | security-reviewer, review of `20b30c6` (2026-12-04) | `REQ-009`, `REQ-010`, `FR-026` | OPEN |
| BUG-035 | Two reassigns in opposite directions for the same product can deadlock | LOW | security-reviewer, review of `20b30c6` (2026-12-04) | `REQ-007`, `NFR-008` | OPEN |
| BUG-036 | A new capture for a refunded order marks it paid again over its refund | LOW | security-reviewer, review of `95e986b` (2026-12-04) | `REQ-010`, `FR-026`, `FR-027` | VERIFYING |
| BUG-037 | Booking a courier holds the delivery row lock during the Ahamove call, and a timeout can book twice | MEDIUM | security-reviewer, review of TASK-044/045 (2026-12-09) | `REQ-011`, `REQ-020`, TASK-044 | OPEN |
| BUG-038 | An unpaid online order holds its stock with no expiry and no quantity cap | MEDIUM | security-reviewer, review of TASK-044/045 (2026-12-09) | `REQ-007`, `REQ-020`, `B13`, TASK-044 | OPEN |
| BUG-039 | A checkout session is marked paid outside the payment transaction | LOW | security-reviewer, review of TASK-044/045 (2026-12-09) | `REQ-010`, `REQ-020`, TASK-045 | OPEN |
| BUG-040 | Turnstile answers are not checked for hostname or action | LOW | security-reviewer, review of TASK-044/045 (2026-12-09) | `DEC-033`, TASK-044 | OPEN |
| BUG-041 | The payment status reference can leak in Referer headers and the lookup has no rate limit | LOW | security-reviewer, review of TASK-044/045 (2026-12-09) | `REQ-020`, `NFR-007`, TASK-045 | OPEN |
| BUG-042 | Order emails and Zalo messages go to contact details nobody verified | LOW | security-reviewer, review of TASK-044/045 (2026-12-09) | `REQ-020`, `DEC-033`, TASK-044 | OPEN |
| BUG-043 | Staff have no screen for NEEDS_REFUND payments or their notifications | MEDIUM | security-reviewer, review of TASK-044/045 (2026-12-09) | `REQ-020`, `FR-027`, `B25`, TASK-045 | OPEN |
| BUG-044 | Every branch sees the "payment verified" notification of every other branch | LOW | security-reviewer, re-review of TASK-044/045 (2026-12-09) | `REQ-011`, `REQ-020` | VERIFYING |
| BUG-045 | Zalo ZNS messages stop once the fixed OA access token expires | MEDIUM | Claude, env setup review of TASK-044 (2026-12-09) | `REQ-020`, `DEC-033`, TASK-044 | OPEN |
| BUG-046 | `markOrderPaidByVerifiedWebhook` does not check the order's state itself | LOW | security-reviewer, review of the BUG-011/012/022 merge (2026-12-09) | `REQ-010`, `REQ-020` | OPEN |
| BUG-047 | A 403 on another branch's order or payment names the order and its branch | LOW | security-reviewer, review of the BUG-011/012/022 merge (2026-12-09) | `REQ-011`, `REQ-012` | OPEN |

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
  - Later on 2026-12-02, `b7cbe38` on `main` (another session) removed the 3D hover tilt from the cards. The branch still merges into `main` without conflicts (checked with `git merge-tree`).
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
- Fix: branch `fix/BUG-011-cod-only-checkout` (`359ab6b`, `d474dc4`), not merged. Both storefront order endpoints (`POST /storefront/orders` and `POST /storefront/orders/cod`) go through `OrderService.placeStorefrontCheckoutOrder`. It refuses anything but a home delivery paid by cash on delivery with `400 COD_DELIVERY_REQUIRED`, before any customer, branch, catalog or stock call and before the idempotency record is written.
- Fix verified by: `TEST-040` (unit and PostgreSQL integration). `./mvnw.cmd -o test -B` 56 run, 0 failures (`d474dc4`); Backend CI runs `46857621388` (`359ab6b`) and `47288892797` (`d474dc4`) passed.
- Security review (2026-12-04): APPROVE WITH FOLLOW-UPS. The reviewer found no way around the check.
  - Done in `d474dc4`: the integration case for online payment no longer sends a confirmed branch. An older check refused that with the same code, so the case passed even without the fix. The test also checks that no idempotency record is written.
  - Open (INFO): `placeOrder` is still public and accepts every method; only tests call it, and an architecture rule could keep web code on the checkout method. `POST /storefront/orders` takes cash on delivery without a confirmed processing branch, unlike `/orders/cod`, and its documented values still list pickup and online payment; under `DEC-026` it could be retired. Online-paid or pickup orders placed before the fix stay `PENDING_PAYMENT` with their stock reserved, so any database that ran `main` should be checked for them before release.

### BUG-012: A customer cancel and a payment webhook can overwrite each other's order update
- 2026-12-09 (re-review of TASK-044/045): the same applies to staff. `transitionOrderStatusByStaff` reads the order without a lock and `OrderEntity` has no `@Version`, so a staff cancel that commits after a VNPay/PayOS notification writes back `UNPAID` over `PAID`: a captured payment on a cancelled, unpaid order with no `NEEDS_REFUND`. The fix branch locks every order-changing path; it must be merged before online payment goes live (`BLK-004`).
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
- Fix attempt: `20b30c6` (2026-12-04), committed straight to `main` by another session, without a test, a pull request or a security review (`CLAUDE.md` sections 8 to 10). That commit also cut this register down to its first 9 bugs; the sections were restored from `5110031`. `OrderService.cancelCustomerOrder` now reads the order with `findByIdForUpdate` (a row lock), as the webhook already did since `2bdefa5`. Whether every other path that writes an order takes the same lock is not checked yet, and there is no PostgreSQL race test.
- Security review of `20b30c6` (2026-12-04, security-reviewer, run by Claude while monitoring `main`): REQUEST CHANGES for the commit. BUG-012 is **not fixed** (HIGH, CONFIRMED by reading the code):
  - Only the customer cancel and the webhook take the row lock. The staff status change (`OrderService` line 471), the reassign (line 552) and the refund (line 698) still read the order with `findById`, and `OrderEntity` has no `@Version`.
  - A staff CANCELLED or PREPARING can overwrite a webhook's PAID with UNPAID; a reassign can bring a cancelled order back and release its stock twice; PREPARING racing a cancel can both use and release the reserved stock (`REQ-007`, `REQ-008`).
  - Fix: `findByIdForUpdate` in all three before the status is read; always lock the order, then the payment, then inventory rows; `@Version` through a new migration as a backstop. Marking the order paid (line 655) relies on the caller's lock and should take it too (INFO).
  - Tests needed (PostgreSQL, two threads started together): cancel against a CAPTURED webhook; staff CANCELLED or PREPARING against a webhook; PREPARING against a customer cancel; reassign against cancel; refund against a staff status change; a second transaction blocks while the first holds the lock.
  - Status FIXING.
- Fix: branch `fix/BUG-012-013-026-review-follow-ups` (`95e986b`, review follow-ups `eec9ea7`), from `main` at `e26cec5`, not merged. The staff status change, the reassign, marking an order paid and recording a refund read the order with `findByIdForUpdate`; `createRefund` reads only the payment's order ID, locks the order, then reads the payment with its own lock. Lock order everywhere: the order, then the payment, then stock rows.
- Fix verified by: `TEST-046`. Unit: each of the four paths reads the order only with the lock, and the refund locks the order before it reads the payment or the refunds; 13 of the 18 new unit tests fail without the change. PostgreSQL (CI): a staff cancel waits for the order lock and keeps a payment committed meanwhile (the cancel's history row starts from CONFIRMED); two refunds of 300,000 held at the lock on a 500,000 payment make exactly one refund. Backend CI `47308190391` and Frontend CI `47308190346` passed on `95e986b`; Backend CI `47311446729` and Frontend CI `47311446725` passed on `eec9ea7` (74 unit and 27 PostgreSQL integration tests, 0 skipped). Status VERIFYING.
- Security review of `95e986b` (2026-12-04): APPROVE WITH FOLLOW-UPS, no CRITICAL or HIGH finding. Every path that writes an order now takes its row lock before reading the state it decides on; no path locks stock or payment rows before the order. Done in `eec9ea7`: the refund reads the payment only after the order lock, and with its own lock; the two-refunds test is deterministic; `BUG-036`. Left open (INFO): marking an order paid relies on the caller's check for CANCELLED or PAID; the staff status change and the refund answer `403` with the order's branch for a caller outside it, where `CLAUDE.md` section 7 prefers `404`; the `@Version` backstop and further race tests (PREPARING against cancel, reassign against cancel) are not written; a refused webhook is not logged (`BUG-034`); opposite reassigns can still deadlock (`BUG-035`).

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
- Fix attempt: `20b30c6` (2026-12-04), committed straight to `main` by another session, without a test, a pull request or a security review (`CLAUDE.md` sections 8 to 10). That commit also cut this register down to its first 9 bugs; the sections were restored from `5110031`. A webhook for a transaction that is already recorded is refused with `400 WEBHOOK_TRANSACTION_MISMATCH` when its order, amount or currency differs from the recorded payment. No test yet.
- Security review of `20b30c6` (2026-12-04, security-reviewer, run by Claude while monitoring `main`): REQUEST CHANGES for the commit. Case (a) is fixed (`PaymentService` lines 178 to 187). **Case (b) is not** (MEDIUM, CONFIRMED): for a new transaction the webhook's currency is never compared with the order's, and a missing currency defaults to the order's, so a signed `USD 350000` webhook still pays a `VND 350000` order (lines 171 to 173). Fix: require `currencyCode` and refuse it when it differs from the order's currency, with a test. The review also found that a CAPTURED webhook after a cancel is stored only as `IGNORED_STALE`, with no payment row to refund; that is the open note under `BUG-008` (owner decision `B25`).
- Fix: branch `fix/BUG-012-013-026-review-follow-ups` (`95e986b`, review follow-ups `eec9ea7`), from `main` at `e26cec5`, not merged. A webhook without `currencyCode` gets `400 INVALID_WEBHOOK_PAYLOAD` before the order is read; a currency other than the order's gets `400 WEBHOOK_CURRENCY_MISMATCH` inside the transaction, so nothing is recorded or paid. Case and spaces around the code are ignored.
- Fix verified by: `TEST-047` (USD, EUR, VN and VNDX on a VND order refused and nothing paid; missing, null and blank refused before the order is read; VND, vnd and " VND " pay the order). Backend CI `47308190391` and Frontend CI `47308190346` passed on `95e986b`; Backend CI `47311446729` and Frontend CI `47311446725` passed on `eec9ea7` (74 unit and 27 PostgreSQL integration tests, 0 skipped). Status VERIFYING. Security review: see `BUG-012`.

### BUG-014: An order total written in exponent form ties up the server for seconds, or fails with 500
- Severity: MEDIUM. CONFIRMED by running it.
- Found: Claude, input-data test run (2026-12-02). Local QA backend on port 18080 running the backend code of `main` at `07ed0f4`, against the local `flowerchain_dev` database with the sample data.
- Related: `FR-021`, `NFR-001`, `NFR-003`, `NFR-008`
- Steps to reproduce: as any signed-in customer (self-registration is open), get a delivery quote, then `POST /api/v1/storefront/orders/cod` with every field valid except `confirmedTotalAmount`.
- Expected: `400` within milliseconds for anything that is not a plain amount.
- Actual:

  | `confirmedTotalAmount` | Response | Time |
  |---|---|---|
  | `"1.00"` (plain, wrong total) | `409 ORDER_PRICE_MISMATCH` | 13 ms |
  | `"1e2000000"` | `409 ORDER_PRICE_MISMATCH` | 2,921 ms |
  | `"1e4000000"` | `409 ORDER_PRICE_MISMATCH` | 7,925 ms |
  | `"1e999999999"` | `500 INTERNAL_ERROR` | 17 ms |

  - `OrderService` runs `new BigDecimal(value).setScale(2, …)`, which builds the full number: a 4-million-digit total for `1e4000000`.
  - Doubling the digits nearly triples the time, so a larger exponent holds a CPU for minutes. A few parallel requests can make the shop unavailable.
  - `1e999999999` throws `ArithmeticException`, which the code does not catch (it catches only `NumberFormatException`), so the response is `500`.
- Fix (branch `fix/BUG-014-015-order-input-guards`, `79e3c84` and review follow-ups `01d32ad`):
  - `confirmedTotalAmount` must be a plain amount: 1 to 17 digits, optionally a point and 1 or 2 decimals. Anything else gets `400 INVALID_CONFIRMED_TOTAL` before the `BigDecimal` is built.
  - The check runs before any branch, stock or catalog call, so a bad total costs no database work.
  - A plain total that differs from the computed one still gets `409 ORDER_PRICE_MISMATCH`.
  - The API contract states the format (`docs/api/openapi.yaml`, `errors-auth-and-examples.md`).
- Fix verified by:
  - `TEST-033`, unit (`OrderInputGuardsTest`): 16 rejected formats (exponents, signs, 3 decimals, 18 digits, full-width digits, hex, `NaN`, `Infinity`, spaces, comma decimals) each get `400` within 1 s with no branch, stock or catalog call.
  - `TEST-033`, PostgreSQL (`FlowerChainPostgreSqlIT`): stock, stock movements and the order count are unchanged after the rejected requests. Backend CI run `46846884267` passed on `01d32ad`; Frontend CI run `46846884114` passed.
  - Live, the fixed backend against the dev database (port 18081): `1e4000000` now gets `400` in 38 ms (was `409` after 8.3 s); `1e999999999` gets `400` (was `500`); a valid order still gets `201` (cancelled afterwards; stock 18 → 17 → 18).
  - security-reviewer: APPROVE. Its follow-ups (check order, contract text, extra cases) are in `01d32ad`. Its other findings are `BUG-022` to `BUG-026`.
- Known limit: an order whose computed total itself has more than 17 digits gets `400 INVALID_CONFIRMED_TOTAL` instead of a clearer message. No real bouquet order comes close.
- Moves to CLOSED when merged.

### BUG-015: Two lines of the same bouquet with very large quantities add up to a negative quantity and a negative quote
- Severity: MEDIUM. Quote CONFIRMED by running it; the order path INFERRED from the code (not run, to keep the dev stock safe).
- Found: Claude, input-data test run (2026-12-02). Local QA backend on port 18080 running the backend code of `main` at `07ed0f4`, against the local `flowerchain_dev` database with the sample data.
- Related: `REQ-007`, `FR-015`, `FR-021`, `NFR-009`
- Steps to reproduce: as a signed-in customer, `POST /api/v1/storefront/orders/quote` (pickup at Quận 1) with `items: [{productId: P, quantity: 2147483647}, {productId: P, quantity: 2}]`.
- Expected: `400`, or `409` for insufficient stock (one line of `2147483647` alone gets `409 INVENTORY_INSUFFICIENT_STOCK`).
- Actual: `200` with `totalAmount` `-966367641150000.00`.
  - `OrderService.aggregateItems` adds the lines with `Integer::sum`, which wraps round to `-2147483647`.
  - `InventoryService.hasSufficientStock` skips quantities that are not positive, so the stock check passes.
  - Placing the same order is stopped only by the database checks (`order_lines.quantity > 0`, `orders.total_amount >= 0`). The customer would get `500` and the transaction is rolled back; the database rules are doing the work the service should do.
- Fix (branch `fix/BUG-014-015-order-input-guards`, `79e3c84` and `01d32ad`):
  - `OrderService.aggregateItems` adds the lines with `Math.addExact`. An overflow gets `400 INVALID_ORDER_ITEM` for both the quote and the order.
  - `InventoryService.hasSufficientStock` refuses a quantity of zero or less with `400 INVALID_QUANTITY` instead of skipping it.
  - No business maximum on quantities was added: the owner said there is none (`B23`), so only the overflow is refused.
- Fix verified by:
  - `TEST-034`, unit: `OrderInputGuardsTest` (`2147483647` + `2` gets `400` for quote and order; `2147483646` + `1` still reaches the stock check; two ordinary lines merge to 2) and `StockCheckQuantityTest` (`0`, `-1` and `Integer.MIN_VALUE` are refused).
  - `TEST-034`, PostgreSQL (`FlowerChainPostgreSqlIT`): stock, movements and the order count are unchanged. Backend CI run `46846884267` passed.
  - Live (port 18081): the overflowing quote gets `400` (was `200` with a negative total).
  - security-reviewer: APPROVE.
- Moves to CLOSED when merged.

### BUG-016: Registering with an email longer than 255 characters fails with 500 instead of 400
- Severity: LOW. CONFIRMED by running it.
- Found: Claude, input-data test run (2026-12-02). Local QA backend on port 18080 running the backend code of `main` at `07ed0f4`, against the local `flowerchain_dev` database with the sample data.
- Related: `FR-002`, `NFR-008`
- Steps to reproduce: `POST /api/v1/storefront/auth/register` with a well-formed 261-character email (a 64-character local part and a domain of three 63-character labels plus `.test`).
- Expected: `400` with a field error.
- Actual: `500 INTERNAL_ERROR`. `@Email` accepts it, there is no `@Size`, and the `customers.email` column is `varchar(255)`. The staff account form has the same pattern (INFERRED, not run).
- Fix (branch `fix/BUG-016-021-input-validation`, `ff5ffb3`): every email field (customer registration and login, staff login and staff creation) has `@Size(max = 255)`, so a longer email gets `400` with a field error. The API contract shows `maxLength: 255`.
- Fix verified by: `TEST-035` (`InputValidationRulesTest`: 255 characters accepted, 256 refused). Backend CI run `46847115223` and Frontend CI run `46847115098` passed on `ff5ffb3`.
- Review follow-up (`a487cbd`, after the security review of this branch: APPROVE WITH FOLLOW-UPS):
  - Emails are normalised in one place (`EmailAddresses`) with `Locale.ROOT`, so the result does not depend on the server's language.
  - A new account's email is checked again after lower-casing, because `İ` becomes two characters: `400 EMAIL_TOO_LONG` instead of `500` (`EmailNormalizationTest`).
  - The field error itself reaches the client only since `BUG-027` was fixed in the same commit.
- Moves to CLOSED when merged.

### BUG-017: A valid order with an Idempotency-Key longer than 128 characters fails with 500
- Severity: LOW. CONFIRMED by running it.
- Found: Claude, input-data test run (2026-12-02). Local QA backend on port 18080 running the backend code of `main` at `07ed0f4`, against the local `flowerchain_dev` database with the sample data.
- Related: `FR-021`, `NFR-004`, `NFR-008`
- Steps to reproduce: place a valid COD order (correct quoted total) with a 129-character `Idempotency-Key`.
- Expected: `400` for the key, before any work is done.
- Actual: `500 INTERNAL_ERROR`. The order runs first and the key is saved at the end into `idempotency_records.idempotency_key varchar(128)`, so the whole transaction rolls back. No order was saved and the stock was unchanged (18 before, 18 after). The storefront sends 36-character UUIDs, so real customers are not affected today.
- Fix (branch `fix/BUG-016-021-input-validation`, `ff5ffb3`): `IdempotencyService` refuses a key of more than 128 characters (after trimming) with `400 IDEMPOTENCY_KEY_TOO_LONG`, before it looks up earlier requests and before the order runs. The error table in `docs/api/errors-auth-and-examples.md` lists the code.
- Fix verified by: `TEST-035` (`IdempotencyKeyLengthTest`: 128 accepted, 129 refused without running the operation). Backend CI run `46847115223` and Frontend CI run `46847115098` passed on `ff5ffb3`.
- Moves to CLOSED when merged.

### BUG-018: Names are length-checked before trimming and may consist of invisible characters
- Severity: LOW. CONFIRMED by running it.
- Found: Claude, input-data test run (2026-12-02). Local QA backend on port 18080 running the backend code of `main` at `07ed0f4`, against the local `flowerchain_dev` database with the sample data.
- Related: `FR-002`, `FR-021`, `NFR-013`
- Steps to reproduce: register with `fullName` `" H "`, and again with two zero-width spaces (`U+200B U+200B`).
- Expected: both rejected with `400` (minimum 2 visible characters).
- Actual: both `201`.
  - `@Size(min = 2)` counts the spaces, then `CustomerService` trims, so the stored name is `"H"` (1 character).
  - `@NotBlank` does not treat zero-width characters as blank, so an invisible name is stored.
  - `recipientName` on orders uses the same pattern (INFERRED, not run).
- Fix (branch `fix/BUG-016-021-input-validation`, `ff5ffb3`):
  - A new rule `@MinVisibleChars(n)` counts only visible characters: spaces, no-break spaces, tabs, zero-width and other invisible format characters do not count.
  - It replaces the minimum of `@Size` on names and other short texts (customer and staff names, recipient name, branch, product and supplier names, codes, slugs, SKUs, reasons). The maximum stays in `@Size`.
  - Vietnamese names in either Unicode form (NFC or NFD) and emoji count as the customer sees them.
  - The storefront and admin show the message in Vietnamese ("Cần ít nhất 2 ký tự, không tính khoảng trắng.").
- Fix verified by: `TEST-036` (`InputValidationRulesTest`: `" H "`, zero-width, no-break space, tab and byte-order-mark names refused; `"Lê"`, its NFD form and `"🌸🌸"` accepted) and the shared frontend test for the message. Backend CI run `46847115223` and Frontend CI run `46847115098` passed on `ff5ffb3`.
- Review follow-up (`a487cbd`, after the security review of this branch: APPROVE WITH FOLLOW-UPS):
  - Combining marks on their own, Hangul fillers, the blank Braille cell, and private-use, unassigned and lone surrogate code points no longer count as visible. With the previous rule, 10 of the new cases fail.
  - The phone fields (`phone` at registration, `recipientPhone` on orders) need 8 visible characters, so seven spaces and a `1`, or eight zero-width spaces, are refused. The optional staff phone is limited to 32 characters (above 32 it was `500`).
  - The Vietnamese message reaches the client only since `BUG-027` was fixed in the same commit.
  - Text-direction control characters are not counted but are still stored: `BUG-031`.
- Moves to CLOSED when merged.

### BUG-019: A fractional quantity such as 1.5 is silently accepted as 1
- Severity: LOW. CONFIRMED by running it.
- Found: Claude, input-data test run (2026-12-02). Local QA backend on port 18080 running the backend code of `main` at `07ed0f4`, against the local `flowerchain_dev` database with the sample data.
- Related: `FR-014`, `FR-021`
- Steps to reproduce: `POST /api/v1/storefront/orders/quote` with `quantity: 1.5`.
- Expected: `400`; quantities are whole bouquets.
- Actual: `200` with a line quantity of `1`. Jackson's default `ACCEPT_FLOAT_AS_INT` drops the fraction. A string `"2"` is also accepted as `2`, which is harmless.
- Fix (branch `fix/BUG-016-021-input-validation`, `ff5ffb3`): `spring.jackson.deserialization.accept-float-as-int: false`, so `1.5` (and `2.0`) in a whole-number field gets `400`. A string `"2"` is still read as `2`.
- Fix verified by: `TEST-036` (`JsonQuantityCoercionTest`, with the application's own JSON settings). Backend CI run `46847115223` and Frontend CI run `46847115098` passed on `ff5ffb3`.
- Moves to CLOSED when merged.

### BUG-020: Password characters after the first 72 bytes are ignored at login
- Severity: LOW. CONFIRMED by running it.
- Found: Claude, input-data test run (2026-12-02). Local QA backend on port 18080 running the backend code of `main` at `07ed0f4`, against the local `flowerchain_dev` database with the sample data.
- Related: `FR-003`, `NFR-007`
- Steps to reproduce: register with a password of 72 `a` characters followed by `Correct#1`, then log in with 72 `a` characters followed by `WRONG!!!!`.
- Expected: `401`.
- Actual: `200`. bcrypt uses only the first 72 bytes. Validation allows up to 128 characters, and Vietnamese letters take 2 to 3 bytes each, so about 25 to 36 Vietnamese letters already reach the limit. In `jshell`, Spring Security 6.4.3 encoded 73- and 128-byte passwords without an error. A later Spring Security version that rejects them would turn registration into `500`.
- Fix (branch `fix/BUG-016-021-input-validation`, `ff5ffb3`):
  - A new rule `@MaxUtf8Bytes(72)` on the password at customer registration and at staff account creation. A longer password gets `400` with a Vietnamese message that also says about 24 accented letters.
  - Login is unchanged (still up to 128 characters), so every existing account can still log in. An account created before the fix with a longer password still logs in on its first 72 bytes only.
- Fix verified by: `TEST-036` (`InputValidationRulesTest`: 72 ASCII bytes accepted, 73 refused; 24 and 25 `ồ`; 18 and 19 `🌸`; a 128-character login password still valid). Backend CI run `46847115223` and Frontend CI run `46847115098` passed on `ff5ffb3`.
- Review follow-up (`a487cbd`, after the security review of this branch: APPROVE WITH FOLLOW-UPS): the field message reaches the client only since `BUG-027` was fixed. The library itself is still affected by CVE-2025-22228 (`BUG-028`). The QA account registered in `flowerchain_dev` to reproduce this bug still has a password over 72 bytes; deleting it needs the owner's approval. The owner approved (answer "3a", 2026-12-02): `qa-mx5vg947-pw-33@example.test` was deleted from `flowerchain_dev`, and 17 QA customers remain.
- Moves to CLOSED when merged.

### BUG-021: The revenue report counts an order on a period boundary in both adjacent periods
- Severity: LOW. CONFIRMED by running it.
- Found: Claude, input-data test run (2026-12-02). Local QA backend on port 18080 running the backend code of `main` at `07ed0f4`, against the local `flowerchain_dev` database with the sample data.
- Related: `FR-034`, `REQ-005`
- Steps to reproduce: take an order created at time T, then request the revenue report as the owner for `[T-1h, T]`, `[T, T+1h]` and `[T-1h, T+1h]`.
- Expected: the two halves add up to the whole.
- Actual: `totalChainOrders` is 1, 1 and 1: the order is counted in both halves. `OrderService.findOrdersForRevenueReport` includes both `from` and `to`. Daily reports built as `[day 00:00, next day 00:00]` would count a midnight order twice.
- Fix (branch `fix/BUG-016-021-input-validation`, `d354d37`): the period includes `from` and excludes `to`. The API contract says so on both parameters. No screen calls the report yet (the admin revenue screen still shows sample data), so no caller depends on the old behaviour.
- Fix verified by: `TEST-037` (`RevenuePeriodBoundaryTest`: `[T-1h, T)` holds 1 order and `[T, T+1h)` holds 2, together the 3 of `[T-1h, T+1h)`; an empty period `[T, T)` holds none). Both cases fail with the old filter. Backend CI run `46847652929` and Frontend CI run `46847652921` passed on `d354d37`.
- Moves to CLOSED when merged.
- Also seen: the report loads every order in the database and filters it in memory, with one order-line query per order. This is not wrong today but will slow down as orders grow (`NFR-001`).

### BUG-022: The payment webhook secret falls back to a value published in the repository
- Severity: MEDIUM. CONFIRMED by reading the configuration; not run.
- Found: 2026-12-02, security-reviewer, review of the BUG-014/015 fix; re-checked by Claude on `main` at `52991f8`.
- Related: `REQ-009`, `REQ-010`
- Steps to reproduce: start the backend without `FLOWERCHAIN_PAYMENT_WEBHOOK_SECRET` set, then send a payment webhook signed with HMAC-SHA256 using `dev-only-placeholder-webhook-secret-change-in-env`.
- Expected: the application refuses to start without a real secret, at least outside local development.
- Actual (inferred from the code):
  - `application.yml` line 41 sets `webhook-secret: ${FLOWERCHAIN_PAYMENT_WEBHOOK_SECRET:dev-only-placeholder-webhook-secret-change-in-env}`; `infra/docker-compose.yml` line 31 has the same fallback.
  - `PaymentService` signs and checks webhooks with that value, so the webhook is accepted as genuine.
  - Anyone who has read the repository could then mark orders as paid on a server that was started without the variable.
- Fix: branch `fix/BUG-022-webhook-secret` (`e4635d6`, review follow-ups `2297bf1`), from `main` at `5110031`, not merged:
  - `application.yml` has no default (`${FLOWERCHAIN_PAYMENT_WEBHOOK_SECRET:}`), and `infra/docker-compose.yml` requires the variable (`${...:?...}`).
  - The new `WebhookSecretPolicy`, called from the `PaymentService` constructor, refuses a missing or blank secret, one shorter than 32 bytes, and the two values published in the repository (the old placeholder and the `.env.example` placeholder). The backend then does not start, and the message never holds the secret.
  - `run-local.bat` makes a random secret for each local run when the user environment has none: 32 bytes from `RandomNumberGenerator` as 64 hex characters, never shown.
  - The tests make their secrets at run time (`TestSecrets`; `@DynamicPropertySource` in the integration test), so no secret the policy accepts is written in the repository.
  - A secret with whitespace at either end is refused (it would count toward the 32 bytes and become part of the key).
  - After the merge, a local backend started by hand (not through `run-local.bat`) needs the variable set to a random value of at least 32 bytes.
- Fix verified by: `TEST-044`. `./mvnw.cmd -o -q test -B` (2026-12-04, `2297bf1`): 60 run, 0 failures (11 in `TEST-044`). Started without the variable, the backend stopped with "FLOWERCHAIN_PAYMENT_WEBHOOK_SECRET is not set" and never served. The `run-local.bat` secret step, run twice, gave 64 hex characters each time. Backend CI `47296928058` and Frontend CI `47296928054` passed on `e4635d6`; Backend CI `47299136802` and Frontend CI `47299136933` passed on `2297bf1`.
- Security review (2026-12-04, `e4635d6`): APPROVE WITH FOLLOW-UPS. No path found that starts the backend with a guessable or published secret (no profile files, no `ENV` in `Dockerfile.backend`, no secret in `backend-ci.yml`); the secret is never logged or put in a message; the HMAC comparison is constant-time and runs before any parsing. Follow-ups, done in `2297bf1`:
  - LOW: the tests wrote secrets the policy accepts (for example `0123456789abcdef0123456789abcdef`), which made them published values. They are now made at run time.
  - INFO: whitespace around the secret counted toward its length and became part of the key. Now refused.
  - INFO: two GUIDs are not promised to be unpredictable. `run-local.bat` now uses `RandomNumberGenerator`.
  - INFO, existed before: `PaymentService.computeHmacSignature` is public and only tests call it. Left for later: the tests in another package need it.

### BUG-023: A webhook amount in exponent form is parsed in full, and three decimals are accepted
- Severity: LOW. CONFIRMED by reading the code; not run. The sender must already know the webhook secret, so this is about robustness, not forgery.
- Found: 2026-12-02, security-reviewer, review of the BUG-014/015 fix.
- Related: `REQ-009`, `FR-026`, `NFR-008`
- Steps to reproduce: send a correctly signed webhook whose `amount` is `"1e999999999"`, `"1e4000000"` or `"500000.005"`.
- Expected: `400` for anything that is not a plain amount with at most 2 decimals.
- Actual (inferred from the code): `PaymentService` line 149 runs `new BigDecimal(payload.amount().trim()).setScale(2, HALF_UP)`, the same pattern as `BUG-014`. `1e999999999` throws `ArithmeticException` (`500`), `1e4000000` builds a 4-million-digit number, and `500000.005` is rounded to `500000.01`.
- Fix: not started. Use the same plain-amount check as `BUG-014` before parsing, with a test.
- Fix attempt: `20b30c6` (2026-12-04), committed straight to `main` by another session, without a test, a pull request or a security review (`CLAUDE.md` sections 8 to 10). That commit also cut this register down to its first 9 bugs; the sections were restored from `5110031`. The webhook amount must match `\d{1,17}(\.\d{1,2})?` before it is parsed, or the webhook gets `400 INVALID_WEBHOOK_AMOUNT`. No test yet. Branch `fix/BUG-023-025-number-bounds` (`e5b0314`, stacked on `fix/BUG-031-bidi-control-characters`) makes the same check and adds `TEST-045`; it was written before `20b30c6` was seen, overlaps it and conflicts with `main` in `PaymentService`.
- Security review of `20b30c6` (2026-12-04, security-reviewer, run by Claude while monitoring `main`): REQUEST CHANGES for the commit. BUG-023 is fixed (`PaymentService` line 149). Tests needed: `1e5`, `100.001`, `-5`, an 18-digit amount and non-ASCII digits each get `400`; a bad signature with a bad amount gets `401`.

### BUG-024: A product price or refund amount with more than 17 digits fails with 500
- Severity: LOW. CONFIRMED by reading the code; not run. Only staff can send these values.
- Found: 2026-12-02, security-reviewer, review of the BUG-014/015 fix.
- Related: `REQ-004`, `NFR-008`
- Steps to reproduce: as a manager, set a branch price `unitPrice` of 18 digits, or request a refund with an 18-digit `refundAmount`.
- Expected: `400` with a field error.
- Actual (inferred from the code): `CatalogController` line 58 and `PaymentController` line 43 accept `^[0-9]+(\.[0-9]{1,2})?$`, with no limit on the number of digits. The columns are `numeric(19, 2)` (17 digits before the point), so the database refuses the value and the response is `500`. A very long value also costs CPU to parse.
- Fix: not started. Limit the pattern to 1 to 17 digits (as in `BUG-014`), with a test.
- Fix attempt: `20b30c6` (2026-12-04), committed straight to `main` by another session, without a test, a pull request or a security review (`CLAUDE.md` sections 8 to 10). That commit also cut this register down to its first 9 bugs; the sections were restored from `5110031`. `CatalogService` refuses a branch price above 99,999,999,999,999,999.99 with `400 INVALID_PRICE`, and `PaymentService.createRefund` refuses a refund amount that is not 1 to 17 digits with at most 2 decimals with `400 INVALID_REFUND_AMOUNT`. No test yet. Branch `fix/BUG-023-025-number-bounds` (`e5b0314`) limits both request fields to 17 digits with a field error and adds `TEST-045`.
- Security review of `20b30c6` (2026-12-04, security-reviewer, run by Claude while monitoring `main`): REQUEST CHANGES for the commit. BUG-024 is fixed for the price and refund inputs (`CatalogService` line 157, `PaymentService` line 283). An order total can still overflow (`BUG-033`).

### BUG-025: A branch delivery radius of 10,000 km or more fails with 500
- Severity: LOW. CONFIRMED by reading the code; not run. Only head office can send this value.
- Found: 2026-12-02, security-reviewer, review of the BUG-014/015 fix.
- Related: `REQ-014`, `NFR-008`
- Steps to reproduce: as head office, create or update a branch with `maxDeliveryRadiusKm` `10000`.
- Expected: `400` with a field error.
- Actual (inferred from the code): `BranchController` line 45 has only `@DecimalMin("0.1")`. The column `branches.max_delivery_radius_km` is `numeric(6, 2)` (at most 9,999.99), so the database refuses the value and the response is `500`. Latitude and longitude already have both limits.
- Fix: not started. Add an upper limit. The business maximum is NEEDS CONFIRMATION; until then the column limit (`9999.99`) can be enforced as `400`, with a test.
- Fix attempt: `20b30c6` (2026-12-04), committed straight to `main` by another session, without a test, a pull request or a security review (`CLAUDE.md` sections 8 to 10). That commit also cut this register down to its first 9 bugs; the sections were restored from `5110031`. `BranchService` refuses a radius of 0 or less, or above 9,999.99 km, with `400 INVALID_DELIVERY_RADIUS` on create and update. No test yet. Branch `fix/BUG-023-025-number-bounds` (`e5b0314`) also puts `@DecimalMax("9999.99")` on the request field. The business maximum is still NEEDS CONFIRMATION.
- Security review of `20b30c6` (2026-12-04, security-reviewer, run by Claude while monitoring `main`): REQUEST CHANGES for the commit. BUG-025 is fixed on create and update (`BranchService` lines 114 and 152). Tests needed: 10000 gets `400` and 9999.99 is accepted, on create and update.

### BUG-026: A stock transfer that names the same product twice fails with 500
- Severity: LOW. CONFIRMED by reading the code; not run. Only branch staff can send this request.
- Found: 2026-12-02, security-reviewer, review of the BUG-014/015 fix.
- Related: `REQ-015`, `REQ-008`, `NFR-008`
- Steps to reproduce: create, dispatch or receive a stock transfer whose lines contain the same `productId` twice.
- Expected: `400` (or the lines merged, if the owner prefers).
- Actual (inferred from the code):
  - Dispatch and receive: `InventoryService` lines 528 and 608 collect the lines with `Collectors.toMap` without a merge function, which throws `IllegalStateException` on a repeated product (`500`).
  - Create: `stock_transfer_lines` has `UNIQUE (stock_transfer_id, product_id)`, so the insert fails (`500`).
  - The transaction rolls back, so stock and the audit trail stay correct.
- Fix: not started. Refuse repeated products with `400` at the start of each operation, with a test.
- Fix attempt: `20b30c6` (2026-12-04), committed straight to `main` by another session, without a test, a pull request or a security review (`CLAUDE.md` sections 8 to 10). That commit also cut this register down to its first 9 bugs; the sections were restored from `5110031`. `createStockTransfer` refuses a repeated product with `400 DUPLICATE_TRANSFER_PRODUCT`. **Not fixed for dispatch and receipt:** `dispatchStockTransfer` (line 537) and `receiveStockTransfer` (line 617) still collect the lines with `Collectors.toMap` without a merge function, so a repeated product still gives `500` (CONFIRMED by reading the code at `20b30c6`). Status FIXING. No test yet.
- Security review of `20b30c6` (2026-12-04, security-reviewer, run by Claude while monitoring `main`): REQUEST CHANGES for the commit. Create is fixed (`InventoryService` lines 476 to 483), and a line with no `productId` is refused there too.
- Fix: branch `fix/BUG-012-013-026-review-follow-ups` (`95e986b`, review follow-ups `eec9ea7`), from `main` at `e26cec5`, not merged. Create, dispatch and receipt share one check that refuses a repeated product, or a line without one, with `400 DUPLICATE_TRANSFER_PRODUCT`. Dispatch and receipt check it after the branch scope and before the transfer is locked, so nothing is read or changed.
- Fix verified by: `TEST-048` (four kinds of repeated or empty lines on dispatch, receipt and create; no stock row touched; a caller outside the branch still gets `403` first). Backend CI `47308190391` and Frontend CI `47308190346` passed on `95e986b`; Backend CI `47311446729` and Frontend CI `47311446725` passed on `eec9ea7` (74 unit and 27 PostgreSQL integration tests, 0 skipped). Status VERIFYING. Security review: see `BUG-012`.

### BUG-027: Validation errors and a missing Idempotency-Key come back without an error code or field errors
- Severity: MEDIUM. CONFIRMED by running it. Every form in both apps is affected, and the API contract is not met.
- Found: 2026-12-02, security-reviewer (suspected, review of the BUG-016 to BUG-021 fix); confirmed by Claude on the QA backend (port 18080, backend of `main` at `07ed0f4`).
- Related: `FR-002`, `FR-021`, `NFR-004`, `NFR-008`; `docs/api/errors-auth-and-examples.md` (`VALIDATION_FAILED` with an `errors` map)
- Steps to reproduce: `POST /api/v1/storefront/auth/register` with `email: "not-an-email"`, or a password of 5 characters.
- Expected: `400 VALIDATION_FAILED` with an `errors` entry for `email`, which the apps turn into a Vietnamese message per field.
- Actual: `400` with type `about:blank`, title `Bad Request` and detail `Invalid request content.`, with no `errorCode` and no field errors.
  - `spring.mvc.problemdetails.enabled: true` makes Spring Boot register its own handler, which runs before `GlobalExceptionHandler`.
  - So the project's handlers for validation errors and for a missing `Idempotency-Key` (`IDEMPOTENCY_KEY_REQUIRED`) never ran.
  - The customer sees only a general "information is not valid" message, without the field.
- Fix (branch `fix/BUG-016-021-input-validation`, `a487cbd`): `GlobalExceptionHandler` extends `ResponseEntityExceptionHandler` (Spring Boot then does not register its own) and overrides the two handlers. Other Spring MVC errors (unreadable JSON, wrong media type, type mismatches) keep the standard `400`/`415` Problem.
- Fix verified by: `TEST-039` (`ApiErrorShapeTest`, over HTTP with the application's own MVC setup): 3 of 4 cases fail with the old handler and all pass with the fix. Follow-up security review of `a487cbd`: APPROVE, with INFO notes only. Its suggestion to also guard the other Spring MVC errors is in `7ed1366` (an unsupported media type stays `415`, a malformed UUID in the path stays `400`). Backend CI run `46853526564` and Frontend CI run `46853526549` passed on `7ed1366`.
- Known limit (INFO from the review, not a regression): Problems built by Spring's base handler (`415`, `405`, unreadable JSON, type mismatches) still have no `errorCode` or `requestId`.
- Moves to CLOSED when merged.

### BUG-028: The backend uses Spring Security 6.4.3, which is affected by CVE-2025-22228 (bcrypt and long passwords)
- Severity: MEDIUM. The version is CONFIRMED (`backend/pom.xml`: Spring Boot 3.4.3, which brings Spring Security 6.4.3). Since Spring Security 6.4.4 the encoder refuses to hash more than 72 bytes (CONFIRMED by `TEST-041`).
- Found: 2026-12-02, security-reviewer, review of the BUG-016 to BUG-021 fix.
- Related: `FR-003`, `NFR-007`, `BUG-020`
- Actual:
  - `BUG-020` is this CVE. Since `a487cbd` no new password can exceed 72 bytes, but the library is still a known-vulnerable version from February 2025.
  - After an upgrade, the encoder may throw for passwords over 72 bytes. Login calls `matches()` directly (`CustomerService`, `IdentityService`), which could turn a failed login into `500` and skip the failed-login audit entry.
- Fix: the owner approved the upgrade to the latest 3.4.x (answer "2a", 2026-12-02; `DEC-031`). Branch `fix/BUG-028-spring-boot-upgrade` (`2acc130`, `297f58c`), not merged:
  - Spring Boot 3.4.13.
  - Registration and staff creation refuse a password over 72 bytes with `400 PASSWORD_TOO_LONG`, before the email lookup and before hashing.
  - A login with such a password is an ordinary failed login (`401`, failure audit entry) without calling bcrypt.
  - A Vietnamese label for the new code, and a row in `docs/api/errors-auth-and-examples.md`.
- Fix verified by: `TEST-041`. `./mvnw.cmd -o test -B` 54 run, 0 failures (`297f58c`); frontend unit tests 47 passed (`2acc130`); Backend CI `47286673449` and Frontend CI `47286673712` passed on `297f58c`.
- Security review (2026-12-04): APPROVE WITH FOLLOW-UPS.
  - Done in `297f58c`: the length check runs before the email lookup, so `400` versus `409` no longer shows whether an email is registered; the comment on `matches` is corrected; a 72-byte Vietnamese password case was added.
  - Logged as `BUG-032`: the 3.4 line no longer gets free updates.
  - The QA account with a password over 72 bytes was already deleted (see `BUG-020`). Any other account created with such a password before the upgrade can no longer sign in, and there is no reset path.

### BUG-029: A slug, SKU or branch code with spaces around it passes the duplicate check and fails with 500
- Severity: LOW. CONFIRMED by reading the code; not run. Only staff can send these values.
- Found: 2026-12-02, security-reviewer, review of the BUG-016 to BUG-021 fix; re-checked by Claude.
- Related: `FR-004`, `FR-007`, `NFR-008`
- Steps to reproduce: create a product with SKU `" ROSE-01"` when `ROSE-01` exists (or the same for a category slug or a branch code).
- Expected: `409 DUPLICATE_RESOURCE`.
- Actual (inferred from the code): `CatalogService` and `BranchService` look the value up as sent (`findBySlugIgnoreCase(slug)`, `findByCodeIgnoreCase(code)`) but save `slug.trim()` or `code.trim()`, so the check misses and the unique constraint fails with `500`. Zero-width characters inside an identifier also make look-alike SKUs and codes.
- Fix: not started. Normalise once (trim, NFC) and use the same value for the check and the save; an identifier format rule waits for `B27`.
- Fix attempt: `20b30c6` (2026-12-04), committed straight to `main` by another session, without a test, a pull request or a security review (`CLAUDE.md` sections 8 to 10). That commit also cut this register down to its first 9 bugs; the sections were restored from `5110031`. Category slugs and product SKUs on create, and branch codes on create and update, are trimmed once and the trimmed value is used for both the duplicate check and the save. No NFC normalisation. No test yet.
- Security review of `20b30c6` (2026-12-04, security-reviewer, run by Claude while monitoring `main`): REQUEST CHANGES for the commit. BUG-029 is fixed: there is no update path for a slug or a SKU. Tests needed: `" roses "` when `roses` exists gets `409`, the same for a SKU and for a branch code on create and update; updating a branch with its own code plus spaces gets `200`.

### BUG-030: The failed-login audit entry is built by joining strings, and login time shows whether an account exists
- Severity: LOW. CONFIRMED by reading the code; the timing difference is INFERRED (not measured).
- Found: 2026-12-02, security-reviewer, review of the BUG-016 to BUG-021 fix; re-checked by Claude.
- Related: `FR-003`, `REQ-008`
- Actual:
  - `CustomerService.login` (and the staff login in `IdentityService`) writes the audit details by joining `{"email":"`, the email and `"}`. An email with a quoted local part containing a double quote, which `@Email` accepts, makes the stored audit text invalid JSON. The column is `text`, so the login still answers `401`.
  - bcrypt runs only when the account exists and is active, so a failed login for an unknown email answers faster. That lets someone test which emails have accounts.
- Fix: not started. Build the audit text with the JSON mapper; run a dummy `matches()` when the account is missing or disabled.

### BUG-031: Names and reasons may contain text-direction control characters that reverse text on staff screens
- Severity: LOW. CONFIRMED by reading the code; not run.
- Found: 2026-12-02, security-reviewer, review of the BUG-016 to BUG-021 fix.
- Related: `FR-002`, `FR-021`, `REQ-008`
- Steps to reproduce: register with a `fullName` that contains U+202E (right-to-left override), or give a cancel reason with it.
- Expected: refused, or stored without the control characters.
- Actual: `@MinVisibleChars` does not count them, but the text is stored as sent, so staff screens show the text after it reversed. Names, recipient names and audit reasons can be made to look like something else.
- Fix: the owner chose to refuse them (`B27` d, answer "4a", 2026-12-02). Branch `fix/BUG-031-bidi-control-characters` (`6f96280`, `b73ebba`), stacked on `fix/BUG-016-021-input-validation`, not merged:
  - New rule `@NoBidiControls` (U+202A to U+202E, U+2066 to U+2069) on every text field of a request body, except passwords and fields already limited by `@Pattern`.
  - A hit gets `400 VALIDATION_FAILED` with a field error, shown in Vietnamese.
  - Right-to-left letters and the plain direction marks (U+200E, U+200F, U+061C) are accepted.
- Fix verified by: `TEST-042`. `./mvnw.cmd -o test -B` 122 run, 0 failures; frontend unit tests 49 passed; Backend CI `47288666357` and Frontend CI `47288666295` passed on `b73ebba`.
- Security review (2026-12-04): APPROVE WITH FOLLOW-UPS.
  - Done in `b73ebba`: emails, phone numbers, references, descriptions and codes are checked too; the test finds every request body by reflection and also checks `@Valid`.
  - Also done in `b73ebba`: the first version wrote the characters raw in two source files (the "Trojan Source" pattern). They are now escapes, and a backend and a frontend test fail on any raw one.
  - Open: a format rule for phone numbers waits for `B27` (a). Showing user text inside `<bdi>` in the apps would add defence in depth.

### BUG-032: Spring Boot 3.4 no longer gets free security updates
- Severity: MEDIUM. NEEDS CONFIRMATION: the end of free support for 3.4.x (2025-12-31) and the lines supported today come from the security reviewer's knowledge of the release calendar, not from a check against spring.io.
- Found: 2026-12-04, security-reviewer, review of the `BUG-028` fix.
- Related: `BUG-028`, `DEC-031`, `NFR-007`
- Actual: `DEC-031` moves the backend to Spring Boot 3.4.13, probably the last free 3.4 release. A later CVE in Spring Framework 6.2, Spring Security 6.4 or Tomcat 10.1 would then have no free fix on this line.
- Expected: the backend is on a line that still gets free security fixes, or a dependency scan lists the open CVEs and each one is handled.
- Fix: not started. Needs the owner's decision: move to a supported line (a larger upgrade, possibly Spring Boot 4), or stay on 3.4 and override vulnerable libraries one by one after a dependency scan.

### BUG-033: An order whose line total or total passes 99,999,999,999,999,999.99 fails with 500
- Severity: LOW. CONFIRMED by reading the code; not run. It needs a branch price near the new maximum (`BUG-024`).
- Found: 2026-12-04, security-reviewer, review of `20b30c6`.
- Related: `REQ-006`, `NFR-008`
- Steps to reproduce: set a branch price of `99999999999999999.99`, then quote or place an order of 2 of that product, or of 1 with home delivery (35,000 fee).
- Expected: `422` (or `400`) saying the total is too large.
- Actual (inferred from the code): `OrderService` lines 233 to 253 add the line totals and the delivery fee without a limit; the result does not fit `numeric(19, 2)`, so the insert fails with `500`.
- Fix: not started. Check each line total and the order total against the column limit before saving, with a test.

### BUG-034: A signed webhook refused for a mismatch leaves no record, so the provider retries it and nobody sees it
- Severity: LOW. CONFIRMED by reading the code; not run.
- Found: 2026-12-04, security-reviewer, review of `20b30c6`.
- Related: `REQ-009`, `REQ-010`, `FR-026`
- Steps to reproduce: send a correctly signed webhook whose amount differs from the order total, or whose transaction is recorded for another order (`BUG-013`).
- Expected: the event is stored with an outcome such as `REJECTED_MISMATCH` and audited, so staff can see it and a retry is answered from the record.
- Actual (inferred from the code): `PaymentService` lines 164 to 187 throw inside the transaction, which rolls back, so no event row or audit entry is left; a provider that retries on `4xx` sends it again and again.
- Fix: not started. Save the refused event with its outcome and audit it, with a test. How the provider treats `4xx` depends on the provider (not decided yet).

### BUG-035: Two reassigns in opposite directions for the same product can deadlock
- Severity: LOW. INFERRED from the code; not run.
- Found: 2026-12-04, security-reviewer, review of `20b30c6`.
- Related: `REQ-007`, `NFR-008`
- Steps to reproduce: at the same moment, reassign order 1 from branch A to branch B and order 2 from B to A, both holding the same product.
- Expected: both succeed one after the other, or one is refused cleanly.
- Actual (inferred from the code): `OrderService` lines 575 to 589 lock the inventory rows of the old branch and then the new one, so the two transactions lock the same rows in opposite order; PostgreSQL ends one with a deadlock error, returned as `500`.
- Fix: not started. Lock all inventory rows of a reassign in one sorted order (branch ID, then product ID), with a PostgreSQL test.

### BUG-036: A new capture for a refunded order marks it paid again over its refund
- 2026-12-09 (re-review of TASK-044/045, finding 1): on `feat/TASK-044-integrations-wiring` only an order in `PENDING_PAYMENT` with `UNPAID` can be paid, and a new capture for any other order is kept as a `NEEDS_REFUND` payment (`TEST-063`). The fix branch below makes it `IGNORED_STALE`, which would drop the money silently. **When the two branches meet, keep the `NEEDS_REFUND` behaviour and update `TEST-049` to expect it.**
- Severity: LOW. CONFIRMED by reading the code and by `TEST-049`. The capture must be correctly signed, so this is about a provider sending a late or repeated capture.
- Found: 2026-12-04, security-reviewer, review of `95e986b`; the code dates from `2bdefa5`.
- Related: `REQ-010`, `FR-026`, `FR-027`
- Steps to reproduce: pay an order, refund it in full or in part, then send a signed CAPTURED webhook for a new transaction of the same order and amount.
- Expected: the event is recorded as stale and the order keeps its refund status.
- Actual (before the fix): only `PAID` counted as settled, so the order turned back to `PAID` and the audit entry said its old payment status was `UNPAID`.
- Fix: branch `fix/BUG-012-013-026-review-follow-ups` (`95e986b`, review follow-ups `eec9ea7`), from `main` at `e26cec5`, not merged. Any payment status other than `UNPAID` (or a cancelled order) makes the webhook `IGNORED_STALE`; the paid audit entry records the real previous payment status.
- Fix verified by: `TEST-049` (REFUNDED and PARTIALLY_REFUNDED fail with the old check, PAID passes both ways). Backend CI `47308190391` and Frontend CI `47308190346` passed on `95e986b`; Backend CI `47311446729` and Frontend CI `47311446725` passed on `eec9ea7` (74 unit and 27 PostgreSQL integration tests, 0 skipped).

### BUG-037: Booking a courier holds the delivery row lock during the Ahamove call, and a timeout can book twice
- Severity: MEDIUM. INFERRED from the code by the security review of TASK-044; not run.
- Found: 2026-12-09, security-reviewer, branch `feat/TASK-044-integrations-wiring` (uncommitted).
- Related: `REQ-011`, `REQ-020`, TASK-044
- Steps to reproduce: 1. Configure Ahamove. 2. Press "Gọi shipper (Ahamove)" while Ahamove answers slowly (over the HTTP timeout) but still creates the booking. 3. Press it again.
- Expected: one booking per order; a slow courier API does not block other work on that delivery.
- Actual (inferred): `CourierDispatchService` keeps the `PESSIMISTIC_WRITE` lock on the delivery row for the whole HTTP call; after a timeout nothing is saved, so the second press books a second courier. A later staff tracking update (`upsertDeliveryTracking`) can also overwrite the stored booking.
- Fix: not started. Record a `BOOKING_REQUESTED` state with an idempotency key before the call and commit it, call Ahamove outside the lock with that key, then record the result; keep `upsertDeliveryTracking` from overwriting an Ahamove booking.
- Fix verified by: a new TEST (not written yet).

### BUG-038: An unpaid online order holds its stock with no expiry and no quantity cap
- Severity: MEDIUM. CONFIRMED by reading the code; open question `B13`.
- Found: 2026-12-09, security-reviewer, branch `feat/TASK-044-integrations-wiring`.
- Related: `REQ-007`, `REQ-020`, `B13`, TASK-044
- Steps to reproduce: place online orders for large quantities and never pay.
- Expected: unpaid online orders release their stock after a time limit, and one order cannot reserve an unreasonable quantity.
- Actual: `reservation_expires_at` is set but nothing releases expired reservations, and no per-order quantity cap exists. A customer can hold a branch's stock indefinitely.
- Fix: not started. Needs the owner's answer to `B13` (how long an unpaid online order holds stock), then a scheduled release with an audit entry, and a quantity cap.
- Fix verified by: a new TEST (not written yet).

### BUG-039: A checkout session is marked paid outside the payment transaction
- Severity: LOW. INFERRED from the code.
- Found: 2026-12-09, security-reviewer, branch `feat/TASK-044-integrations-wiring`.
- Related: `REQ-010`, `REQ-020`, TASK-045
- Steps to reproduce: make the session update fail (for example a database error) right after the payment pipeline committed.
- Expected: the order, the payment and the session agree.
- Actual (inferred): `GatewayNotificationService` updates the session after `processVerifiedGatewayEvent` committed, in a separate write. If it fails, the order is paid but the session stays `OPEN`; the status page reads the order, so customers still see the right result.
- Fix: not started. Update the session inside the same transaction as the payment.
- Fix verified by: a new TEST (not written yet).

### BUG-040: Turnstile answers are not checked for hostname or action
- Severity: LOW. CONFIRMED by reading the code.
- Found: 2026-12-09, security-reviewer, branch `feat/TASK-044-integrations-wiring`.
- Related: `DEC-033`, TASK-044
- Steps to reproduce: solve a Turnstile challenge on another site that uses the same site key, or for another action, and send that token to sign-in.
- Expected: tokens from other hostnames or actions are refused.
- Actual: `TurnstileVerifier` checks only `success`. (The half-configured case from the same finding is fixed: the application now refuses to start, `ExternalIntegrationsTest`.)
- Fix: not started. Add an allowed-hostnames setting and per-endpoint action names, and compare them with Cloudflare's answer.
- Fix verified by: a new TEST (not written yet).

### BUG-041: The payment status reference can leak in Referer headers and the lookup has no rate limit
- Severity: LOW. INFERRED from the code.
- Found: 2026-12-09, security-reviewer, branch `feat/TASK-044-integrations-wiring`.
- Related: `REQ-020`, `NFR-007`, TASK-045
- Steps to reproduce: open `/payment-status?reference=…` and follow any third-party resource or link from it.
- Expected: the reference does not leave the site, and the public lookup cannot be called without limit.
- Actual: no `Referrer-Policy` is set for that page, and `GET /storefront/payments/status` has no rate limit. A 15-digit random reference makes guessing impractical, and the answer shows only the order number and statuses.
- Fix: not started. Set `Referrer-Policy: no-referrer` (or `same-origin`) and add a rate limit when the hosting target is chosen (`T6`).
- Fix verified by: a new TEST (not written yet).

### BUG-042: Order emails and Zalo messages go to contact details nobody verified
- Severity: LOW. CONFIRMED by reading the code.
- Found: 2026-12-09, security-reviewer, branch `feat/TASK-044-integrations-wiring`.
- Related: `REQ-020`, `DEC-033`, TASK-044
- Steps to reproduce: register with someone else's email or phone number and place orders.
- Expected: messages go only to contact details the customer proved they own, or the owner accepts the risk.
- Actual: `CustomerMessageDispatcher` sends to the registered email and phone without verification, so a stranger can be sent order messages in the shop's name. (The unbounded thread pool from the same finding is fixed: two sender threads and a queue of 500.)
- Fix: not started. Needs an owner decision: verify email/phone at registration, or accept the risk.
- Fix verified by: a new TEST (not written yet).

### BUG-043: Staff have no screen for NEEDS_REFUND payments or their notifications
- Severity: MEDIUM. CONFIRMED: the admin app has no payments or notifications view.
- Found: 2026-12-09, Claude, while fixing security review finding #3 (`B25`).
- Related: `REQ-020`, `FR-027`, `B25`, TASK-045
- Steps to reproduce: pay one online order twice (two tabs). The second capture is stored as `NEEDS_REFUND` with a `PAYMENT_NEEDS_REFUND` notification for the branch.
- Expected: branch staff see the payment that needs a refund and can refund it from the admin app.
- Actual: the data is only reachable through `GET /api/v1/admin/payments?orderId=…`, `GET /api/v1/admin/notifications` and `POST /api/v1/admin/payments/{paymentId}/refunds`; no admin screen shows them.
- Fix: not started. Needs the owner's answer to `B25` (refund automatically, or staff review), then an admin view.
- Fix verified by: a new TEST (not written yet).

### BUG-044: Every branch sees the "payment verified" notification of every other branch
- Severity: LOW. CONFIRMED by reading the code; older than TASK-044.
- Found: 2026-12-09, security-reviewer, re-review of branch `feat/TASK-044-integrations-wiring`.
- Related: `REQ-011`, `REQ-020`
- Steps to reproduce: pay an online order of branch B; sign in as branch A staff and open the notifications.
- Expected: only staff of branch B (and head office) see it.
- Actual (before the fix): `NotificationService#onPaymentVerified` saved the notification with no branch, and notifications without a branch are shown to every branch, so branch A saw branch B's order id, transaction id and amount.
- Fix: `main` `a5e2246` (from branch `feat/TASK-044-integrations-wiring`): `PaymentVerifiedEvent` carries `processingBranchId` and the notification is saved with it.
- Fix verified by: `TEST-071` (unit: both payment notifications are saved with the processing branch), `sh ./mvnw -o -B test` 2026-12-09, 85 run, 0 failures; Backend CI run `48270402657` on `main` `a5e2246` passed (no integration test asserts the notification's branch yet).

### BUG-045: Zalo ZNS messages stop once the fixed OA access token expires
- Severity: MEDIUM. The code part is CONFIRMED by reading it. The expiry is INFERRED from Zalo's OA API v4 documentation (access token valid about 25 hours, refresh token about 3 months) and NEEDS CONFIRMATION against the OA the shop uses.
- Found: 2026-12-09, Claude, while listing the environment variables for TASK-044.
- Related: `REQ-020`, `DEC-033`, TASK-044
- Steps to reproduce: set `FLOWERCHAIN_ZALO_ZNS_TOKEN` to an OA access token, wait until it expires, then place an order.
- Expected: Zalo messages keep going out, because the backend renews the access token with the refresh token (or a scheduled job does).
- Actual: `ExternalNotificationGateway` sends the fixed token from `FLOWERCHAIN_ZALO_ZNS_TOKEN` in the `access_token` header and never renews it, so every message fails after expiry. Email still goes out.
- Fix: not started. Store the refresh token as a secret and renew the access token before it expires, or confirm the OA uses a long-lived token.
- Fix verified by: a new TEST (not written yet).

### BUG-046: `markOrderPaidByVerifiedWebhook` does not check the order's state itself
- Severity: LOW. CONFIRMED by reading the code; not exploitable today.
- Found: 2026-12-09, security-reviewer, review of the merge of `fix/BUG-011`, `fix/BUG-012-013-026` and `fix/BUG-022` into `main` (`d8ab4e2`).
- Related: `REQ-010`, `REQ-020`
- Steps to reproduce: call `OrderApi#markOrderPaidByVerifiedWebhook` for a refunded or cancelled order from any new caller.
- Expected: the order module refuses (409) unless the order is `ONLINE_GATEWAY`, `PENDING_PAYMENT` and `UNPAID`.
- Actual: `OrderService#markOrderPaidByVerifiedWebhook` locks the order and calls `markPaidAndConfirmed` without checking; the settled rule lives only in `PaymentService` (its only caller today, which reads the order under the same lock).
- Fix: not started. Check the state after the lock and add a unit test.
- Fix verified by: a new TEST (not written yet).

### BUG-047: A 403 on another branch's order or payment names the order and its branch
- Severity: LOW. CONFIRMED by reading the code; on `main` before the merge.
- Found: 2026-12-09, security-reviewer, same review.
- Related: `REQ-011`, `REQ-012`, CLAUDE.md §7 (404 when confirming existence would leak)
- Steps to reproduce: as staff of branch A, refund a payment or change the status of an order of branch B.
- Expected: a generic answer that does not confirm the order or name its branch.
- Actual: the 403 messages in `PaymentService#createRefund` and `OrderService#transitionOrderStatusByStaff` include the order id and the processing branch id; the row lock is also taken before the branch check.
- Fix: not started. Generic 404 (or 403 without ids); optionally check the branch on an unlocked read before locking.
- Fix verified by: a new TEST (not written yet).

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
