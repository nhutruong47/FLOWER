# Test strategy

- **Status:** DRAFT · **Last updated:** 2026-12-02 · **Owner:** qa-engineer · **Task:** TASK-020
- **This draft covers:** the seven ISTQB testing principles, how FlowerChain applies each one, and the gaps found in the current test suite on 2026-12-02 (commit `31daf77`).
- **Not written yet:** what is tested at which level for each module, test data, and test environments.

## 1. Principles

Each principle has the rule this project follows and the gaps found today. Actions are in section 2.

### P1. Testing shows that defects are present, not that they are absent

A passing suite lowers risk; it does not prove the software correct. So a test status may claim only what actually ran.

**Rules**
- `PASSING` means every level listed for the case ran, with the command, date and result recorded. If only some levels ran, the case stays `AUTOMATED` and the Evidence column names the part that passed.
- A skipped test is not a pass. Without Docker, `FlowerChainPostgreSqlIT` is skipped (`@Testcontainers(disabledWithoutDocker = true)`) and Maven still prints `BUILD SUCCESS`. Evidence for PostgreSQL tests comes only from the CI job, which stops first if `docker info` fails.
- One test method checks one TEST case. When a method covers several cases, the first failed assertion stops it and the later cases never run.

**Gaps**
- `TEST-010` evidence said `FlowerChainPostgreSqlIT#test010_*` passed under `./mvnw test -B`. Surefire runs only `*Test.java`, and every local PostgreSQL run so far was skipped. Corrected in the register.
- `TEST-012` includes concurrent duplicate delivery and the `UNIQUE` constraint. Both the unit test and the integration test send the duplicate one after the other, and the unit test stubs the repository's answer. Corrected in the register.
- Nine more cases were `PASSING` although only their unit part had run: `TEST-004`, `-005`, `-011`, `-013`, `-014`, `-016`, `-017`, `-018` and `-020`. The owner approved the status rule above on 2026-12-02, and all nine are now `AUTOMATED`. (The first draft listed `TEST-019` here by mistake: its E2E part did run, on demo data, so it stays `PASSING`. It also missed `TEST-020`.) For five of the nine (`TEST-004`, `-005`, `-016`, `-017`, `-018`), the PostgreSQL part has not been written at all.
- Until 2026-12-02, no PostgreSQL integration test had ever run anywhere (`BUG-004`). Earlier Backend CI runs either failed about 1 second into the Maven step, or passed while skipping all 6 integration tests: Testcontainers 1.20.5 could not reach the runner's Docker Engine, and `disabledWithoutDocker = true` turned that into a silent skip. This is principle P1 in practice: a green build that tested nothing. Fixed on branch `fix/BUG-004-backend-ci`: Testcontainers 1.21.4, and the job now fails if any integration test is skipped. First real run `46800967777`: 6 run, 0 failures, 0 skipped.
- `FlowerChainPostgreSqlIT` checks six cases in one method (`test010_test011_test012_test013_test014_test020_*`) and five in another (`test001_test002_test003_test006_test007_*`).
- `TASK-014` to `TASK-017` were set to DONE on 2026-12-01 while every PostgreSQL integration test was skipped (PROGRESS.md, same date).

### P2. Exhaustive testing is impossible

**Rules**
- Effort follows risk. The highest risk is any defect that loses money or stock, corrupts order history, or shows one branch's data to another: `REQ-006` to `REQ-012`, and the state transitions in `REQ-014` and `REQ-015`. These get unit tests, PostgreSQL tests and concurrency tests. Layout and content get the least.
- Every input with a limit gets equivalence partitions and boundary values: just below, on, and just above each limit.

**Gaps**
- Order and inventory quantities have `@Min(1)` (`OrderController`, `InventoryController`), but no test sent 0 or a negative quantity. Now covered by `TEST-027` (TASK-022).
- No quantity has an upper limit (`@Max`). Whether one is needed is a business question, not a test question. The owner answered `B23` on 2026-12-02: no limit beyond available stock (**CONFIRMED**). The boundary tests found that a received quantity near the `int` limit overflows the stock counter (`BUG-005`, LOW).
- The concurrency test for `REQ-007` (`TEST-008`) uses one fixed case: 1 unit in stock and 10 requests. No test ordered exactly the available stock, or one more than it. Now covered at unit level by `TEST-028` (TASK-022); the PostgreSQL version still needs working CI.

### P3. Test early (shift-left)

A defect found in a requirement or design costs far less than one found after coding or release.

**Rules**
- Write TEST cases from the acceptance criteria before the code, as Phase 3 did. A requirement that cannot be tested goes back to the business analyst.
- Run unit and Vitest tests locally on every change. PostgreSQL tests run in CI on every push (`DEC-015`, no local Docker).

**Gaps**
- Because PostgreSQL tests run only in CI, locking, sequences and migrations are verified last. Until 2026-12-02 they had never run (`BUG-004`, see P1). Since CI run `46800967777`, the PostgreSQL parts of `TEST-001` to `TEST-003`, `TEST-006` to `TEST-014`, `TEST-020`, `TEST-022`, `TEST-023` and `TEST-025` have passed. Frontend CI passed on `31daf77` (run `46785796994`).
- A red CI run went unnoticed for a week: the first backend failure was on 2026-11-25. Every task that depends on CI should record the run ID and its result.

### P4. Defects cluster together

**Rules**
- Log every defect in [BUGS.md](../../project-management/BUGS.md) with its module and the TEST ID that proves the fix, including defects found and fixed inside the same task.
- At the end of each phase, see which modules the defects came from and add tests there first.

