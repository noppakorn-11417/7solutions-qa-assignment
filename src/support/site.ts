import fs from 'node:fs';
import path from 'node:path';
import type { Browser, LaunchOptions, Page } from '@playwright/test';

/** ลอตเตอรี่พลัส.com (punycode). Override with BASE_URL to test another environment. */
export const BASE_URL = process.env.BASE_URL ?? 'https://xn--m3ca1athe9asc7b2b6iqe.com';

export const AUTH_DIR = path.resolve(__dirname, '../../.auth');
/** Cloudflare clearance only (anonymous visitor). */
export const GUEST_STATE = path.join(AUTH_DIR, 'guest.json');
/** Cloudflare clearance + LINE login session, captured once with `npm run auth`. */
export const MEMBER_STATE = path.join(AUTH_DIR, 'user.json');
/** Written by global setup, read by fixtures. */
export const SESSION_STATUS = path.join(AUTH_DIR, 'status.json');

export type MemberSession = 'valid' | 'missing' | 'expired';
export interface SessionStatus {
  userAgent: string;
  member: MemberSession;
}

/**
 * The site is behind Cloudflare bot protection: plain headless Chromium gets a Turnstile challenge.
 * Real Chrome without the automation flags passes it, and the issued cf_clearance cookie can then be
 * reused by headless Chrome as long as the User-Agent is the same.
 */
export const chromeLaunchOptions: LaunchOptions = {
  channel: 'chrome',
  args: ['--disable-blink-features=AutomationControlled'],
  ignoreDefaultArgs: ['--enable-automation'],
};

export function hideWebdriverFlag(): void {
  Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
}

export async function isCloudflareChallenge(page: Page): Promise<boolean> {
  return /just a moment|รอสักครู่/i.test(await page.title());
}

export async function waitForCloudflare(page: Page, timeoutMs = 45_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (await isCloudflareChallenge(page)) {
    if (Date.now() > deadline) return false;
    await page.waitForTimeout(1_000);
  }
  return true;
}

/** User-Agent of headed Chrome, used by headless runs so the cf_clearance cookie stays valid. */
export async function headedUserAgent(browser: Browser): Promise<string> {
  const context = await browser.newContext();
  const ua = await (await context.newPage()).evaluate(() => navigator.userAgent);
  await context.close();
  return ua.replace('HeadlessChrome', 'Chrome');
}

export function readSessionStatus(): SessionStatus {
  return JSON.parse(fs.readFileSync(SESSION_STATUS, 'utf8')) as SessionStatus;
}
