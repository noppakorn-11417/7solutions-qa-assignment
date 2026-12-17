import { expect, type Locator, type Page } from '@playwright/test';
import { parseAmount } from '../support/amount';
import { BasePage } from './base.page';
import { MessageDialog, OptionModal } from './components/option.modal';

export interface OrderSummary {
  /** "เติมนกแคช ... แคช" line of the summary. */
  nokCash: number;
  /** "ราคา" */
  price: number;
  /** "รวมทั้งหมด" */
  total: number;
  /** "ยอดชำระเงิน" in the summary. */
  payable: number;
  /** "ยอดชำระเงิน" box next to the bank account. */
  payableInTransferBox: number;
}

export interface SlipFile {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

/**
 * /payment - payment page of a NokCash top-up (bank transfer + slip).
 * Tests must never click `confirmPaymentButton`: it would send a real payment claim.
 */
export class PaymentPage extends BasePage {
  protected readonly path = '/payment';

  readonly steps: Locator;
  readonly bankAccountName: Locator;
  readonly bankAccountNumber: Locator;
  readonly copyAccountNumberButton: Locator;
  readonly transferBox: Locator;
  readonly summaryDetailsToggle: Locator;
  readonly summaryNokCash: Locator;
  readonly summaryPrice: Locator;
  readonly summaryTotal: Locator;
  readonly summaryPayable: Locator;
  readonly cancelTransactionButton: Locator;
  /** "ต้องการยกเลิกการทำรายการ?": cancel = "ยกเลิก" (after a 6-second countdown), confirm = "อยู่ต่อ". */
  readonly cancelDialog: OptionModal;
  readonly slipFileInput: Locator;
  readonly slipUploadButton: Locator;
  readonly slipPreview: Locator;
  readonly removeSlipButton: Locator;
  readonly confirmPaymentButton: Locator;
  readonly fileErrorDialog: MessageDialog;
  /** "ตัวอย่างรูปสลิป" guidance shown when the attached image has no payment QR code. */
  readonly slipExampleDialog: Locator;

  constructor(page: Page) {
    super(page);
    this.steps = page.getByText(/^(เติมนกแคช|ชำระเงิน|สำเร็จ)$/);
    this.bankAccountName = page.getByTestId('bank-account');
    this.bankAccountNumber = page.getByTestId('bank-account-no');
    this.copyAccountNumberButton = page.getByTestId('bank-detail-copy-bank-account-button');
    this.transferBox = page.getByTestId('payment-section-container');
    this.summaryDetailsToggle = page.getByTestId('payment-summary-info-view-more');
    this.summaryNokCash = page.getByTestId('nokcash-amount');
    this.summaryPrice = page.getByTestId('sub-total');
    this.summaryTotal = page.getByTestId('total-price');
    this.summaryPayable = page.getByTestId('remaining-amount');
    this.cancelTransactionButton = page.getByRole('button', { name: 'ยกเลิกการทำรายการ' });
    this.cancelDialog = new OptionModal(page.getByTestId('modal-cancel-qr-payment'));
    this.slipFileInput = page.getByTestId('slip-payment');
    this.slipUploadButton = page.getByTestId('slip-attachment-slip-upload-image-label');
    this.slipPreview = page.getByTestId('slip-attachment-slip-preview');
    this.removeSlipButton = page.getByTestId('remove-image-button');
    this.confirmPaymentButton = page.getByTestId('payment-submit-button');
    this.fileErrorDialog = new MessageDialog(page.getByTestId('dialog-modal'));
    this.slipExampleDialog = page.getByTestId('image-modal').filter({ hasText: 'ตัวอย่างรูปสลิป' });
  }

  /**
   * Opens the payment page the way the top-up page does (/payment?orderType=POINT&amount=...) and waits for
   * the client-rendered order summary, so the page is usable. Member only.
   */
  async openForTopUp(amount: string): Promise<void> {
    await this.page.goto(`${this.path}?orderType=POINT&amount=${encodeURIComponent(amount)}`);
    await expect(this.summaryDetailsToggle).toBeVisible();
  }

  async showSummaryDetails(): Promise<void> {
    if ((await this.summaryDetailsToggle.innerText()).trim() === 'รายละเอียด') {
      await this.summaryDetailsToggle.click();
    }
    await expect(this.summaryDetailsToggle).toHaveText('ปิดรายละเอียด');
  }

  async orderSummary(): Promise<OrderSummary> {
    await this.showSummaryDetails();
    const transferText = await this.transferBox.innerText();
    return {
      nokCash: parseAmount(await this.summaryNokCash.innerText()),
      price: parseAmount(await this.summaryPrice.innerText()),
      total: parseAmount(await this.summaryTotal.innerText()),
      payable: parseAmount(await this.summaryPayable.innerText()),
      payableInTransferBox: parseAmount(transferText.slice(transferText.indexOf('ยอดชำระเงิน'))),
    };
  }

  async attachSlip(file: SlipFile): Promise<void> {
    await this.slipFileInput.setInputFiles(file);
  }

  /** "ยกเลิกการทำรายการ" -> wait for the countdown -> "ยกเลิก"; lands back on the top-up page. */
  async cancelTransaction(): Promise<void> {
    await this.cancelTransactionButton.click();
    await expect(this.cancelDialog.cancelButton).toHaveText('ยกเลิก', { timeout: 15_000 });
    await this.cancelDialog.cancelButton.click();
    await this.page.waitForURL(/\/nok-cash$/);
  }
}
