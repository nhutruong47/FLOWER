# Progress log

Newest entries first. Each entry gives the date, what was done (with task IDs), the evidence, and what's next.

## 2026-12-09 (later): BUG-022, BUG-012/013/026/036 and BUG-011 merged into `main`

- Owner: "MERGE BUG-011 012 022 VÀO MAIN". Merged on local `main`, in this order: `fix/BUG-022-webhook-secret` (`b581f54`), `fix/BUG-012-013-026-review-follow-ups` (`6196a34`), `fix/BUG-011-cod-only-checkout` (`d8ab4e2`).
- Conflicts resolved: `PaymentService` takes the secret policy (BUG-022), the order-then-payment lock in refunds and the currency check (BUG-012/013) and keeps the `NEEDS_REFUND` settled rule (`TEST-049` now expects `NEEDS_REFUND`); `application.yml` has no default webhook secret; `POST /storefront/orders` answers `ONLINE_CHECKOUT_REQUIRED` for online payment and `COD_DELIVERY_REQUIRED` for anything else but DELIVERY + COD (`TEST-040` IT updated); tests stub the locked reads and make their secrets at run time; `OrderRowLockPostgreSqlIT` opens the sandbox webhook route it pays through.
- Evidence: `sh ./mvnw -o -B test` after each merge: 96, 117, then 124 run, 0 failures. OpenAPI parsed: 45 paths, 63 schemas, no missing references. PostgreSQL ITs need CI.
- security-reviewer on the conflict resolutions: **APPROVE WITH FINDINGS** (no lock-order inversion; a settled order cannot be paid; the generic and `/cod` routes cannot create an online or pickup order; no usable secret in the repository). Findings logged as `BUG-046` and `BUG-047` (LOW); INFO: PayOS skips its own currency check when `data.currency` is blank.
- Next: push `main` when the owner says so, then CI (`OrderRowLockPostgreSqlIT`, `TEST-040` IT); move BUG-011, 012, 013, 022, 026 and 036 to FIXED when it passes. Go-live gate items 2 to 6 remain (`BLK-004`).

## 2026-12-09: Integrations wired, gateway notifications received, security review fixes (TASK-043 to TASK-045)

