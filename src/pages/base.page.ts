import type { Page } from '@playwright/test';

export abstract class BasePage {
  protected abstract readonly path: string;

  constructor(protected readonly page: Page) {}

  async open(): Promise<void> {
    await this.page.goto(this.path);
  }
}

/**
 * Pop-ups that appear at random moments (app-download promotion, cookie consent) are closed automatically
 * before any action they would block, so page objects and tests never deal with them.
 * The promotion can open while the cookie bar is being accepted and then intercepts that click, so each
 * click is short and the pair is retried; the action re-triggers the handler if anything is still open.
 * The slip example dialog has no close (x) button and stays part of the tested flow.
 */
export async function closeRandomOverlays(page: Page): Promise<void> {
  const promoClose = page.getByTestId('image-modal').getByTestId('close-button');
  const acceptCookies = page.getByRole('button', { name: 'ยอมรับทั้งหมด', exact: true });
  await page.addLocatorHandler(
    promoClose.or(acceptCookies).first(),
    async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        for (const overlay of [promoClose, acceptCookies]) {
          if (await overlay.isVisible()) await overlay.click({ timeout: 2_000 }).catch(() => undefined);
        }
        if (!(await promoClose.isVisible()) && !(await acceptCookies.isVisible())) return;
      }
    },
    { noWaitAfter: true },
  );
}
