import type { Locator, Page } from '@playwright/test';

/**
 * LINE Login (access.line.me), opened by "ตกลง" in the site's "please log in" dialog.
 * Only the e-mail form is automated: QR code login and the 2FA code need the phone.
 */
export class LineLoginPage {
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly loginButton: Locator;

  constructor(private readonly page: Page) {
    this.emailInput = page.locator('input[name="tid"]');
    this.passwordInput = page.locator('input[name="tpasswd"]');
    this.loginButton = page.locator('button[type="submit"]');
  }

  isOpen(): boolean {
    return this.page.url().startsWith('https://access.line.me/');
  }

  async logIn(email: string, password: string): Promise<void> {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.loginButton.click();
  }

  /** What LINE shows right now (verification code, error, consent), on one line. */
  async text(): Promise<string> {
    return (await this.page.locator('body').innerText()).replace(/\s+/g, ' ').trim();
  }
}