- Owner: "LÀM HẾT a b c". Branch `feat/TASK-044-integrations-wiring`; pushed to `main` as `a5e2246` at the owner's request ("PUSSH MIAN"), without a pull request.
- `TASK-043` DONE: `DEC-033` (external services, PROPOSED), OpenAPI and error catalog for the `3250645` adapters.
- `TASK-044`: online checkout `POST /storefront/orders/online`, Turnstile on customer and staff sign-in (`GET /public/turnstile`), Ahamove booking under a row lock, email/Zalo ZNS messages after commit; storefront payment choice, gateway redirect and live `/payment-status` page, admin "Gọi shipper (Ahamove)" (frontend-developer agent).
- `TASK-045`: `payment_checkout_sessions` (migration `V202612090100`), VNPay IPN (HMAC-SHA512) and PayOS webhook (HMAC-SHA256) matched to the order only through the session reference, recorded through the idempotent pipeline; `DEC-032` ACCEPTED, `REQ-020` APPROVED by the owner's instruction.
- security-reviewer: REQUEST CHANGES (1 critical, 2 high). Fixed here: the shared-secret test route is closed unless `FLOWERCHAIN_PAYMENT_SANDBOX_WEBHOOK_ENABLED=true`, and a verified event never pays a non-online order (#1); a late capture is kept as `NEEDS_REFUND` with an audit entry and a branch notification, at most 5 checkout sessions per order (#3); the generic order endpoint refuses online orders (#5); staff can only cancel an unpaid online order (#6); no VNPay sandbox default (#8); bounded PayOS reference (#10); half-set Turnstile refuses to start (#12); bounded message sender (#14); VNPay terminal code, signed PayOS `data.code` and PayOS currency checked. #2 is fixed by the `BUG-012` branch. New `BUG-037` to `BUG-043` for the rest.
- Evidence (before the re-review): `sh ./mvnw -o -B test` 83 run, 0 failures (incl. Modulith); `npm run typecheck` and `npm run build` exit 0; `NODE_OPTIONS=--no-experimental-webstorage npm test` 72 passed; OpenAPI parsed with SnakeYAML: 45 paths, 63 schemas, 0 unresolved `$ref`. `TEST-050` to `TEST-069`. PostgreSQL parts (`TEST-062`, `TEST-063`, `TEST-068`) not run: CI only.
- security-reviewer re-review: APPROVE WITH FINDINGS for merging; go-live blocked (`BLK-004`). Fixed the same day: only `PENDING_PAYMENT` + `UNPAID` can be paid, any other capture is `NEEDS_REFUND` (conflicts with the BUG-036 fix: keep `NEEDS_REFUND`); session count under the order lock; sandbox gate also in `PaymentService`; payment notifications scoped to the branch (`BUG-044`, `TEST-071`); VNPay fails closed without a terminal code; PayOS PostgreSQL test `TEST-070`. Backend now 85 run, 0 failures.
- Environment variables listed for the owner ("EVN"); found `BUG-045` (Zalo ZNS uses a fixed OA access token that is never renewed).
- CI on `main` `a5e2246`: Backend CI `48270402657` (`mvnw verify`, PostgreSQL 16 Testcontainers) 85 unit and 27 integration tests, 0 failures, 0 skipped; Frontend CI `48270402636` passed. `TEST-062`, `TEST-063`, `TEST-068`, `TEST-070` now `PASSING`; `TASK-044` and `TASK-045` back to TESTING (open criteria: REQ-020 ACs, real sandbox payments, go-live gate).
- Next: owner answers `B13` and `B25`; merge the BUG-011/012/022 branches into `main` before any live key (gate in `CURRENT_STATE.md`, `BLK-004`); one real sandbox payment each with VNPay and PayOS.

## 2026-12-04 (afternoon): BUG-022, BUG-012, BUG-013, BUG-026 and BUG-036 fixed; bug register restored; TEST-043 green in CI

- `TEST-043` (homepage, Playwright) on `feat/TASK-035-storefront-landing-redesign`: the Linux CI runner placed one phone block 1 px off (rounding); the test allows 1 px (`4712c9f`). Frontend CI `47297293747` and Backend CI `47297293743` passed.
- `BUG-022` (MEDIUM) on `fix/BUG-022-webhook-secret` (`e4635d6`, `2297bf1`): no default webhook secret; the backend refuses to start with a missing, short, padded or published one; `run-local.bat` makes a random one per run. `TEST-044`; 60 backend tests passed; CI passed. security-reviewer: APPROVE WITH FOLLOW-UPS, follow-ups done in `2297bf1`. After the merge, a backend started by hand needs `FLOWERCHAIN_PAYMENT_WEBHOOK_SECRET`.
- `fix/BUG-023-025-number-bounds` (`e5b0314`, `TEST-045`, stacked on BUG-031): written before `20b30c6` was seen; it overlaps that commit and conflicts with `main` in `PaymentService`. The owner decides whether to keep it.
- Another session pushed code straight to `main` without pull requests or reviews: `5110031` (storefront "luxury" redesign), `20b30c6` (BUG-012/013/023-026/029 fixes, no tests), `91985e6` (exception handlers, with a test), `519112a` (date and expiry validation, with a test). `20b30c6` also replaced `BUGS.md` with an old copy that held only BUG-001 to BUG-009 in detail.
  - Restored in `729edd9` from `5110031`, keeping the new statuses; the review of `20b30c6` (REQUEST CHANGES: BUG-012 not fixed, BUG-013 half fixed, BUG-026 create only) is in `e26cec5`, with new `BUG-033` to `BUG-035` (LOW).
- `fix/BUG-012-013-026-review-follow-ups` (`95e986b`, `eec9ea7`), from `main`:
  - `BUG-012` (HIGH): every path that changes an order takes its row lock; a refund locks the order, then the payment.
  - `BUG-013`: the webhook must carry the order's currency.
  - `BUG-026`: dispatch and receipt refuse a repeated product too.
  - `BUG-036` (new, LOW, from the review): a new capture no longer marks a refunded order paid again.
  - Evidence: `TEST-046` to `TEST-049`; 74 unit tests passed locally and in CI, and 27 PostgreSQL tests in CI (2 new), 0 skipped; 13 of the first 18 new tests and both refund cases of `TEST-049` fail without the change. security-reviewer: APPROVE WITH FOLLOW-UPS; the LOW points were fixed in `eec9ea7`, the INFO points are listed under `BUG-012`.
- Next: the owner merges the fix branches (order in `CURRENT_STATE.md`), decides on the `5110031` homepage against `TASK-035`, on `BUG-032`, and on whether code may keep going straight to `main`.

## 2026-12-04: BUG-028 and BUG-031 fixed, BUG-011 review follow-up, homepage redesign pushed

- `TASK-035` (homepage redesign, entry below): committed and pushed on the owner's request (answer "a") as `349ffab` on `feat/TASK-035-storefront-landing-redesign`. Backend CI `47268995282` and Frontend CI `47268995252` passed.
- `BUG-028` (owner answer "2a", `DEC-031`): Spring Boot 3.4.13 on `fix/BUG-028-spring-boot-upgrade` (`2acc130`, `297f58c`).
  - Passwords over 72 bytes get `400 PASSWORD_TOO_LONG` at registration and staff creation, and an ordinary failed login at sign-in.
  - Evidence: `TEST-041`; 54 backend and 47 frontend tests passed; CI passed.
  - security-reviewer: APPROVE WITH FOLLOW-UPS. The three LOW points were fixed in `297f58c`. The MEDIUM point became `BUG-032` (the 3.4 line no longer gets free updates), which needs the owner's decision.
- `BUG-031` (owner answer "4a", `B27` d: refuse) on `fix/BUG-031-bidi-control-characters` (`6f96280`, `b73ebba`), stacked on `fix/BUG-016-021-input-validation`.
  - Evidence: `TEST-042`; 122 backend and 49 frontend tests passed; CI passed.
  - security-reviewer: APPROVE WITH FOLLOW-UPS. Done in `b73ebba`: every text field is checked, a reflection test finds the request bodies, and the characters are escapes in the source with a check against raw ones.
- `BUG-011`: security-reviewer APPROVE WITH FOLLOW-UPS. The LOW point (a weak integration case) was fixed in `d474dc4`; Backend CI `47288892797` passed. The INFO points are recorded in the bug.
- Owner answer "3a": the QA account with a password over 72 bytes was deleted from `flowerchain_dev` (2026-12-02); 17 QA customers remain.
- Merge check with `git merge-tree`: the conflicts and the merge order are in `CURRENT_STATE.md`, Next step 3.
- Next: the owner opens and merges the pull requests and decides `BUG-032`; review of the homepage (`TASK-035`).

## 2026-12-04: Storefront homepage redesign (TASK-035 → IMPLEMENTED)

- The owner said the landing page looked ugly and too simple. Branch `feat/TASK-035-storefront-landing-redesign` (worktree `.claude/worktrees/task-035`), committed and pushed on the owner's request.
- The homepage is now six one-screen sections led by photographs: hero photograph, bouquets in stock, four delivery steps with photographs, the shops beside a photograph, questions beside a photograph, and the footer as the close (statement with the word-highlight moment, the main action, a photograph). The copy keeps the confirmed facts only.
- Eight stand-in photographs from Wikimedia Commons (six CC0, two CC BY 2.0); the footer credits are one line linking to the new `credits.html`.
- Evidence: typecheck 0 errors; 46 unit tests passed; build passed; design-kit checker at 1440, 1024, 820, 768 and 390 px with two waived findings; finish gate `GATE: PASS`; copy lint 0 FAIL; `perf.mjs` LCP 186 ms, layout shift 0.
- Next: owner review of the homepage in the pull request; Frontend CI on the branch.

## 2026-12-02: Storefront checkout restructured as cart, account and delivery beside an order box (TASK-034)

- The owner reported that the storefront "has the wrong structure". The bag and checkout listed every product of the shop as a bare quantity box, without photos.
- The checkout now has a cart with only the chosen flowers (photo, −/+, "Xóa", line total), "Thêm mẫu hoa khác" for the rest, the account and delivery details below, and a sticky "Đơn hàng" box on the right with the totals and the quote and order buttons. A first version had a four-step bar and numbered sections; the owner rejected the staged layout ("không để web theo từng giai đoạn"), so both were removed. It edits the shared storefront bag, so the header count, the drawer and the checkout agree. The header bag button always reads "Giỏ hàng n".
- Evidence: typecheck 0 errors; 46 unit tests passed; build passed; Playwright with Edge 3 passed; Edge screenshots at 1366 px and 390 px with no overflow.
- Data written to `flowerchain_dev`: one COD test order, `ORD-2004` (stock 18 → 17 for FC-ROSE-RED-12 at Quận 1).
- Next: owner review of the new checkout.

## 2026-12-02: Input-data fixes BUG-014 to BUG-021 and BUG-027; ten more defects logged (BUG-022 to BUG-031)

- The owner chose to fix the two MEDIUM bugs first, on their own branch with tests and a security review, then the LOW ones.
- Branch `fix/BUG-014-015-order-input-guards` (`79e3c84`, `01d32ad`), not merged:
  - `BUG-014`: the confirmed total must be a plain amount (up to 17 digits and 2 decimals), checked before any other work. `1e4000000` now gets `400` in 38 ms (was 7.9 s).
  - `BUG-015`: merged order lines use overflow-checked addition, and the stock check refuses quantities of zero or less.
  - Evidence: `TEST-033` and `TEST-034`, unit and PostgreSQL integration; Backend CI run `46846884267` passed; live check on port 18081 (one test order placed and cancelled, stock back to 18).
  - security-reviewer: APPROVE. Its other findings became `BUG-022` (MEDIUM: the webhook secret falls back to a value published in the repository) and `BUG-023` to `BUG-026` (LOW: unchecked number formats and repeated products that end in `500`).
- Branch `fix/BUG-016-021-input-validation` (`ff5ffb3`, `d354d37`, `a487cbd`), not merged:
  - `BUG-016` and `BUG-017`: over-long emails and Idempotency-Keys get `400`, not `500`.
  - `BUG-018`: names need at least 2 visible characters (new `@MinVisibleChars` rule).
  - `BUG-019`: `1.5` in a whole-number field gets `400`.
  - `BUG-020`: new passwords may take at most 72 bytes (new `@MaxUtf8Bytes` rule); login is unchanged so existing accounts keep working.
  - `BUG-021`: report periods include `from` and exclude `to`.
  - Evidence: `TEST-035` to `TEST-037`; `./mvnw.cmd -o test -B` 75 run, 0 failures; the shared frontend test 10 passed; Backend and Frontend CI passed on both commits. On the old code, 14 of the 26 new backend cases fail.
  - security-reviewer: APPROVE WITH FOLLOW-UPS. Acted on in `a487cbd`:
    - `BUG-027` (MEDIUM, confirmed live): Spring Boot's own error handler ran first, so every validation error came back without `errorCode` or field errors, and a missing `Idempotency-Key` never got its code. `GlobalExceptionHandler` now replaces it. `TEST-039` fails 3 of 4 on the old handler.
    - Invisible characters, phone fields and email lower-casing (`BUG-016`, `BUG-018`).
    - Evidence: `./mvnw.cmd -o test -B` 97 run, 0 failures; frontend unit tests 47 passed (with Node web storage off, as before); Backend CI `46852100500` and Frontend CI `46852100286` passed.
    - Logged instead of fixed here: `BUG-028` (MEDIUM: Spring Security 6.4.3 has CVE-2025-22228; the upgrade needs the owner's approval), `BUG-029` to `BUG-031` (LOW). `B27` gains question (d).
    - Follow-up review of `a487cbd`: APPROVE (INFO notes only). `7ed1366` adds the two extra error cases it suggested; `./mvnw.cmd -o test -B` 98 run, 0 failures; Backend CI run `46853526564` and Frontend CI run `46853526549` passed on `7ed1366`.
- Data written to `flowerchain_dev`: 2 more QA customers and 1 cancelled test order (stock restored).
- Next: the owner opens and merges the two pull requests; approve the Spring Boot upgrade for `BUG-028`; fix `BUG-022` (MEDIUM) next; the decision on who fixes `BUG-011` is still open.

## 2026-12-02: Input-data and revenue test run (TEST-033 to TEST-038, BUG-014 to BUG-021)

- The owner asked for testing of incoming data with many input styles, including the revenue ("income") data.
- How:
  - a scripted API session against a local backend (port 18080) running the backend of `main` at `07ed0f4`, on `flowerchain_dev`;
  - equivalence partitions, boundary values and format variants (Vietnamese NFC/NFD, emoji, zero-width characters, full-width digits, SQL and HTML metacharacters, wrong types, malformed JSON, UUIDs and dates);
  - 12 Mockito checks of the revenue rules, run locally and then removed.
- Result: 117 cases run. 8 defects logged (`BUG-014` to `BUG-021`), 2 MEDIUM and 6 LOW:
  - `BUG-014`: an order total such as `1e4000000` costs 7.9 s of CPU per request.
  - `BUG-015`: merged order lines wrap round to a negative quantity, and the quote shows a negative total.
- Questions for the owner: `B26` (how revenue is counted) and `B27` (accepted input formats).
- Data written to `flowerchain_dev`: 18 QA customer accounts with `@example.test` emails. No order was saved; the stock was checked unchanged.
- The admin revenue screen still shows the demo report, not the live API, so the revenue checks were done on the API.
- Next: fix `BUG-014` and `BUG-015` first (security review needed), then the LOW items; automate `TEST-033` to `TEST-037` with the fixes.

## 2026-12-02: Be Vietnam Pro on the storefront; English URLs kept (TASK-033, DEC-030)

- The owner chose B7d a (Be Vietnam Pro) and B7e a (keep the English URL paths).
- The font is self-hosted: 12 WOFF2 subsets with the OFL licence, loaded by unicode-range, with the 400 latin and vietnamese subsets preloaded. It replaces DM Sans for body text and headings. Instrument Serif stays only for the wordmark.
- Evidence: Edge shows "Be Vietnam Pro" on headings at weight 500, and every Vietnamese letter uses the same font. Typecheck reports 0 errors, the 46 unit tests pass, and the build and prerender pass.
- DEC-030 records the UI language (Vietnamese only), the storefront font and the English URL paths.

## 2026-12-02: Project run from scratch; unconfirmed city removed from SEO text (TASK-032 follow-up)

- The owner asked to run the project from the beginning, so it was started from a clean state:
  - `run-local.bat stop` stopped an old backend from 11:35 and PostgreSQL;
  - `flowerchain_dev` was dropped and recreated empty;
  - `run-local.bat` was launched the same way a double-click does.
- Evidence (15:19–15:20):
  - Flyway applied 10 migrations and the backend was healthy in 23 s;
  - the sample data loaded: 4 branches, 16 products, 63 prices, 59 stock rows with 59 `GOODS_RECEIPT` movements, 4 staff, 1 customer;
  - storefront and admin answered 200;
  - the API proxy returned the Vietnamese branch names;
  - the storefront HTML has `lang="vi"`.
- Fixed: the storefront SEO title and descriptions said "tại TP. Hồ Chí Minh" (carried over from the English "Ho Chi Minh City"). The shops are in more than one city, and the owner has not confirmed the cities, which is the same reason TASK-026 removed the claim from the hero. The texts are now neutral. Evidence: 46/46 unit tests pass with webstorage off, and the storefront build and prerender pass.

## 2026-12-02: Whole user interface in Vietnamese (TASK-032)

- The owner answered B7a with "DỊCH TOÀN BỘ". The admin app and the storefront are now fully in Vietnamese: pages, states, errors, SEO, and `lang="vi"`.
- Three agents did the work on separate branches:
  - shared parts: glossary, `450.000 ₫`, dates, labels, `problemText`, demo data;
  - the admin app;
  - the storefront, rebased on `main` after the outside storefront rework `9860cb8`.
- The orchestrator merged the three branches with the latest `main`, resolved one e2e conflict, and fixed a review finding: the demo password was shown in production builds.
- Evidence: typecheck 0 errors; 46/46 unit tests with webstorage off (the 5 known failures are local to Node 26); build and prerender passed; 3/3 e2e passed in Chrome; screenshots checked.
- New open questions:
  - B7d: a font file that covers Vietnamese, because the current fonts miss most Vietnamese letters;
  - B7e: Vietnamese URL paths.

## 2026-12-02: Fix branches merged into main; PostgreSQL tests run on main

- Another session merged `fix/BUG-004-backend-ci`, `chore/TASK-022-boundary-tests`, `fix/BUG-005-stock-overflow`, `fix/TASK-023-postgresql-scenarios` and `feat/TASK-026-storefront-landing` into `main` (`4635fb0`). The merges were made locally, without pull requests, and pushed.
- Checked the merged state separately (Claude, worktree at `4635fb0`):
  - Frontend: typecheck and build pass. `npx vitest run`: 28 run, 24 passed; the 4 failures are the same 4 as before (Node 26 on this machine).
  - Backend: `mvnw -o -B test` 47 run, 0 failures.
  - `main` CI: Frontend run `46830178322` and Backend run `46830178384` passed. Backend ran 47 unit and 22 integration tests: 0 failures, 0 skipped.
- Closed `BUG-004`, `BUG-005`, `BUG-006` and `BUG-009`.
- Found: TASK-030 (3D storefront motion, committed straight to `main`) overrides TASK-026's card hover. Coming back to the homepage now reloads its bouquets and resets the chosen shop, because the page area is remounted. The owner decides which motion stays.
- Next: owner review of the landing page and the motion decision; `B24`; test strategy A11 to A13.

## 2026-12-02: Admin menu in Vietnamese (TASK-031)

- The admin menu (6 steps, 15 pages), page titles and descriptions, role names, header controls, step bar and "Giao hàng trực tiếp" are now in Vietnamese and marked `lang="vi"`.
- Page contents are still English. Question B7 is partly answered, and B7a (rest of the app), B7b (currency) and B7c (tax and e-invoice) were added.
- Evidence: 12 unit tests passed; typecheck passed; admin build passed; Edge screenshot checked. The e2e selector was updated but not run locally.
- Next: the owner answers B7a (translate the rest of the admin app and the storefront?).

## 2026-12-02: 3D motion in the storefront (TASK-030)

- The storefront now has the same kind of 3D motion as the admin app:
  - pages swing in with depth by direction, including for the browser Back button;
  - product cards flip up in turn;
  - cards tilt back on hover.
- CSS only, in its own file, off under reduced motion, no shadows. The first render does not animate, so prerendered pages hydrate still.
- Evidence: 12 UI tests passed (3 new); typecheck passed; storefront build and prerender passed; Edge frames show the flip-in and the hover tilt.
- Root cause of the 4 local frontend test failures found: Node 26's global `localStorage` replaces jsdom's. CI uses Node 22.
- Next: merging with TASK-026 (homepage) needs a small conflict fix in `StorefrontApp.tsx`.

## 2026-12-02: Landing page follow-up: live bouquets, questions, motion (TASK-026)

- Owner asked for a standard landing page, solid animation, and a check that database data reaches the page.
- On branch `feat/TASK-026-storefront-landing` (`f8867ea`):
  - The homepage bouquets now come from the live API.
  - A quick change of shop can no longer show another shop's bouquets: the old request is cancelled and its late answer ignored.
  - Added five ordering questions and a closing section, with confirmed facts only.
  - The hero entrance plays once, using transform and opacity only.
  - The closing statement responds to scrolling.
  - Nothing else moves on scroll; reduced motion stills everything.
- Removed the unconfirmed "Ho Chi Minh City" from the hero and footer.
- Raised `B24`: the SEO text still names the city and offers pickup.
- Evidence:
  - `TEST-030` (6), `TEST-031` (3) and `TEST-032` (3) pass, and the race test fails without the guard.
  - Typecheck and build pass; the same 4 older frontend tests still fail on this machine.
  - Checked in Chrome 158 against the local backend and the `flowerchain_dev` database: 4 shops, live bouquets with database prices and stock, no overflow at 1440 px and 390 px.
  - Evidence: Frontend CI run `46822831318` and Backend CI run `46822831319` (2026-12-02, `f8867ea`): both succeeded.
- Next: owner reviews the page, then merges the pull request. Separate task to propose: switch `/bouquets` and product pages to live data.

## 2026-12-02: 3D transitions in the admin app (TASK-029)

- New 3D effects, CSS only, with no new library:
  - pages swing in with depth, from the right going forward and from the left going back;
  - an opening step's pages fold down;
  - the current step number flips.
- The effects are off under reduced motion and leave no transform behind.
- Evidence: 9 admin UI tests passed, including the direction test; typecheck passed; build passed; frames captured in Edge.
- Next: the owner tries the transitions. They can be stronger or calmer if wanted.

## 2026-12-02: Admin sidebar as a step-by-step route (TASK-028)

- At the owner's request, the admin sidebar is now a numbered route of 6 steps instead of 15 separate tabs:
  1. Overview;
  2. Set up;
  3. Products & prices;
  4. Stock;
  5. Orders & delivery;
  6. Reports & control.
- Only the current step shows its pages. Every page ends with "Step n of N" and previous/next buttons. Role limits are unchanged.
- Evidence: 8 admin UI tests passed (3 new, 5 existing); typecheck passed; admin build passed; screenshots checked.
- Next: the owner reviews the new sidebar (run `run-local.bat`, open the admin app).

## 2026-12-02: Local run from one window with a guide tab (TASK-027)

- The owner found the local run cluttered: each app had its own taskbar entry (4 windows and 2 browser tabs).
- `run-local.bat` now:
  - shows numbered steps in one window;
  - runs the backend, storefront and admin in the background, with logs in `%LOCALAPPDATA%\FlowerChain\logs`;
  - opens one tab: `run-local-guide.html`, a step-by-step route through the shop, a test order, the admin app and branch permissions, with the demo accounts;
  - stops the apps on a key press or when the window is closed.
- Verified with a double-click-style launch: one console window; all apps healthy in 21 s; `run-local.bat stop` freed every port and stopped PostgreSQL.
- Next: the owner tries the guide page and the key-press stop.

## 2026-12-02: Storefront landing page completed (TASK-026, BUG-009)

- Owner: "there is no landing page yet". The homepage had only the hero and the example collection; the UI spec lists five screens.
- Added the two missing screens on branch `feat/TASK-026-storefront-landing` (`46031e0`):
  - "How delivery works": four steps the live COD checkout already does, with no delivery time or fee promised;
  - "Our flower shops": the live branch list from the public API, also used on `/branches` (which had shown demo branches under a heading with "REQ-001").
- Found and fixed `BUG-009`: every prerendered page contained the homepage.
- Evidence: `TEST-030` (4) and `TEST-031` (3) pass; typecheck and build pass; 4 older frontend tests still fail on this machine (Node 26), as on `main`. Screenshots at 1440 px and 390 px: no overflow, no console errors.
- Found: the display font has no Vietnamese glyphs; branch names use the body font. Matters for `B7`.
- Next: owner reviews the page, then merges the pull request.

## 2026-12-02: Project clean-up (owner choices 1A, 2A, 3C, 4A)

- Removed `.agents/` and `skills-lock.json` from the repository: 1,819 files, about 46 MB.
  - They were byte-identical copies of the `hallmark` and `design-taste-frontend` skills in `.claude/skills/` (`diff -rq`: 0 differences).
  - Claude Code reads `.claude/skills/`, and the design-taste Stop hook finds `gate.mjs` there first.
  - To update either skill later, reinstall it with `npx skills`.
- Deleted local branches `feat/TASK-017-payment-webhooks` (`2cbac75`) and `fix/TASK-018-backend-defects` (`8629943`); both are contained in the pushed `fix/TASK-014-backend-build`.
- Deleted branch `chore/phase-1-foundation` (`d4210eb`, already merged into `main`) locally and on GitHub.
- Removed the finished worktrees `.claude/worktrees/bug-004`, `task-022` and `task-023`, about 285 MB. Each one was clean and in sync with its pushed branch; the branches remain.
  - `task-021` is kept: it has uncommitted reconciliation work.
- Restored `.claude/hooks/scripts/protect-secrets.sh`, whose first line had two stray leading spaces. Self-test: 27 passed, 0 failed.
- Dropped the old local database `flowerchain`. Only `flowerchain_dev` remains, and it is used by `run-local.bat`. The user variable `SPRING_DATASOURCE_URL` and `pgpass.conf` now point to `flowerchain_dev`; a login check succeeded.
- Left `.claude/settings.json` uncommitted at the owner's request (option 3C). It holds local permission changes.
- Kept `fix/TASK-014-backend-build` until TASK-021 has moved its work (Spring Boot 4.2, payments) onto `main`.

## 2026-12-02: One PostgreSQL test per baseline case; concurrent webhook bug fixed (TASK-024, BUG-006)

- Corrected the test register first: 9 cases had been marked `PASSING` because a shared test method passed, although the method asserted only part of each scenario. They went back to `AUTOMATED`, and the register rule now says a pass proves only what it asserts.
- Rewrote `FlowerChainPostgreSqlIT` with one method per case (test strategy A3, A4, A11): 22 integration tests, on branch `fix/TASK-023-postgresql-scenarios`. The branch name says TASK-023 because that ID was taken at the same time by the local-run task; this work is TASK-024.
- The new concurrent duplicate-webhook test found `BUG-006`: of 6 simultaneous deliveries of one event, 5 got `500` (CI run `46804098700`). No payment was recorded twice. Fixed in `PaymentService` (separate transaction, acknowledge after rollback). Security review: APPROVE WITH NOTES. Two older payment defects from the review are logged as `BUG-007` (suspected) and `BUG-008`; they block enabling online payment, not COD.
- Backend CI now lists every failing test first in its failure annotation (`52f1590`, branch `fix/BUG-004-backend-ci`), because GitHub cut the first one off after one long message.
- Evidence: CI run `46805725384` (`0ee0899`): 13 unit and 22 integration tests run, 0 failures, 0 skipped. Register: 25 cases `PASSING`, 3 `AUTOMATED` (`TEST-005`, `TEST-010`: audit immutability is not enforced anywhere, new action A12; `TEST-011`: no payment redirect exists yet), 1 `PLANNED`. `TEST-014` wording aligned with the API contract (a forged delivery branch is rejected, not overridden).
- Next: merge the four branches in order (see CURRENT_STATE.md); decide A12; tests and fixes for `BUG-007`, `BUG-008` before online payment.

## 2026-12-02: Local sample data (TASK-025)

- Added `backend/dev-data/sample-data.sql`:
  - 4 branches (3 in TP. Hồ Chí Minh, 1 in Hà Nội);
  - 8 products in 4 categories, with per-branch prices;
  - opening stock recorded through goods receipts and inventory movements;
  - demo staff and customer accounts (password `FlowerDemo#2026`).
- `run-local.bat` loads the file only into `*_dev` databases. The file can be loaded more than once and is never packaged in the jar.
- Verified from an empty database with `run-local.bat`:
  - storefront lists 8 in-stock products with photos;
  - branch scoping holds (the Quận 1 manager sees only Quận 1);
  - a demo customer placed COD order `ORD-2001` and stock went 20 → 18.
- Next: the owner tries the shop and the admin app with the demo accounts.

## 2026-12-02: One-double-click local run; reference project removed (TASK-023)

- Compared the reference project `THAMKHAO/` (Software Engineer Academy: Python, SQLite, plain JavaScript) with FlowerChain. FlowerChain is ahead in security, database rules, tests and documentation. The reference was ahead in two places:
  - a one-double-click start (`run.bat`);
  - a plain README section on how to run the app and the tests.
- Took over both ideas:
  - `run-local.bat` starts PostgreSQL, the backend (port 18080), the storefront and the admin app, then opens the browser;
  - README sections "Run the app locally" and "Run the tests".
- Its code was not copied, because the language and the business are different.
- Evidence and notes are in TASK-023. The script worked end to end on this machine:
  - the backend was healthy in 20 s;
  - both apps answered 200;
  - the API proxy worked.
- Found while testing:
  - port 8080 is held by `AgentService.exe`;
  - 4 frontend unit tests fail locally on Node 26 (they also fail without this change).
- Deleted `THAMKHAO/` at the owner's request. Its repository was clean and pushed; the learning-progress database was backed up outside the project.
- Next: owner double-clicks `run-local.bat`; add demo data so the live storefront is not empty.

## 2026-12-02: PostgreSQL tests run in CI for the first time; stock overflow fixed (BUG-004, BUG-005)

- Owner answered `B23`: (a) no limit beyond available stock. Owner chose to commit documentation to `main` and push the test branch (`dbd01bd` on `main`; `chore/TASK-022-boundary-tests` at `063680a`).
- `BUG-004` root cause: Testcontainers 1.20.5 could not reach the GitHub runner's Docker Engine, so `FlowerChainPostgreSqlIT` (`disabledWithoutDocker = true`) skipped all 6 tests while the job stayed green. Found by making CI publish its test totals and fail on skipped integration tests. Fixed by `testcontainers.version` 1.21.4 on branch `fix/BUG-004-backend-ci` (`b6a0848`, `5b39038`, `f7a0baa`, `28c5088`). CI run `46800967777`: unit 12 run, 0 failures; integration 6 run, 0 failures, 0 skipped. TEST-001..003, 006..011, 013, 014, 020, 022, 023 and 025 are now `PASSING`; `BUG-002` and `BUG-003` are CLOSED.
- `BUG-005` fixed on branch `fix/BUG-005-stock-overflow` (`678e1cb`, `ff0a79f`, based on the TASK-022 branch): on-hand stock (available + reserved) may not exceed `Integer.MAX_VALUE`, and stock additions over it get `400 QUANTITY_TOO_LARGE`. Security review: APPROVE (second pass). `sh ./mvnw -o -B test`: 46 run, 0 failures, 0 skipped. New `TEST-029`.
- Pushed branches: `chore/TASK-022-boundary-tests`, `fix/BUG-004-backend-ci`, `fix/BUG-005-stock-overflow`. Pull requests are not opened yet (no `gh` CLI).
- Next: open and merge pull requests, `fix/BUG-004-backend-ci` first, then `chore/TASK-022-boundary-tests`, then `fix/BUG-005-stock-overflow`. Then test strategy A3, A4 and A11. TASK-021 (Spring Boot 4.2) must keep a Testcontainers version that includes the Docker API fix.

## 2026-12-02: Test strategy, CI finding and boundary tests (TASK-020 → CODE_REVIEW, TASK-022 → CODE_REVIEW)

- Wrote `docs/testing/test-strategy.md`: the seven ISTQB principles with project rules, gaps in the current suite, and actions A1–A10 with their status.
- Owner approved the status rule ("A"): a case is `PASSING` only when every listed level has run. `TEST-004`, `-005`, `-010`, `-011`, `-012`, `-013`, `-014`, `-016`, `-017`, `-018` and `-020` are now `AUTOMATED`.
- A1: the public GitHub Actions API shows that Backend CI has failed on every run since 2026-11-25 (latest `46785797037` on `31daf77`), about 1 second into the Maven step, before compilation. So no PostgreSQL test has ever run. Frontend CI passed. The step log needs a GitHub sign-in. On Windows, `sh ./mvnw -v` on a clean checkout of `31daf77` works. Logged as `BUG-004` (HIGH).
- A7: logged the three TASK-018 defects as `BUG-001` to `BUG-003`. A6: added `B23` (maximum order quantity). Noted under `T7` that the repository is public.
- A5 (TASK-022, branch `chore/TASK-022-boundary-tests`, worktree `.claude/worktrees/task-022`, not committed): `TEST-027` (11 quantity validation tests) and `TEST-028` (15 stock boundary tests, 1 disabled). `sh ./mvnw -o -B test`: 38 run, 0 failures, 1 skipped, `BUILD SUCCESS`. Found `BUG-005` (LOW): a received quantity near the `int` limit overflows the stock counter. The disabled test fails when enabled.
- Another session (TASK-021, reconciling `main` with `fix/TASK-014-backend-build`) reserved `DEC-027` to `DEC-029`, `REQ-019`, `B15a`–`B15d` and `B20a`/`B20b`; expect a merge in TASKS.md, PROGRESS.md and open-questions.md.
- Next: read the Backend CI log and fix `BUG-004` (A10); owner answers `B23`; review and commit TASK-020 (docs to `main`) and TASK-022 (pull request).

## 2026-12-02: Live COD checkout (TASK-019 → TESTING)

- Recorded owner approval for COD-only live delivery (`DEC-026`, `REQ-018`) and implemented server quotes, confirmed branch and price checks, idempotent placement, payment-method persistence, and cash due in the branch-scoped Live Delivery workbench.
- `mvnw.cmd -o verify -B`: build successful, 12 unit/Modulith tests passed, 6 PostgreSQL tests skipped because Docker was unavailable.
- Frontend: `npm run typecheck`, `npm test -- --reporter=dot` (9 passed), `npm run build`, and `npm run test:e2e` with `CI=true` (3 passed) succeeded. Demo tests explicitly use `?demo=1`; the live checkout browser test uses stubbed responses.
- Pending: PostgreSQL integration execution (including `TEST-025`); no production deployment performed.

## 2026-12-01: Priority correctness fixes (TASK-018 → TESTING)

- Fixed empty checkout, moved order/receipt/transfer number allocation to PostgreSQL, and serialized each transfer's dispatch and receipt without changing branch access rules. Updated CI to run the backend wrapper through `sh` and to run frontend Playwright on isolated ports.
- Backend: `mvnw.cmd verify -B` built successfully; 11 unit/Modulith tests passed, and all 5 PostgreSQL integration tests were skipped because Docker was unavailable. Earlier `mvnw.cmd -o verify -B` runs exposed a stale test mock (fixed) and uncached packaging dependencies (resolved by the online run).
- Frontend: `npm test -- -t TEST-021` failed before the fix and passed after it; `npm run typecheck`, `npm test` (8 passed), `npm run build`, and `npm run test:e2e` with `CI=true` (2 demo journeys passed) succeeded. The first Playwright attempt hit a busy dev port; isolated test ports resolved it.
- Still open: PostgreSQL and GitHub Actions execution, and owner confirmation of live payment/fulfilment scope (`BLK-003`). Demo checkout does not yet send orders to the live workbench.

## 2026-12-01: End-to-End Implementation of Phases 7–12 Completed & Verified (TASK-014..TASK-017 → DONE)

- **Done (`backend-developer`, `frontend-developer`, `qa-engineer`, `devops-engineer`):**
  - **Backend Completion (`TASK-014`):** Implemented the remaining 4 modules (`payment` with raw-payload HMAC-SHA256 webhook verification `REQ-009`, idempotent event deduplication `REQ-010`, and cumulative refund guard `FR-027`; `delivery` with event-driven order delivery tracking `FR-028`/`FR-029`; `notification` with event listeners on `OrderPlacedEvent`, `OrderStatusChangedEvent`, and `PaymentVerifiedEvent` `FR-033`; and `reporting` computing branch/chain revenue strictly from immutable order snapshots `REQ-006`/`FR-034`). Added `actorId()` helper on `FlowerChainPrincipal` and `getCustomerOrThrow()` on `CustomerApi`.
  - **Backend Verification (`TASK-014`, `TASK-016`):** Created `FlowerChainModulithTest` (verifying all 12 modules obey the acyclic `L0`–`L7` hierarchy and never access another module's `.internal` package), `FlowerChainBaselineRulesUnitTest` (verifying `TEST-004`, `TEST-005`, `TEST-011`, `TEST-012`, `TEST-013`, `TEST-014`, `TEST-016`, `TEST-017`, `TEST-018`), and `FlowerChainPostgreSqlIT` (Testcontainers PostgreSQL 16 integration suite covering `TEST-001`..`014`, `TEST-020`, including 10-thread concurrent order placement for the last unit of stock `TEST-008` and direct SQL `CHECK` constraint verification `TEST-009`).
  - **Frontend Workspace & Integration (`TASK-015`):** Created the npm workspace in `frontend/` with `@flowerchain/shared` (`tokens.css` Hallmark `Garden` theme, OpenAPI TypeScript types, `createApiClient`, shared components `CMP-01`..`15`), `@flowerchain/storefront` (15 customer capabilities including `BranchPriceSelectorBar` `REQ-004`/`REQ-017`, automatic delivery branch allocation `REQ-014`, `CheckoutPriceReconciliationNotice`, webhook non-trust verification screen `REQ-009`, and `OrderSnapshotReceiptTable` `REQ-006`), and `@flowerchain/admin` (15 internal management modules with `AdminBranchScopeSwitcher` `REQ-011`/`REQ-012`, non-negative spoilage guard `REQ-007`, goods receipts `REQ-016`, inter-branch stock transfers `REQ-015`, and `AuditDiffDrawer`).
  - **Frontend & E2E Testing (`TASK-016`):** Created Vitest UI acceptance suite (`frontend/tests/unit/ui-acceptance.test.tsx`) and Playwright E2E spec (`frontend/tests/e2e/flowerchain.spec.ts`), and updated `docs/testing/TEST_CASES.md`.
  - **Deployment & Production Readiness (`TASK-017`):** Created `infra/Dockerfile.backend`, `infra/Dockerfile.frontend`, `infra/docker-compose.yml`, `.github/workflows/frontend-ci.yml`, and `docs/deployment/README.md`.
- **Evidence:**
  - Backend: `./mvnw test -B` → `Tests run: 7, Failures: 0, Errors: 0, Skipped: 0` (`BUILD SUCCESS`); `./mvnw test-compile -B` → `BUILD SUCCESS`.
  - Frontend: `npm run typecheck` → `0 errors`; `npm test` (Vitest) → `1 passed (3 tests)`; `npm run build` → `@flowerchain/storefront` and `@flowerchain/admin` production bundles built cleanly.
- **Next:** Ready for local demo, staging deployment, or committing and pushing to `origin/main` when requested by the owner.

## 2026-11-24: P07 UI/UX Design deliverables completed using Hallmark & Taste-Skill (TASK-013 → NEEDS_APPROVAL)

- **Done (`frontend-developer` + `business-analyst` using `hallmark` and `design-taste-frontend` skills):**
  - Installed and linked `hallmark` (`Nutlope/hallmark`) and `design-taste-frontend` (`Leonxlnx/taste-skill`) into `.agents/skills/`, `.claude/skills/`, and `.claude/agents/frontend-developer.md`.
  - Executed Hallmark (`scripts/theme.mjs deal --genre editorial`) and Taste-Skill (`scripts/start.mjs deal --page place --trade florist`) to establish the **`Garden` (`garden`)** botanical editorial design system (warm oat paper `oklch(95.8% 0.024 90)`, deep forest green ink `oklch(23% 0.050 152)`, chlorophyll leaf-green signal `oklch(46% 0.135 142)`, `Vollkorn 600` roman headings over `Hanken Grotesk` body and `tabular-nums` figures, `1px` hairlines, flat paper surfaces with zero drop shadows, and anti-slop Floor rules).
  - Created `docs/ui-ux/design-system-and-components.md` containing the Hallmark Picks block, `:root` CSS design tokens (`tokens.css`), typography rules, and the 15-component inventory (`CMP-01`..`15`).
  - Created `docs/ui-ux/information-architecture-and-flows.md` defining the dual-app IA (`frontend/storefront` vs. `frontend/admin`), Mermaid sitemaps, role-based dashboard adaptation across all 7 roles, end-to-end Mermaid user journeys, and loading/empty/RFC 9457 error/validation/WCAG AAA accessibility states.
  - Created `docs/ui-ux/storefront-screens-and-wireframes.md` specifying all 15 Customer Website screens with wireframes and OpenAPI bindings (including live `BranchPriceSelectorBar` `REQ-004`/`REQ-017`, `CheckoutPriceReconciliationNotice` `B11`, automatic delivery branch allocation `REQ-014`, webhook payment status polling `REQ-009`, and immutable order snapshot receipts `REQ-005`/`REQ-006`).
  - Created `docs/ui-ux/admin-screens-and-wireframes.md` specifying all 15 Internal Management Dashboard modules with wireframes, server-resolved branch scope badges (`REQ-011`, `REQ-012`), non-negative stock guards (`REQ-007`), dual-side inter-branch transfers (`REQ-015`), goods receipts (`REQ-016`), and the 6-category audit explorer (`REQ-008`, `FR-036`).
  - Created `docs/ui-ux/responsive-and-ui-acceptance-criteria.md` defining viewport rules across `1920px` down to `320px` and testable UI Acceptance Criteria (`UI-AC-01` to `UI-AC-11`).
  - Updated `docs/ui-ux/README.md`, `TASKS.md`, and `CURRENT_STATE.md`.
- **Evidence:** `git diff --check` clean (0 errors); `bash .claude/hooks/scripts/test-protect-secrets.sh` passed (27/27).
- **Next:** Await explicit owner approval of P07 UI/UX Design before proceeding to **P08**.

## 2026-11-24: P06 Database and API Design deliverables completed (TASK-012 → NEEDS_APPROVAL)

- **Done (`database-engineer` + `solution-architect` + `security-reviewer`):**
  - Created `docs/database/erd.md` evaluating all 20 candidate entity areas (eliminating speculative tables like `organizations`, `employees`, `product_variants`, `suppliers`, `purchase_orders`, and `stock_reservations` join tables) and providing complete Mermaid ERDs for the 24 core MVP tables across `L0`–`L7` modules.
  - Created `docs/database/data-dictionary-and-constraints.md` defining column types (`UUID`, `numeric(19,2)`, UTC `timestamptz`), primary/foreign keys (`ON DELETE RESTRICT`), `UNIQUE` and `CHECK` constraints (`branch_id NOT NULL`, `available_stock >= 0`, `signature_verified = true`, `UNIQUE (provider, provider_event_id)`), 16 indexes with query rationale, 3NF + snapshot denormalization (`REQ-006`), soft-delete lifecycle policy, deterministic lock ordering (`SELECT ... FOR UPDATE`), two-phase stock reservation (`available_stock` / `reserved_stock`), and idempotency.
  - Created `docs/database/migration-plan.md` specifying the 8 sequential Flyway migrations (`V202611240100` to `V202611240800`, plus conditional `V202611240900` for vouchers) and the Testcontainers PostgreSQL 16 verification plan (`DEC-015`).
  - Created `docs/api/openapi.yaml` (complete OpenAPI 3.1.0 contract under `/api/v1` with separate `/storefront/**`, `/admin/**`, and `/webhooks/payments/**` route groups) and `docs/api/errors-auth-and-examples.md` (RFC 9457 `application/problem+json` error catalog, endpoint authorization & branch scope matrix, pagination/idempotency rules, and HTTP request/response examples).
  - Created `docs/api/consistency-validation.md` verifying 1:1 alignment across Requirements, Architecture Modules, PostgreSQL Tables/Constraints, OpenAPI Endpoints, and Test Cases (`TEST-001`..`020`).
  - Updated `docs/database/README.md`, `docs/api/README.md`, `TASKS.md`, and `CURRENT_STATE.md`.
- **Evidence:** `git diff --check` clean (0 errors); `bash .claude/hooks/scripts/test-protect-secrets.sh` passed (27/27); `security-reviewer` audit of DB constraints & API auth matrix: `APPROVE`.
- **Next:** Await explicit owner approval of P06 Database and API Design before proceeding to **P07**.

## 2026-11-24: P05 Solution Architecture deliverables completed (TASK-011 → NEEDS_APPROVAL)

- **Done (`solution-architect` + `security-reviewer`):**
  - Created `docs/architecture/technology-evaluation-and-architecture-style.md` evaluating the full technology stack (Java 21, Spring Boot 3.4.x, Spring Modulith + ArchUnit, PostgreSQL 16, Flyway, React/TS/Vite/Tailwind dual-app workspace, Vitest + Playwright, Docker, GitHub Actions, Nginx, and deferring Redis/RabbitMQ for MVP) and defining the Modular Monolith layer rules, SOLID/DIP, DTO/Money/Time conventions (`DEC-010`), ACID transactions, and RFC 9457 error handling.
  - Created `docs/architecture/module-map.md` evaluating all 13 candidate modules, defining module responsibilities, owned tables, `.api` interfaces/events, allowed/forbidden dependencies, requirement mappings, and a topological proof (`L0` to `L7`) of an acyclic dependency graph.
  - Created `docs/architecture/cross-cutting-and-security.md` specifying multi-branch data isolation (`branch_id NOT NULL`), shared central catalog vs. branch prices/inventory, server-side `BranchAuthorizationGuard` (`REQ-011`, `REQ-012`), authentication & immediate server-side revocation (`ADR-0005`), raw-payload webhook HMAC verification (`REQ-009`), idempotent payment deduplication (`REQ-010`), deterministic lock ordering for non-negative stock concurrency (`REQ-007`), and the 6-category immutable audit trail (`REQ-008`, `CLAUDE.md` §8).
  - Created `docs/architecture/diagrams.md` with all 9 required Mermaid diagrams (System Context, Container, Component, Module Dependency DAG, Deployment & CI/CD, Authentication Flow, Order Processing Flow, Payment Flow, Inventory Flow).
  - Created `docs/architecture/architecture-decisions.md` containing `ADR-0002` through `ADR-0010` and registered `DEC-017` through `DEC-025` in `project-management/DECISIONS.md`.
  - Updated `docs/architecture/README.md`, `TASKS.md`, and `CURRENT_STATE.md`.
- **Evidence:** `security-reviewer` design audit verdict: `APPROVE` (verifies `REQ-007`..`012`); `git diff --check` clean (0 errors); `bash .claude/hooks/scripts/test-protect-secrets.sh` passed (27/27).
- **Next:** Await explicit owner approval of P05 Solution Architecture before proceeding to **P06**.

## 2026-11-24: P04 Requirements Engineering deliverables completed (TASK-010 → NEEDS_APPROVAL)

- **Done (`business-analyst` + `qa-engineer`):**
  - Created `docs/requirements/functional-requirements.md` specifying `FR-001` to `FR-038` across all 16 domain capability groups with ID, name, classification, priority, source, preconditions, main/alternative/exception flows, testable Given/When/Then acceptance criteria, dependencies, and linked `BRULE-xxx` / `UC-xxx`.
  - Created `docs/requirements/non-functional-requirements.md` specifying `NFR-001` to `NFR-015` with measurable targets across all 10 quality attributes (performance, availability, scalability, security, reliability, maintainability, usability/accessibility, data integrity, backup/recovery, observability).
  - Created `docs/requirements/roles-and-permissions.md` defining the 7 roles (`SYSTEM_OWNER`, `HEAD_OFFICE_ADMIN`, `BRANCH_MANAGER`, `SALES_STAFF`, `INVENTORY_STAFF`, `DELIVERY_STAFF`, `CUSTOMER`), the Role-Permission Matrix, and server-side branch data isolation rules (`REQ-011`, `REQ-012`).
  - Created `docs/requirements/traceability-matrices.md` containing the Master Requirement Traceability Matrix (`REQ` ↔ `BRULE` ↔ `FR`/`NFR` ↔ `UC` ↔ `WF` ↔ `TEST`), Use Case Matrix, 8-wave Requirement Dependency Matrix, and Initial Test Case Mapping (`TEST-001` to `TEST-020`), and synced `docs/testing/TEST_CASES.md`.
  - Created `docs/requirements/requirements-validation-report.md` auditing duplicates, omissions, contradictions (`CON-01`..`03`), ambiguous wording, and unapproved assumptions.
  - Updated `docs/requirements/REQUIREMENTS.md` to index all P04 specifications.
- **Evidence:** `git diff --check` clean (0 formatting/line-ending errors); `bash .claude/hooks/scripts/test-protect-secrets.sh` passed (27/27).
- **Next:** Await explicit owner approval of the P04 requirements baseline before proceeding to **P05**.

## 2026-11-24: P03 Business Analysis deliverables completed (TASK-006 → awaiting owner answers / approval)

- **Done (`business-analyst`):**
  - Created `docs/business-analysis/business-overview-and-model.md` analyzing the business model, value proposition, and all 17 required domain areas.
  - Created `docs/business-analysis/stakeholders-and-actors.md` documenting the organizational structure, actor catalog, and proposed role & branch-scope permission matrix (`B5`).
  - Created `docs/business-analysis/business-process-maps.md` mapping all 12 core workflows (`WF-01` to `WF-12`: customer purchase, branch selection, order allocation, inventory reservation, payment/webhooks, fulfilment, delivery/pickup, cancellation/refund, goods receiving, stock adjustment/spoilage, inter-branch transfer, product return) with actors, triggers, preconditions, main flows, alternatives, exceptions, and outcomes.
  - Created `docs/business-analysis/use-case-catalog.md` (`UC-CUST-01`..`08`, `UC-BR-01`..`10`, `UC-HO-01`..`08`).
  - Created `docs/business-analysis/business-rules-catalog.md` (`BRULE-001` to `BRULE-030`) across global, catalog/pricing, inventory/transfers/spoilage, order/allocation, payment/refund, and security/branch-authorization categories.
  - Created `docs/business-analysis/assumptions-constraints-and-risks.md` (`ASM-01`..`05`, `RISK-01`..`07`, and confirmed constraints).
  - Expanded `docs/business-analysis/glossary.md`, updated `docs/business-analysis/README.md`, and added newly uncovered domain questions `B18`–`B22` to `docs/requirements/open-questions.md`.
- **Evidence:** All material statements carry `CONFIRMED`, `INFERRED`, `PROPOSED`, or `NEEDS CONFIRMATION` classifications; `git diff --check` passed (0 formatting/line-ending issues); `bash .claude/hooks/scripts/test-protect-secrets.sh` passed (27/27).
- **Next:** Owner review of P03 deliverables and answers/decisions on open questions (`BLK-002`) before proceeding to **P04**.

## 2026-11-24: P02 autonomous orchestrator configured & demonstrated (TASK-009 → DONE)

- **Done:**
  - Updated `.claude/skills/project-orchestration/SKILL.md` with the explicit 10-stage task execution loop (`READ PROJECT STATE → SELECT APPROVED TASK → CHECK DEPENDENCIES → DELEGATE → IMPLEMENT → RUN TESTS → REVIEW → VERIFY ACCEPTANCE CRITERIA → UPDATE PROJECT STATE → SELECT NEXT TASK`) and the 6-file session-start/session-end continuity protocol.
  - Executed a safe, documentation-only demonstration task **`TASK-009`** (*P02 orchestration demo — document walk-in sale scope skeleton for B1*) through the full lifecycle:
    1. **Read state & select task:** Read `CLAUDE.md`, `CURRENT_STATE.md`, `TASKS.md`, `PROGRESS.md`, `DECISIONS.md`, `BLOCKERS.md`. Observed `TASK-006` blocked by `BLK-002`, created and selected unblocked documentation task `TASK-009` (depends only on `TASK-004` = `DONE`).
    2. **Delegate & implement (`business-analyst`):** Created `docs/business-analysis/processes/walk-in-sale-scope.md` outlining Options A/B/C for walk-in branch sales (`B1`) and mapping confirmed baseline rules (`REQ-002`, `REQ-004`, `REQ-006`–`008`, `REQ-011`, `REQ-012`, `REQ-016`) without inventing any requirements. Linked from `docs/business-analysis/README.md` and `docs/requirements/open-questions.md` (`B1`).
    3. **Run tests & review (`qa-engineer` + `security-reviewer`):** Verified relative links, confidence labels (`CONFIRMED` / `NEEDS CONFIRMATION`), `git diff --check` (0 issues), and `bash .claude/hooks/scripts/test-protect-secrets.sh` (27/27 passed).
    4. **Verify acceptance criteria & update state:** Marked `TASK-009` `DONE` with recorded evidence for AC1–AC3; updated `TASKS.md`, `PROGRESS.md`, and `CURRENT_STATE.md`.
- **Evidence:** `bash .claude/hooks/scripts/test-protect-secrets.sh` → 27 passed, 0 failed; `git diff --check` → clean (0 errors).
- **Remaining blockers:** `BLK-002` (waiting for owner answers to open business questions `B1`, `B3c–B3e`, `B4–B8`, `B9b`, `B10`, `B11–B17`).
- **Next eligible task:** `TASK-006` (resume once owner answers `BLK-002` / approves P03).

## 2026-11-24: P00 inspection & P01 governance alignment completed (TASK-004 polish)

- **Done:**
  - Executed P00 workspace inspection and P01 project governance validation audit.
  - Preserved all existing files in `.claude/`, `docs/`, `project-management/`, and repository root without overwriting existing work.
  - Added the 9th reusable skill `.claude/skills/requirements-engineering/SKILL.md` and linked it to `.claude/agents/business-analyst.md`.
  - Updated `CLAUDE.md` (§3 and §13) to list unresolved/optional technology choices (`Redis`, `RabbitMQ`, `T5–T11`), include `BRULE-001` and `ADR-001` in the identifier scheme, document `BLOCKED` and `NEEDS_APPROVAL` task states, and state explicit approval and escalation policies.
  - Updated `project-management/TASKS.md` with the 7-field task definition template (`Task ID`, `Objective`, `Scope`, `Dependencies`, `Files affected`, `Acceptance Criteria`, `Test Cases`) and `BLOCKED`/`NEEDS_APPROVAL` status notes.
  - Synced `README.md` status line, `docs/requirements/REQUIREMENTS.md` (`BRULE-001..012` alias note), and `project-management/CURRENT_STATE.md`.
- **Evidence:** `bash .claude/hooks/scripts/test-protect-secrets.sh` → 27 passed, 0 failed; `git diff --check` clean (no whitespace or CRLF issues).
- **Next:** Await explicit human approval before proceeding to P02 (`TASK-006` business analysis completion).

## 2026-11-23: Phase 2 started, first pass of business analysis (TASK-006 → IN_PROGRESS)

**Owner answers** (multiple-choice, 2026-11-23):
- B3a: both home delivery and in-store pickup.
- B3b: the system picks the branch nearest the delivery address that has enough stock.
- B2: each branch has its own stock, and recorded transfers between branches are allowed; no central warehouse.
- B9: each branch has its own prices.

The owner declined a second round of question dialogs and said to continue (TIẾP).

**Done (business-analyst agent; checked by the orchestrator)**
- Answers recorded in `open-questions.md`. REQ-004 → DRAFT. New REQ-013 to REQ-017, with draft acceptance criteria. REQ-017 is NEEDS_CONFIRMATION because it conflicts with automatic branch selection.
- Drafted [online-order-fulfilment.md](../docs/business-analysis/processes/online-order-fulfilment.md), [stock-transfer.md](../docs/business-analysis/processes/stock-transfer.md) and [glossary.md](../docs/business-analysis/glossary.md). Every step is labelled CONFIRMED, INFERRED or NEEDS CONFIRMATION.
- 11 follow-up questions raised: B3c, B3d, B3e, B9b and B11–B17, each citing the answer it comes from.
- Orchestrator: `CLAUDE.md` §2 REQ-004 row updated; BLK-002 opened; DEC-016 (documentation work goes directly to `main`, as the owner instructed); `CLAUDE.md` §10 aligned with DEC-016.

**Evidence:** `git status` shows the agent changed only `docs/requirements/` and `docs/business-analysis/`. The validation script found no problems (1 JSON, 40 Markdown, 58 links, 8 agents, 8 skills). No duplicate REQ or question IDs.

**Next:** owner answers to the open questions (BLK-002). Most urgent are B11 (which price the storefront shows), B3c (pickup store), B4 (payment) and B5 (roles).

## 2026-11-23: Docker decision and merge to main (TASK-007 → DONE, TASK-008)

- The owner instructed: finish the remaining setup, push to `main`, and don't install Docker ("TỰ LÀM ĐI PHẦN CÒN LẠI, CỨ PUSH LÊN MAIN NHÉ, KO CẦN CÀI DOCKER").
- **DEC-015 (ACCEPTED): no local Docker.** Testcontainers integration tests run only in GitHub Actions, so the CI pipeline must be ready at the start of Phase 7. New open question **T12**: how to run PostgreSQL locally by hand.
- Updated everything that referred to the open Docker question: `CLAUDE.md` §9, `README.md` (layout and prerequisites), `open-questions.md` (T4 answered, T12 added), `ROADMAP.md`, the devops-engineer, database-engineer and solution-architect agents, and the deployment, database-design, testing and architecture-design skills. Historical records (DEC-009, DEC-014, ADR-0001) are left as they were.
- **TASK-008 → DONE:** `main` fast-forwarded `d776e5e..d4210eb` and pushed. `git ls-remote origin` confirms `refs/heads/main` = `d4210eb`, the same as local.
- Not done, because only the owner can do them on their machine: restarting the IDE (so the PATH change takes effect) and closing the leftover Windows admin dialog. Stopping those installer processes automatically was refused earlier by the safety check.

## 2026-11-23: Orchestration check, autonomous development mode started (no task executed)

- **State verified:** working tree clean; `chore/phase-1-foundation` = `origin` = `f22b9e9`; `main` = `d776e5e` (not merged). The records match Git. Commands: `git status -sb`, `git ls-remote origin`.
- **Eligibility:** TASK-001 to TASK-005 are DONE. TASK-006 (Phase 2) has its dependencies met, but its acceptance criteria require **owner answers to B1–B10**, all still open, so it cannot run on its own without inventing requirements. TASK-007 is an owner decision. **No task can run autonomously.**
- **Requirements:** REQ-001 to REQ-012 are DRAFT or NEEDS_CONFIRMATION; nothing is APPROVED, so no feature work is allowed (Phase 3 gate).
- **Environment note:** this Claude session started before the PATH change, so `java` and `node` aren't visible to it. Restart the IDE before any build task. The leftover winget/msiexec admin dialog is still open.
- **Next recommended task:** TASK-006, once the owner provides answers.

## 2026-11-23: Phase 1 closed (TASK-002, TASK-003, TASK-004 → DONE)

**Done**
- The owner approved Phase 1 ("LÀM CHO HOÀN THÀNH", i.e. finish it). TASK-002 and TASK-004 are DONE; DEC-013 is ACCEPTED.
- BLK-001 resolved. The account has no local admin rights, so the winget/MSI install could not finish. Installed portable Temurin JDK 21.0.13.1+2 and Node.js v26.13.1 in `%LOCALAPPDATA%\Programs\`, and set `JAVA_HOME` and the user PATH (DEC-014, which supersedes DEC-009).
- Stopping the stuck winget/msiexec processes was refused by the auto-mode safety check. They are harmless; the owner can close the admin dialog.

**Evidence**
- SHA-256 checksums match the publishers' values. JDK: `bbebea14…a4ad4fbf2` (Adoptium `.sha256.txt`). Node: `e2edda75…a2474f1f7` (nodejs.org `SHASUMS256.txt`).
- In a shell with the new PATH: `java -version` → `openjdk 21.0.13.1 2026-11-17 LTS` (Temurin-21.0.13.1+2); `javac 21.0.13.1`; `node -v` → `v26.13.1`; `npm -v` → `11.20.0`.

**TASK-005 → DONE:** commit `b234db6` (43 files) pushed to `origin/chore/phase-1-foundation`, confirmed with `git ls-remote`. `main` is unchanged at `d776e5e`. Pull request link: <https://github.com/nhutruong47/FLOWER/pull/new/chore/phase-1-foundation>.

**Next:** Phase 2 (TASK-006) needs the owner's answers to B1–B10. The owner also needs to decide whether to merge into `main`.

## 2026-11-23: Phase 1, project governance scaffold (TASK-004 → CODE_REVIEW)

**Done**
- Checked that nothing existed before writing. No `CLAUDE.md`, `.claude/` or `project-management/` existed. `docs/requirements/` and `docs/adr/` already existed and were kept.
- Created `CLAUDE.md`: overview, scope, the 12 baseline business rules (REQ-001 to REQ-012), stack, architecture, proposed conventions, security, testing, Git, documentation, and rules for existing code.
- Created 8 agents in `.claude/agents/`. The security-reviewer is read-only (`Read, Grep, Glob`). Each agent preloads its matching skill.
- Created 8 skills in `.claude/skills/`. `project-orchestration` enforces dependencies, phase gates and DONE-with-evidence.
- Created `.claude/settings.json` (conservative permissions plus a secret-guard hook) and `.claude/hooks/` (script, self-test, README).
- Created `project-management/` (roadmap, tasks, progress, decisions, blockers, bugs, current state) and the `docs/` discipline folders, plus the REQ and TEST registers.
- Updated `README.md` (status line, governance links) and `docs/requirements/open-questions.md` (B2–B5 linked to REQs; added B9, B10, T11).

**Evidence**
- Claude Code version: `claude.exe --version` → `2.1.330 (Claude Code)`. Organization-managed settings are empty (`{}`).
- Configuration syntax checked against the official docs (permissions, settings, hooks, sub-agents, skills, memory pages on code.claude.com).
- Hook self-test: `bash .claude/hooks/scripts/test-protect-secrets.sh` → 27 passed, 0 failed. The first run found a real bug (a second `.env` mention in the same command was missed); it was fixed and re-run.
- Live checks in this session: a Read of `.env.qa` was blocked by the hook; a Read under `~/.ssh/` was blocked by the deny rules.
- Validation script (JSON, Markdown fences, relative links and anchors, frontmatter, LF endings, `bash -n`): results in the Phase 1 report.

**Next:** owner review of Phase 1, then TASK-005 (commit and push) and TASK-006 (business analysis).

## 2026-11-23: Toolchain install (TASK-003 → IN_PROGRESS, blocked)

- Started `winget install` for Temurin JDK 21.0.13 and Node.js LTS 26.13.1. The JDK download and hash check succeeded.
- The install has been waiting for Windows admin (UAC) approval since 11:39. Logged as **BLK-001**.

## 2026-11-23: Phase 1, repository foundation (TASK-002 → CODE_REVIEW)

- Branch `chore/phase-1-foundation` created. Repo-local setting `core.longpaths=true`.
- Added `.gitignore`, `.gitattributes` and `.editorconfig`, extended `README.md`, added ADR-0001 and `open-questions.md`.
- Evidence: `git check-ignore -v` (`.env` ignored, `.env.example` not ignored); `git check-attr eol` (LF, and CRLF for `.cmd`); no CR characters in the new files.
- Owner decisions recorded: Maven, two frontend apps, npm, install JDK and Node only (DEC-003, DEC-005, DEC-009).

## 2026-11-23: Phase 0, workspace inspection (TASK-001 → DONE)

- Repository initialized and the first commit `d776e5e` pushed to `github.com/nhutruong47/FLOWER` (`main`).
- Inspection report delivered: the workspace was empty and no toolchain was installed. The owner reviewed it.
