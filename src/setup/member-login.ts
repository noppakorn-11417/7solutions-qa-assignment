/**
 * Logs the member in with LINE once and saves the session (cookies + localStorage) to .auth/user.json.
 * Every member test reuses that file and global setup refreshes its tokens before each run, so this runs
 * again only when the session has expired.
 *
 * - LINE_EMAIL and LINE_PASSWORD set (.env or environment): the script opens LINE Login from the top-up page
 *   and fills in the e-mail form.
 * - Not set: the tester logs in by hand in the window (QR code or e-mail), then opens "เติมนกแคช".
 *
 * Two-factor authentication: when LINE does not know the browser yet, it shows a code that has to be typed into
 * the LINE app on the phone. The script prints what LINE shows and waits for the person. The browser profile
 * (.auth/chrome-profile) is kept, so LINE trusts it afterwards and does not ask again.
 */
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium, type BrowserContext, type Page } from '@playwright/test';
import { LOGIN_REQUIRED_TEXT, LoginRequiredModal } from '../pages/components/login-required.modal';
import { LineLoginPage } from '../pages/line-login.page';
import {
  AUTH_DIR,
  BASE_URL,
  MEMBER_STATE,
  chromeLaunchOptions,
  hideWebdriverFlag,
  isCloudflareChallenge,
  waitForCloudflare,
} from '../support/site';

const WAIT_MINUTES = Number(process.env.LOGIN_WAIT_MINUTES || 10);
const PROFILE_DIR = path.join(AUTH_DIR, 'chrome-profile');

interface LineCredentials {
  email: string;
  password: string;
}

export function lineCredentials(): LineCredentials | undefined {
  const email = process.env.LINE_EMAIL?.trim();
  const password = process.env.LINE_PASSWORD;
  return email && password ? { email, password } : undefined;
}

async function showsTopUpPage(page: Page): Promise<boolean> {
  const url = page.url();
  if (!url.startsWith(BASE_URL) || new URL(url).pathname !== '/nok-cash') return false;
  if (await isCloudflareChallenge(page)) return false;
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
  return !(await page.getByText(LOGIN_REQUIRED_TEXT).isVisible());
}

/** Login with LINE_EMAIL / LINE_PASSWORD. `step()` runs on every poll; each action happens once. */
class AutoLogin {
  private readonly line: LineLoginPage;
  private loginOpened = false;
  private submitted = false;
  private reopened = false;
  private lastView = '';

  constructor(
    private readonly page: Page,
    private readonly credentials: LineCredentials,
  ) {
    this.line = new LineLoginPage(page);
  }

  /** Top-up page → "please log in" dialog → "ตกลง". Nothing to do when the profile is still logged in. */
  async start(): Promise<void> {
    await waitForCloudflare(this.page);
    const loginRequired = new LoginRequiredModal(this.page);
    if (await loginRequired.message.waitFor({ timeout: 15_000 }).then(() => true, () => false)) {
      await loginRequired.confirmButton.click();
      this.loginOpened = true;
    }
  }

  async step(): Promise<void> {
    if (this.line.isOpen()) {
      await this.page.waitForLoadState('load');
      if (!this.submitted && (await this.line.emailInput.isVisible())) {
        this.lastView = viewShape(await this.line.text());
        await this.line.logIn(this.credentials.email, this.credentials.password);
        this.submitted = true;
        console.log(`  LINE: e-mail and password of ${this.credentials.email} submitted`);
      } else {
        await this.reportLineStep();
      }
      return;
    }
    const url = new URL(this.page.url());
    if (this.loginOpened && !this.reopened && url.origin === new URL(BASE_URL).origin && url.pathname !== '/nok-cash') {
      // Back on the site after LINE: once its callback has settled, open the top-up page to confirm the login.
      await this.page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
      this.reopened = true;
      await this.page.goto(`${BASE_URL}/nok-cash`, { waitUntil: 'domcontentloaded' });
    }
  }

  /** Prints each new LINE screen that needs the person: the 2FA code, an error, or a step without the e-mail form. */
  private async reportLineStep(): Promise<void> {
    const view = await this.line.text();
    const shape = viewShape(view);
    if (shape === this.lastView) return;
    this.lastView = shape;
    console.log(`  LINE shows: ${view.slice(0, 300)}`);
    if (!this.submitted) {
      console.log('  -> Finish this LINE step in the window. Waiting...');
    } else if (await this.line.emailInput.isVisible()) {
      console.log('  -> LINE did not accept the login (wrong e-mail/password, or a captcha to type): fix .env, or finish in the window.');
    } else {
      console.log('  -> 2FA: type the code shown in the window into the LINE app on your phone. Waiting...');
    }
  }
}

/** Digits are ignored, so a countdown on the same screen is not reported as a new step. */
function viewShape(text: string): string {
  return text.replace(/\d/g, '#');
}

/** Waits until a tab shows /nok-cash logged in (two polls in a row). False on timeout or a closed window. */
async function waitForLogin(context: BrowserContext, auto: AutoLogin | undefined): Promise<boolean> {
  const lastUrls = new Map<Page, string>();
  let confirmations = 0;
  const deadline = Date.now() + WAIT_MINUTES * 60_000;
  while (Date.now() < deadline) {
    await sleep(2_000);
    const pages = context.pages();
    if (pages.length === 0) return false;
    // A step that hits a navigation in progress is simply retried on the next poll.
    await auto?.step().catch(() => undefined);
    let topUpVisible = false;
    for (const page of pages) {
      const url = page.url();
      if (lastUrls.get(page) !== url) {
        // Origin and path only: LINE's redirect back carries a one-time code in the query.
        const { origin, pathname } = new URL(url);
        console.log(`  browser is on: ${origin === 'null' ? url : origin + pathname}`);
      }
      lastUrls.set(page, url);
      if (await showsTopUpPage(page).catch(() => false)) {
        topUpVisible = true;
        if (++confirmations >= 2) return true;
      }
    }
    if (!topUpVisible) confirmations = 0;
  }
  return false;
}

/** Opens a browser window, logs in with LINE and saves the session. Returns false when it did not succeed. */
export async function logInMember(): Promise<boolean> {
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  const credentials = lineCredentials();
  const context = await chromium.launchPersistentContext(PROFILE_DIR, {
    ...chromeLaunchOptions,
    args: [...(chromeLaunchOptions.args ?? []), '--start-maximized'],
    headless: false,
    locale: 'th-TH',
    // Use the real window size: a fixed viewport taller than the screen hides the sticky
    // "accept terms" bar of the registration page.
    viewport: null,
  });
  try {
    await context.addInitScript(hideWebdriverFlag);
    const page = context.pages()[0] ?? (await context.newPage());
    await page.goto(`${BASE_URL}/nok-cash`, { waitUntil: 'domcontentloaded' });
    let auto: AutoLogin | undefined;
    if (credentials) {
      auto = new AutoLogin(page, credentials);
      await auto.start();
      console.log(`[login] Logging in with LINE as ${credentials.email}. Waiting up to ${WAIT_MINUTES} min, 2FA included...`);
    } else {
      console.log(`[login] Log in with LINE in the window, then open "เติมนกแคช". Waiting up to ${WAIT_MINUTES} min...`);
    }
    if (!(await waitForLogin(context, auto))) {
      console.log('[login] Not logged in (timeout or window closed). The browser profile keeps any login for the next try.');
      return false;
    }
    await context.storageState({ path: MEMBER_STATE });
    console.log(`[login] LOGGED_IN - session saved to ${MEMBER_STATE}`);
    return true;
  } finally {
    await context.close().catch(() => undefined);
  }
}
