import fs from 'node:fs';
import path from 'node:path';
import type { Browser, LaunchOptions, Page } from '@playwright/test';

// Optional local settings such as LINE_EMAIL / LINE_PASSWORD (see .env.example). Real environment variables win.
const ENV_FILE = path.resolve(__dirname, '../../.env');
if (fs.existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

/** ลอตเตอรี่พลัส.com (punycode). Override with BASE_URL to test another environment. */
export const BASE_URL = process.env.BASE_URL || 'https://xn--m3ca1athe9asc7b2b6iqe.com';

export const AUTH_DIR = path.resolve(__dirname, '../../.auth');
/** Cloudflare clearance only (anonymous visitor). */
export const GUEST_STATE = path.join(AUTH_DIR, 'guest.json');
/** Cloudflare clearance + LINE login session, saved once by global setup or `npm run auth`. */
export const MEMBER_STATE = path.join(AUTH_DIR, 'user.json');
/** Written by global setup, read by fixtures. */
export const SESSION_STATUS = path.join(AUTH_DIR, 'status.json');

export type MemberSession = 'valid' | 'missing' | 'expired';
export interface SessionStatus {
  userAgent: string;
  member: MemberSession;
}

/**
 * The site is behind Cloudflare bot protection: a headless browser gets a Turnstile challenge.
 * A headed browser without the automation flags passes it, and the issued cf_clearance cookie can then be
 * reused by headless runs as long as the User-Agent is the same. The browser is Playwright's bundled Chromium
 * (`npx playwright install --no-shell chromium`), so nothing else has to be installed on the machine.
 * Channel 'chromium' runs headless tests in the full browser: the default headless shell reports the full version
 * in its User-Agent (Chrome/160.0.8195.19 instead of Chrome/160.0.0.0), and Cloudflare then rejects the cookie.
 */
export const chromeLaunchOptions: LaunchOptions = {
  channel: 'chromium',
  args: ['--disable-blink-features=AutomationControlled'],
  ignoreDefaultArgs: ['--enable-automation'],
};

export function hideWebdriverFlag(): void {
  Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
}

/** Every Cloudflare challenge page defines window._cf_chl_opt; the title varies ("Just a moment...", "Checking your Browser…"). */
export async function isCloudflareChallenge(page: Page): Promise<boolean> {
  // An evaluation that fails because the page is navigating counts as "not passed yet": callers check again.
  return page.evaluate(() => '_cf_chl_opt' in window).catch(() => true);
}

export async function waitForCloudflare(page: Page, timeoutMs = 45_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (await isCloudflareChallenge(page)) {
    if (Date.now() > deadline) return false;
    await page.waitForTimeout(1_000);
  }
  return true;
}

/** User-Agent of the headed browser, used by headless runs so the cf_clearance cookie stays valid. */
export async function headedUserAgent(browser: Browser): Promise<string> {
  const context = await browser.newContext();
  const ua = await (await context.newPage()).evaluate(() => navigator.userAgent);
  await context.close();
  return ua.replace('HeadlessChrome', 'Chrome');
}

export function readSessionStatus(): SessionStatus {
  return JSON.parse(fs.readFileSync(SESSION_STATUS, 'utf8')) as SessionStatus;
}
