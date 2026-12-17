import { COMPANY_BANK_ACCOUNT, ORDER_SUMMARY_CASES, SLIP_MAX_BYTES, TAMPERED_PAYMENT_AMOUNTS } from '../src/data/nokcash.data';
import { expect, test } from '../src/fixtures/test';
import { formatAmount } from '../src/support/amount';
import { pdfFile, pngOfSize } from '../src/support/files';
import { BASE_URL } from '../src/support/site';

// No test in this file pays: the order is only created after a slip is confirmed, and
// `confirmPaymentButton` is never clicked.

test.describe('Payment page - order summary of a NokCash top-up', () => {
  for (const { id, name, typed, quick, expected } of ORDER_SUMMARY_CASES) {
    test(`${id} order summary matches the top-up amount: ${name} @smoke`, async ({ topUpPage, paymentPage }) => {
      await topUpPage.open();
      if (typed) await topUpPage.typeAmount(typed);
      for (const amount of quick) await topUpPage.addQuickAmount(amount);
      await topUpPage.topUp();

      await paymentPage.showSummaryDetails();
      const shown = formatAmount(expected);
      await expect(paymentPage.summaryNokCash).toHaveText(shown);
      await expect(paymentPage.summaryPrice).toHaveText(shown);
      await expect(paymentPage.summaryTotal).toHaveText(shown);
      expect(await paymentPage.orderSummary()).toEqual({
        nokCash: expected,
        price: expected,
        total: expected,
        payable: expected,
        payableInTransferBox: expected,
      });
    });
  }

  test('NC-35 summary details can be collapsed and expanded', async ({ paymentPage }) => {
    await paymentPage.openForTopUp('105.00');
    await expect(paymentPage.summaryDetailsToggle).toHaveText('รายละเอียด');

    await paymentPage.summaryDetailsToggle.click();
    await expect(paymentPage.summaryDetailsToggle).toHaveText('ปิดรายละเอียด');
    await paymentPage.summaryDetailsToggle.click();
    await expect(paymentPage.summaryDetailsToggle).toHaveText('รายละเอียด');
  });

  test('NC-47 the order summary stays the same after reloading the payment page', async ({ page, topUpPage, paymentPage }) => {
    await topUpPage.open();
    await topUpPage.addQuickAmount(2000);
    await topUpPage.topUp();
    const before = await paymentPage.orderSummary();

    await page.reload();

    expect(await paymentPage.orderSummary()).toEqual(before);
  });
});

test.describe('Payment page - bank transfer and cancel', () => {
  test.beforeEach(async ({ paymentPage }) => {
    await paymentPage.openForTopUp('105.00'); // the URL the top-up page opens (NC-27)
  });

  test('NC-36 shows the company bank account and copies its number', async ({ page, context, paymentPage }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);

    await expect(paymentPage.bankAccountName).toHaveText(COMPANY_BANK_ACCOUNT.name);
    await expect(paymentPage.bankAccountNumber).toHaveText(COMPANY_BANK_ACCOUNT.number);
    await paymentPage.copyAccountNumberButton.click();

    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(COMPANY_BANK_ACCOUNT.copied);
  });

  test('NC-37 cancel asks for confirmation behind a countdown; "อยู่ต่อ" stays on the payment page', async ({ page, paymentPage }) => {
    await paymentPage.cancelTransactionButton.click();

    await expect(paymentPage.cancelDialog.root).toContainText('ต้องการยกเลิกการทำรายการ?');
    await expect(paymentPage.cancelDialog.cancelButton).toHaveText(/^[1-6] วินาที$/);
    await expect(paymentPage.cancelDialog.cancelButton).toBeDisabled();
    await expect(paymentPage.cancelDialog.cancelButton).toHaveText('ยกเลิก', { timeout: 15_000 });
    await expect(paymentPage.cancelDialog.cancelButton).toBeEnabled();

    await paymentPage.cancelDialog.confirmButton.click();
    await expect(paymentPage.cancelDialog.root).toBeHidden();
    await expect(page).toHaveURL(/\/payment\?orderType=POINT&amount=105\.00$/);
  });

  test('NC-38 confirming the cancel returns to an empty top-up page', async ({ page, paymentPage, topUpPage }) => {
    await paymentPage.cancelTransaction();

    await expect(page).toHaveURL(`${BASE_URL}/nok-cash`);
    await expect(topUpPage.amountInput).toHaveValue('');
  });
});

test.describe('Payment page - slip attachment (never submitted)', () => {
  test.beforeEach(async ({ paymentPage }) => {
    await paymentPage.openForTopUp('105.00');
  });

  test('NC-39 a file other than JPG / PNG / WEBP is rejected', async ({ paymentPage }) => {
    await paymentPage.attachSlip(pdfFile());

    await expect(paymentPage.fileErrorDialog.header).toHaveText('ไม่รองรับไฟล์นี้');
    await expect(paymentPage.fileErrorDialog.root).toContainText('ระบบรองรับเฉพาะ JPG, PNG และ WEBP เท่านั้น');
    await paymentPage.fileErrorDialog.okButton.click();
    await expect(paymentPage.slipPreview).toBeHidden();
    await expect(paymentPage.confirmPaymentButton).toBeHidden();
  });

  test('NC-40 an image of 5,000,001 bytes (just over 5 MB) is rejected', async ({ paymentPage }) => {
    await paymentPage.attachSlip(pngOfSize(SLIP_MAX_BYTES + 1));

    await expect(paymentPage.fileErrorDialog.header).toHaveText('ไม่สามารถเพิ่มรูปภาพได้');
    await expect(paymentPage.fileErrorDialog.root).toContainText('กรุณาตรวจสอบขนาดไฟล์ (ไม่เกิน 5 MB)');
    await paymentPage.fileErrorDialog.okButton.click();
    await expect(paymentPage.slipPreview).toBeHidden();
  });

  test('NC-41 an image of exactly 5,000,000 bytes is accepted, previewed and can be removed', async ({ paymentPage }) => {
    await paymentPage.attachSlip(pngOfSize(SLIP_MAX_BYTES));

    // The image has no payment QR code, so the site shows what a valid slip looks like.
    await expect(paymentPage.slipExampleDialog).toBeVisible();
    await paymentPage.slipExampleDialog.getByRole('button', { name: 'เข้าใจแล้ว' }).click();
    await expect(paymentPage.slipPreview).toBeVisible();
    await expect(paymentPage.confirmPaymentButton).toBeVisible();

    await paymentPage.removeSlipButton.click();
    await expect(paymentPage.slipPreview).toBeHidden();
    await expect(paymentPage.confirmPaymentButton).toBeHidden();
    await expect(paymentPage.slipUploadButton).toHaveText('แนบสลิป');
  });
});

test.describe('Payment page - amount changed in the URL by hand', () => {
  for (const { id, amount, bug } of TAMPERED_PAYMENT_AMOUNTS) {
    test(`${id} amount "${amount}" is not offered as a payable order`, async ({ paymentPage }) => {
      test.fail(true, bug);
      await paymentPage.openForTopUp(amount);

      const { payable } = await paymentPage.orderSummary();
      expect(payable, 'payable amount must be a positive number').toBeGreaterThan(0);
    });
  }
});
