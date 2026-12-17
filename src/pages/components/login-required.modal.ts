import type { Locator, Page } from '@playwright/test';
import { OptionModal } from './option.modal';

export const LOGIN_REQUIRED_TEXT = 'กรุณาล็อกอินเพื่อเข้าใช้งาน';

/**
 * "Please log in" dialog shown when a guest opens a member-only feature. The homepage renders it as
 * `global-modal`; member-only pages opened by URL render the same dialog as `option-modal`.
 */
export class LoginRequiredModal extends OptionModal {
  readonly message: Locator;

  constructor(private readonly page: Page) {
    super(page.locator('[data-testid="global-modal"], [data-testid="option-modal"]').filter({ hasText: LOGIN_REQUIRED_TEXT }));
    this.message = this.root.getByText(LOGIN_REQUIRED_TEXT);
  }

  async cancel(): Promise<void> {
    await this.cancelButton.click();
  }

  /** Confirms and waits for the redirect to LINE Login. */
  async goToLineLogin(): Promise<void> {
    await this.confirmButton.click();
    await this.page.waitForURL(/access\.line\.me\/oauth2\/.+\/login/);
  }
}