**Gaps**
- BUGS.md said "none yet", but `TASK-018` fixed three defects: an empty order could be placed from checkout, document numbers could collide between processes, and one stock transfer could move stock twice. Logged on 2026-12-02 as `BUG-001` to `BUG-003`.
- Known defects so far: storefront checkout (1), order and inventory numbering (1), inventory transfers and stock counting (2: `BUG-003`, `BUG-005`), and CI (1: `BUG-004`). Inventory is the first cluster, so its PostgreSQL tests come first once CI works.

### P5. The pesticide paradox

Running the same tests again and again stops finding new defects.

**Rules**
- Every bug fix adds a regression TEST case that fails before the fix and passes after it, as `TEST-021` did.
- At the end of each phase, review the register: retire cases that no longer add anything, and add cases for new risks and for defect clusters (P4).
- Vary the test data instead of reusing the same fixed values.

**Gaps**
- Tests use fixed inputs, and the register has no regular review.
- Property-based testing or mutation testing would help, but each is a new dependency and needs a DEC entry and owner approval (CLAUDE.md §3).

### P6. Testing depends on context

FlowerChain is a multi-branch shop that handles money, stock and staff permissions. It is not safety-critical, but defects in payment, stock or branch scope cost money or leak data.

**Rules**
- Strictest testing (database constraints, concurrency, security, PostgreSQL) for `REQ-006` to `REQ-012`. Lighter testing for content and layout.

**Gaps**
- The only live payment method is COD (`BLK-003`, `B4`). The webhook tests (`TEST-011`, `TEST-012`) check a sandbox HMAC scheme, not a real provider. When an online provider is approved, test against that provider's documented signature check, retries and out-of-order delivery.

### P7. The absence-of-errors fallacy

Software with almost no defects still fails if it does not do what its users need. Verification asks whether the product was built right; validation asks whether it is the right product.

**Rules**
- Before release, the owner or branch staff work through the main journeys on a test environment with realistic data: place an order, automatic branch selection, COD hand-over and a stock transfer. The result is recorded as an acceptance note.

**Gaps**
- The browser tests run against stubbed responses (`TEST-026`) or demo data (`?demo=1`). No owner acceptance run has been recorded.

## 2. Actions

| # | Action | Principle | Owner | Needs | Status (2026-12-02) |
|---|---|---|---|---|---|
| A1 | Check the GitHub Actions result for `31daf77` (backend verify with PostgreSQL, frontend Playwright) and record it as evidence in TEST_CASES.md. | P1, P3 | qa-engineer / devops-engineer | – | Done: backend failed before tests (`BUG-004`), frontend passed. |
| A2 | Apply the P1 status rule to the cases listed in P1: `AUTOMATED` until CI has run the missing level. | P1 | qa-engineer | Owner agreement on the rule | Done: owner chose "A"; nine cases changed. |
| A3 | Split the combined `FlowerChainPostgreSqlIT` methods into one method per TEST case. | P1 | qa-engineer | Feature branch | Done on branch `fix/TASK-023-postgresql-scenarios` (TASK-024): 22 integration tests, CI run `46805725384` 0 failures, 0 skipped; waiting for merge. |
| A4 | For `TEST-012`, add a concurrent duplicate-delivery test and a direct test of the `UNIQUE` constraint. | P1, P6 | qa-engineer | Feature branch | Done (TASK-024). The concurrent test found `BUG-006` (5 of 6 deliveries got `500`), fixed on the same branch. Its security review found `BUG-007` and `BUG-008` (open). |
| A5 | Add boundary tests for quantity 0, 1 and a negative value, and for ordering exactly the available stock and one more. | P2 | qa-engineer | Feature branch | Done at unit level: `TEST-027`, `TEST-028` (TASK-022); found `BUG-005`, fixed on `fix/BUG-005-stock-overflow` (`TEST-029`). |
| A6 | Ask the owner whether an order quantity needs a maximum. | P2 | business-analyst | Owner answer | Done: `B23` answered (a), no limit beyond available stock. |
| A7 | Backfill BUG entries for the three `TASK-018` defects. | P4 | qa-engineer | – | Done: `BUG-001` to `BUG-003`. |
| A8 | Add a register review to each phase-end checklist. | P5 | Orchestrator | – | Open. |
| A9 | Run an owner acceptance session before release and record the result. | P7 | Owner | Test environment | Open. |
| A10 | Fix Backend CI so that the PostgreSQL tests run (`BUG-004`). | P1, P3 | devops-engineer | – | Done on branch `fix/BUG-004-backend-ci` (run `46800967777`: 6 integration tests run, 0 skipped); waiting for merge. |
| A11 | Write the PostgreSQL parts that do not exist yet: `TEST-004`, `-005`, `-016`, `-017`, `-018`, plus a rollback test for a rejected overflow receipt (`BUG-005` follow-up). | P1, P4 | qa-engineer | Feature branch | Partly done (TASK-024): the five PostgreSQL parts pass in CI run `46805725384`. Open: the rollback test, which needs `fix/BUG-005-stock-overflow` merged first. |
| A12 | Decide how "immutable" audit rows (`FR-013`, `FR-016`) are enforced, then test it. Today nothing in the database stops an `UPDATE` or `DELETE` on `audit_logs` or `inventory_movements`, so `TEST-005` and `TEST-010` cannot reach `PASSING`. Options include a trigger, revoked privileges for the application role, or application-only enforcement. | P1 | solution-architect / database-engineer | Decision (DEC entry) | Open. |
| A13 | Write PostgreSQL tests that reproduce `BUG-007` (two captures for one order at the same time) and `BUG-008` (a later event for a recorded transaction), before their fixes. | P1, P4 | qa-engineer | Payment status rules for `BUG-008` | Open. |
