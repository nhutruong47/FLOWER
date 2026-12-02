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
| BUG-004 | Backend CI never ran the PostgreSQL integration tests | HIGH | Claude (QA), TASK-020 (2026-12-02) | `DEC-015`, TASK-018 | VERIFYING |
| BUG-005 | A very large received quantity overflows the stock counter and returns 500 | LOW | Claude (QA), TASK-022 (2026-12-02) | `REQ-007`, `FR-015`, `FR-018`, `B23`, TASK-022 | VERIFYING |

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
- Follow-ups (not blocking): a PostgreSQL test that a rejected multi-line receipt rolls back its header, lines and movements; a rejected receipt still uses up a receipt number from the sequence; the 400 has no per-field `errors` map.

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
