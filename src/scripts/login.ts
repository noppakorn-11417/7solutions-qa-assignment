/**
 * One-time manual login: `npm run auth`.
 *
 * LINE Login (OAuth, QR / e-mail + password, possible 2FA) must not be automated, so a real Chrome window
 * opens and the tester logs in by hand, then opens "เติมนกแคช". The script only watches the window (it never
 * navigates the tester's tabs). When a tab shows /nok-cash without the "please log in" dialog for two checks
 * in a row, the session (cookies + localStorage) is exported to .auth/user.json for the automated tests.
 * The window uses a persistent profile (.auth/chrome-profile), so a login survives a closed window.
 */
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium, type Page } from '@playwright/test';
import { LOGIN_REQUIRED_TEXT } from '../pages/components/login-required.modal';
import { AUTH_DIR, BASE_URL, MEMBER_STATE, chromeLaunchOptions, hideWebdriverFlag, isCloudflareChallenge } from '../support/site';

const WAIT_MINUTES = Number(process.env.LOGIN_WAIT_MINUTES ?? 30);
const PROFILE_DIR = path.join(AUTH_DIR, 'chrome-profile');

async function showsTopUpPage(page: Page): Promise<boolean> {
  const url = page.url();
  if (!url.startsWith(BASE_URL) || new URL(url).pathname !== '/nok-cash') return false;
  if (await isCloudflareChallenge(page)) return false;
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
  return !(await page.getByText(LOGIN_REQUIRED_TEXT).isVisible());
}

async function main(): Promise<void> {
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  const context = await chromium.launchPersistentContext(PROFILE_DIR, {
    ...chromeLaunchOptions,
    args: [...(chromeLaunchOptions.args ?? []), '--start-maximized'],
    headless: false,
    locale: 'th-TH',
    // Use the real window size: a fixed viewport taller than the screen hides the sticky
    // "accept terms" bar of the registration page.
    viewport: null,
  });
  await context.addInitScript(hideWebdriverFlag);
  const first = context.pages()[0] ?? (await context.newPage());
  await first.goto(`${BASE_URL}/nok-cash`, { waitUntil: 'domcontentloaded' });
  console.log(`Log in with LINE, then open "เติมนกแคช". Waiting up to ${WAIT_MINUTES} min...`);

  const lastUrls = new Map<Page, string>();
  let confirmations = 0;
  const deadline = Date.now() + WAIT_MINUTES * 60_000;
  while (Date.now() < deadline) {
    await sleep(3_000);
    const pages = context.pages();
    if (pages.length === 0) break; // window closed by the tester
    let topUpVisible = false;
    for (const page of pages) {
      const url = page.url();
      if (lastUrls.get(page) !== url) console.log(`  tester is on: ${url.slice(0, 120)}`);
      lastUrls.set(page, url);
      if (await showsTopUpPage(page).catch(() => false)) {
        topUpVisible = true;
        if (++confirmations >= 2) {
          await context.storageState({ path: MEMBER_STATE });
          console.log(`LOGGED_IN - session saved to ${MEMBER_STATE}`);
          await context.close();
          return;
        }
      }
    }
    if (!topUpVisible) confirmations = 0;
  }
  console.log('TIMEOUT - no logged-in /nok-cash page seen; the Chrome profile keeps any login for the next run.');
  await context.close().catch(() => undefined);
  process.exitCode = 1;
}

void main();
