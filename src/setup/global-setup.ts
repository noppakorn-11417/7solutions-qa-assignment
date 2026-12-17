/**
 * Runs once before the tests:
 * 1. Makes sure there is a valid Cloudflare clearance for anonymous runs (.auth/guest.json).
 * 2. Checks whether the LINE member session (.auth/user.json) is still logged in. When it is missing or expired and
 *    LINE_EMAIL / LINE_PASSWORD are set, logs in again (member-login.ts; waits for the 2FA code on the phone).
 * 3. Writes .auth/status.json, which the fixtures use to pick the User-Agent and to skip member tests
 *    with a clear reason when there is no valid session.
 *
 * A headless browser cannot pass the Cloudflare challenge itself, so when the clearance is missing or
 * expired a browser window opens for a few seconds to renew it.
 */
import fs from 'node:fs';
import { chromium, type Browser } from '@playwright/test';
import {
  AUTH_DIR,
  BASE_URL,
  GUEST_STATE,
  MEMBER_STATE,
  SESSION_STATUS,
  chromeLaunchOptions,
  headedUserAgent,
  hideWebdriverFlag,
  waitForCloudflare,
  type MemberSession,
  type SessionStatus,
} from '../support/site';
import { LOGIN_REQUIRED_TEXT } from '../pages/components/login-required.modal';
import { lineCredentials, logInMember } from './member-login';

type Probe = 'ok' | 'challenge' | 'logged-out';

/**
 * Opens `path` with the stored session. For the member check the page may refresh the short-lived
 * access token, so the possibly refreshed session is written back for the tests.
 */
async function probe(browser: Browser, statePath: string, userAgent: string, path: string): Promise<Probe> {
  const context = await browser.newContext({ storageState: statePath, userAgent, locale: 'th-TH' });
  await context.addInitScript(hideWebdriverFlag);
  try {
    const page = await context.newPage();
    await page.goto(`${BASE_URL}${path}`, { waitUntil: 'domcontentloaded' });
    if (!(await waitForCloudflare(page, 15_000))) return 'challenge';
    if (path !== '/nok-cash') return 'ok';
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await page.waitForTimeout(2_000);
    if (await page.getByText(LOGIN_REQUIRED_TEXT).isVisible()) return 'logged-out';
    await context.storageState({ path: statePath });
    return 'ok';
  } finally {
    await context.close();
  }
}

/** Opens a headed browser to pass the Cloudflare challenge and stores the new cf_clearance cookie. */
async function renewClearance(statePath: string): Promise<void> {
  const browser = await chromium.launch({ ...chromeLaunchOptions, headless: false });
  try {
    const context = await browser.newContext({
      storageState: fs.existsSync(statePath) ? statePath : undefined,
      locale: 'th-TH',
    });
    await context.addInitScript(hideWebdriverFlag);
    const page = await context.newPage();
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    if (!(await waitForCloudflare(page, 60_000))) {
      throw new Error('Cloudflare challenge was not passed in the browser window; open the site manually once and retry.');
    }
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await context.storageState({ path: statePath });
  } finally {
    await browser.close();
  }
}

/** Checks the saved member session; logs in again with LINE_EMAIL / LINE_PASSWORD when it is missing or expired. */
async function memberSession(browser: Browser, userAgent: string): Promise<MemberSession> {
  if (fs.existsSync(MEMBER_STATE)) {
    let result = await probe(browser, MEMBER_STATE, userAgent, '/nok-cash');
    if (result === 'challenge') {
      await renewClearance(MEMBER_STATE);
      result = await probe(browser, MEMBER_STATE, userAgent, '/nok-cash');
    }
    if (result === 'ok') return 'valid';
  }
  if (lineCredentials() && (await logInMember())) {
    return (await probe(browser, MEMBER_STATE, userAgent, '/nok-cash')) === 'ok' ? 'valid' : 'expired';
  }
  return fs.existsSync(MEMBER_STATE) ? 'expired' : 'missing';
}

export default async function globalSetup(): Promise<void> {
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  if (process.env.MEMBER_STATE_JSON) fs.writeFileSync(MEMBER_STATE, process.env.MEMBER_STATE_JSON); // CI secret

  const browser = await chromium.launch({ ...chromeLaunchOptions, headless: true });
  try {
    const userAgent = await headedUserAgent(browser);

    if (!fs.existsSync(GUEST_STATE) || (await probe(browser, GUEST_STATE, userAgent, '/')) !== 'ok') {
      await renewClearance(GUEST_STATE);
    }

    const member = await memberSession(browser, userAgent);
    const status: SessionStatus = { userAgent, member };
    fs.writeFileSync(SESSION_STATUS, JSON.stringify(status, null, 2));
    if (member !== 'valid') {
      console.warn(
        `[setup] Member session is ${member}: member tests will be skipped. Set LINE_EMAIL and LINE_PASSWORD in .env, or run "npm run auth".`,
      );
    }
  } finally {
    await browser.close();
  }
}
