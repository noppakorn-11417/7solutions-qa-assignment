import { expect, type Locator, type Page } from '@playwright/test';
import { parseAmount } from '../support/amount';
import { BasePage } from './base.page';
import { OptionModal } from './components/option.modal';

/** /nok-cash - NokCash top-up page (member only). */
export class NokCashTopUpPage extends BasePage {
  protected readonly path = '/nok-cash';
  static readonly QUICK_AMOUNTS = [105, 210, 315, 420, 525, 1050, 2000, 5000] as const;

  readonly backButton: Locator;
  readonly balance: Locator;
  readonly amountLabel: Locator;
  readonly amountInput: Locator;
  readonly clearAmountButton: Locator;
  readonly quickAmountButtons: Locator;
  readonly paymentTotal: Locator;
  readonly topUpButton: Locator;
  readonly termsSection: Locator;
  /** "ยังไม่บันทึกข้อมูล" dialog shown when leaving with an amount entered. */
  readonly leaveDialog: OptionModal;

  constructor(page: Page) {
    super(page);
    this.backButton = page.getByRole('button', { name: '< เติมนกแคช', exact: true });
    this.balance = page.getByTestId('nok-cash-balance-amount');
    this.amountLabel = page.getByText('จำนวนที่ต้องการเติม');
    this.amountInput = page.getByTestId('nok-cash-amount-input');
    this.clearAmountButton = page.getByTestId('nok-cash-clear-input-button');
    this.quickAmountButtons = page.locator('[data-testid^="add-"][data-testid$="-bath"]');
    this.paymentTotal = page.getByTestId('total-amount').first();
    this.topUpButton = page.getByTestId('nok-cash-top-up-button');
    this.termsSection = page.getByTestId('nok-point-terms-conditions');
    this.leaveDialog = new OptionModal(page.getByTestId('global-modal').filter({ hasText: 'ยังไม่บันทึกข้อมูล' }));
  }

  /** Opens the page and waits for the wallet balance: the form is rendered client-side, so it is then usable. */
  async open(): Promise<void> {
    await super.open();
    await expect(this.balance).toHaveText(/แคช$/);
  }

  quickAmountButton(amount: number): Locator {
    return this.page.getByTestId(`add-${amount}-bath`);
  }

  /** Types key by key like a user, so the field's per-keystroke filter applies. */
  async typeAmount(text: string): Promise<void> {
    await this.amountInput.click();
    await this.amountInput.pressSequentially(text);
  }

  async addQuickAmount(amount: number): Promise<void> {
    await this.quickAmountButton(amount).click();
  }

  async leaveAmountField(): Promise<void> {
    await this.amountInput.blur();
  }

  async paymentTotalValue(): Promise<number> {
    return parseAmount(await this.paymentTotal.innerText());
  }

  /** Clicks "เติมนกแคช" and waits for the payment page. */
  async topUp(): Promise<void> {
    await this.topUpButton.click();
    await this.page.waitForURL(/\/payment\?/);
  }
}
