# 7Solutions QA Automation Assignment: NokCash top-up on ลอตเตอรี่พลัส.com

| Part | Deliverable |
|---|---|
| 1. TwoSum (LeetCode) | [`leetcode/two_sum.py`](leetcode/two_sum.py): hash map of value → index, then one loop over the numbers, O(n) time and O(n) space |
| 2. Scenario design and methodology | [`docs/NokCash_Test_Scenarios.xlsx`](docs/NokCash_Test_Scenarios.xlsx) |
| 3. Automated testing (Page Object Model) | This repository: Playwright + TypeScript |

## Part 2: scenario design (summary)

The flow under test: **Homepage → "เติมนกแคช" → NokCash top-up page → Payment page (order summary)**.

- **47 scenarios** cover the flow: 6 for the entry step, 23 for the top-up page and 18 for the payment page. The 21
  high-priority ones form the minimum regression set.
- **Techniques:**
  - use case / flow testing
  - state transition (dialogs, countdown, field formatting)
  - equivalence partitioning (amount classes, quick amounts, slip file types)
  - boundary value analysis (0 / 0.01, decimals, 20-digit amount, 5,000,000 vs 5,000,001 bytes)
  - decision tables (button state, back button × amount, age rule)
  - error guessing (deep links without login, URL tampering)
- **Automation coverage:** 42 scenarios are automated (49 test runs). 5 stay manual: real payment, a member under 20,
  transaction history, double click, and 3-decimal URL.

The workbook has three sheets:

- **Overview:** flow, methodology, estimation, and the rules discovered on the live site
- **Test Scenarios:** steps, expected result, and status of the last run
- **Defects:** what the run found

## Part 3: automation

### Stack and structure

```
run-tests.sh             one command: install, run every test, open the report
.env.example             LINE e-mail and password for the member tests (copy to .env)
src/
  pages/                 Page Object Model
    base.page.ts         base class + handler that closes random pop-ups (promo, cookie bar)
    home.page.ts         homepage: "เติมนกแคช" entry
    nokcash-topup.page.ts  /nok-cash: amount field, quick amounts, leave dialog, submit
    payment.page.ts      /payment: order summary, bank account, cancel, slip upload
    line-login.page.ts   LINE Login e-mail form (access.line.me)
    components/          shared dialogs (login required, option modal, message dialog)
  fixtures/test.ts       injects page objects; picks guest/member session and User-Agent
  data/nokcash.data.ts   data-driven test data (equivalence classes, boundaries, summary cases)
  support/               site config, amount parsing/formatting, slip file builders
  setup/global-setup.ts  Cloudflare clearance + member session check before the run; logs in again when needed
  setup/member-login.ts  LINE login with the .env account, waits for the 2FA code, saves the session
  scripts/login.ts       `npm run auth`: the same login on demand
tests/
  nokcash-entry.guest.spec.ts    NC-01..05  (no account needed)
  nokcash-topup.member.spec.ts   NC-06..27
  nokcash-payment.member.spec.ts NC-30..47
```

- Tests contain only intent and assertions. Every selector lives in a page object, and page objects are injected by
  fixtures (`test({ topUpPage, paymentPage }) => …`).
- Test titles start with the scenario ID from the workbook.

### Run it

The only requirement is **Node.js 20.12+** (tested on Node 26). On macOS or Linux (Windows: Git Bash):

```bash
git clone https://github.com/noppakorn-11417/7solutions-qa-assignment.git
cd 7solutions-qa-assignment
./run-tests.sh
```

The script installs the npm packages and Playwright's Chromium (first run only), runs every test and opens the HTML
report. Extra arguments go to Playwright, e.g. `./run-tests.sh --project=guest`.

- **Guest tests (5)** need nothing.
- **Member tests (44)** need a LINE account that is registered on the site. Put it in `.env` (the script creates
  the file from `.env.example`), or type it when the script asks. Without an account they are skipped, and the reason
  is printed.
- A browser window opens for a few seconds before the tests: that is the Cloudflare check (see below).

#### LINE login: once, then the session is reused

1. Global setup finds no valid member session and opens a browser window. It clicks "ตกลง" in the "please log in"
   dialog and fills in the LINE e-mail and password.
2. **2FA:** the first time LINE sees this browser, it shows a code. Type it into the LINE app on your phone. The
   terminal prints what LINE shows and waits (`LOGIN_WAIT_MINUTES`, default 10). If LINE asks for a captcha instead,
   type it in the window.
3. The session is saved to `.auth/user.json` (git-ignored). Every member test reuses it, and global setup refreshes
   its tokens before each run. The browser profile is kept as well, so LINE does not ask for the code again.

Without the script:

```bash
npm ci
npx playwright install --no-shell chromium
cp .env.example .env  # then fill in LINE_EMAIL and LINE_PASSWORD
npm test              # all tests, headless; logs in first when needed
npm run test:guest    # only the tests that need no account
npm run auth          # log in now; without .env credentials, log in by hand (QR code works too)
npm run report        # HTML report (traces, screenshots and videos of failures)
```

Last full run (17 Dec 2026, Playwright's Chromium 160): **49 passed in 2 minutes** (5 guest and 44 member tests). 4 of them are the known bugs
below; Playwright's list reporter marks those with ✘ but counts them as passed.

### Two obstacles on the real site, and how they are handled

1. **Cloudflare bot protection.**
   - Headless browsers get a Turnstile challenge. A headed browser without automation flags passes it.
   - `global-setup.ts` opens a browser window for a few seconds only when the stored `cf_clearance` cookie is missing
     or expired.
   - Tests then run headless with the same cookie and the same User-Agent.
2. **LINE Login (OAuth, e-mail + password, 2FA on the phone).**
   - The e-mail form is filled in from `.env`. The 2FA code can only be confirmed on the phone, so the run waits for
     the person instead of trying to get around it.
   - After one login, the session in `.auth/user.json` is reused, as described above.
   - In CI, put the file content in a `MEMBER_STATE_JSON` secret.

### Safe on production

- No test pays or creates an order. The order exists only after a slip is confirmed, and
  `paymentPage.confirmPaymentButton` is never clicked.
- Slip tests use generated files: a PDF, and PNGs of exactly 5,000,000 and 5,000,001 bytes. They only exercise the
  browser-side checks.
- Member tests run in one worker, because they share one real account.

### Known bugs are executable

Tests for confirmed bugs assert the **correct** behaviour and are marked `test.fail(...)` with the bug ID. They show as
expected failures today. When a bug is fixed, the test starts passing, Playwright reports it as unexpected, and the
annotation has to be removed.

| ID | Bug | Scenario |
|---|---|---|
| BUG-01 | A 20-digit amount is silently changed (`12345678901234567890` → `12,345,678,901,234,567,000.00`) | NC-20 |
| BUG-02 | Payment page shows a payable **negative** order from the URL (`amount=-100`) | NC-43 |
| BUG-03 | Payment page shows a payable **0.00** order from the URL (`amount=0`) | NC-44 |
| BUG-04 | Payment page renders blank amounts for `amount=abc` | NC-45 |

Questions for the business: no minimum top-up (0.01 baht is accepted), and the URL accepts 3 decimals and rounds them.
