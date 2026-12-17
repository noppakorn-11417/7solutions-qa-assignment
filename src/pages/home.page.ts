import type { Locator, Page } from '@playwright/test';
import { BasePage } from './base.page';

export class HomePage extends BasePage {
  protected readonly path = '/';
  /** "เติมนกแคช" entry in the services (นกมอร์) section - the NokCash banner of the assignment. */
  readonly nokCashEntry: Locator;

  constructor(page: Page) {
    super(page);
    this.nokCashEntry = page.getByTestId('nok-more-nok-cash-icon');
  }

  async openNokCash(): Promise<void> {
    await this.nokCashEntry.click();
  }
}
