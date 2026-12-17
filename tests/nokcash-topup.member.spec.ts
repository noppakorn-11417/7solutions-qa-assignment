import { AMOUNT_INPUT_FILTER, TOP_UP_BUTTON_STATE } from '../src/data/nokcash.data';
import { expect, test } from '../src/fixtures/test';
import { NokCashTopUpPage } from '../src/pages/nokcash-topup.page';
import { formatAmount } from '../src/support/amount';
import { BASE_URL } from '../src/support/site';

test('NC-06 member opens NokCash from the homepage and gets an empty top-up form @smoke', async ({ page, homePage, topUpPage }) => {
  await homePage.open();
  await homePage.openNokCash();

  await expect(page).toHaveURL(`${BASE_URL}/nok-cash`);
  await expect(topUpPage.amountInput).toHaveValue('');
  await expect(topUpPage.topUpButton).toBeDisabled();
  await expect(topUpPage.paymentTotal).toHaveText('ยอดชำระเงิน 0.00 บาท');
});

test.describe('NokCash top-up page - member', () => {
  test.beforeEach(async ({ topUpPage }) => {
    await topUpPage.open();
  });

  test.describe('page content', () => {
    test('NC-07 balance card shows the NokCash balance and the 1:1 rate', async ({ page, topUpPage }) => {
      await expect(topUpPage.balance).toHaveText(/^[\d,]+\.\d{2} แคช$/);
      await expect(page.getByText('1.00 แคช = 1.00 บาท').first()).toBeVisible();
    });

    test('NC-08 amount field shows its hint, placeholder and the 8 quick amounts', async ({ page, topUpPage }) => {
      await expect(topUpPage.amountLabel).toBeVisible();
      await expect(page.getByText('(ลอตเตอรี่ 1 ใบ = 105.00 บาท)')).toBeVisible();
      await expect(topUpPage.amountInput).toHaveAttribute('placeholder', 'กรอกจำนวนแคชที่ต้องการเติม');
      await expect(topUpPage.quickAmountButtons).toHaveText(
        NokCashTopUpPage.QUICK_AMOUNTS.map((amount) => `+${amount.toLocaleString('en-US')}`),
      );
    });

    test('NC-09 terms explain NokCash, the rate, no top-up limit and carry-over', async ({ topUpPage }) => {
      for (const term of ['นกแคช คือ แต้มที่สามารถใช้แทนเงินสด', '1.00 แคช = 1.00 บาท', 'ไม่จำกัดจำนวนการเติมนกแคช', 'สามารถเก็บข้ามงวดได้']) {
        await expect(topUpPage.termsSection).toContainText(term);
      }
    });
  });

  test.describe('amount field', () => {
    for (const { id, typed, enabled, total } of TOP_UP_BUTTON_STATE) {
      test(`${id} amount "${typed}" -> top-up ${enabled ? 'enabled' : 'disabled'}, payment total ${total}`, async ({ topUpPage }) => {
        if (typed) await topUpPage.typeAmount(typed);

        await expect(topUpPage.topUpButton).toBeEnabled({ enabled });
        await expect(topUpPage.paymentTotal).toHaveText(`ยอดชำระเงิน ${total} บาท`);
      });
    }

    for (const { id, typed, kept, rule } of AMOUNT_INPUT_FILTER) {
      test(`${id} ${rule}: typing "${typed}" keeps "${kept}"`, async ({ topUpPage }) => {
        await topUpPage.typeAmount(typed);

        await expect(topUpPage.amountInput).toHaveValue(kept);
      });
    }

    test('NC-17 leading zeros are dropped when leaving the field', async ({ topUpPage }) => {
      await topUpPage.typeAmount('00105');
      await topUpPage.leaveAmountField();

      await expect(topUpPage.amountInput).toHaveValue('105.00');
      await expect(topUpPage.paymentTotal).toHaveText('ยอดชำระเงิน 105.00 บาท');
    });

    test('NC-18 amount is formatted when leaving the field and unformatted when editing again', async ({ topUpPage }) => {
      await topUpPage.typeAmount('1234567.5');
      await topUpPage.leaveAmountField();
      await expect(topUpPage.amountInput).toHaveValue('1,234,567.50');

      await topUpPage.amountInput.click();
      await expect(topUpPage.amountInput).toHaveValue('1234567.50');
      await expect(topUpPage.paymentTotal).toHaveText('ยอดชำระเงิน 1,234,567.50 บาท');
    });

    test('NC-19 clear button empties the amount and disables top-up', async ({ topUpPage }) => {
      await expect(topUpPage.clearAmountButton).toBeHidden();
      await topUpPage.typeAmount('105');
      await topUpPage.clearAmountButton.click();

      await expect(topUpPage.amountInput).toHaveValue('');
      await expect(topUpPage.clearAmountButton).toBeHidden();
      await expect(topUpPage.topUpButton).toBeDisabled();
      await expect(topUpPage.paymentTotal).toHaveText('ยอดชำระเงิน 0.00 บาท');
    });

    test('NC-20 a 20-digit amount is kept exactly, never silently changed', async ({ topUpPage }) => {
      test.fail(true, 'BUG-01: no length limit; 12345678901234567890 turns into 12,345,678,901,234,567,000.00 (floating-point precision loss)');
      await topUpPage.typeAmount('12345678901234567890');
      await topUpPage.leaveAmountField();

      await expect(topUpPage.amountInput).toHaveValue('12,345,678,901,234,567,890.00', { timeout: 3_000 });
    });
  });

  test.describe('quick amounts', () => {
    test('NC-21 each quick amount fills its exact value', async ({ topUpPage }) => {
      for (const amount of NokCashTopUpPage.QUICK_AMOUNTS) {
        await test.step(`+${formatAmount(amount)}`, async () => {
          await topUpPage.addQuickAmount(amount);
          await expect(topUpPage.amountInput).toHaveValue(formatAmount(amount));
          await expect(topUpPage.paymentTotal).toHaveText(`ยอดชำระเงิน ${formatAmount(amount)} บาท`);
          await topUpPage.clearAmountButton.click();
        });
      }
    });

    test('NC-22 quick amounts add up', async ({ topUpPage }) => {
      await topUpPage.addQuickAmount(105);
      await expect(topUpPage.amountInput).toHaveValue('105.00');
      await topUpPage.addQuickAmount(210);
      await expect(topUpPage.amountInput).toHaveValue('315.00');
      await topUpPage.addQuickAmount(5000);

      await expect(topUpPage.amountInput).toHaveValue('5,315.00');
      await expect(topUpPage.paymentTotal).toHaveText('ยอดชำระเงิน 5,315.00 บาท');
    });

    test('NC-23 a quick amount is added to a typed amount', async ({ topUpPage }) => {
      await topUpPage.typeAmount('50');
      await topUpPage.addQuickAmount(105);

      await expect(topUpPage.amountInput).toHaveValue('155.00');
      await expect(topUpPage.paymentTotal).toHaveText('ยอดชำระเงิน 155.00 บาท');
    });
  });

  test.describe('leaving and submitting', () => {
    test('NC-24 back without an amount returns to the homepage at once', async ({ page, topUpPage }) => {
      await topUpPage.backButton.click();

      await expect(page).toHaveURL(`${BASE_URL}/`);
    });

    test('NC-25 back with an amount asks to confirm; "อยู่ต่อ" keeps the amount', async ({ page, topUpPage }) => {
      await topUpPage.typeAmount('105');
      await topUpPage.backButton.click();

      await expect(topUpPage.leaveDialog.root).toContainText('หากออกตอนนี้ ข้อมูลที่กรอกไว้จะหายไป');
      await expect(topUpPage.leaveDialog.cancelButton).toHaveText('อยู่ต่อ');
      await expect(topUpPage.leaveDialog.confirmButton).toHaveText('ออก');
      await topUpPage.leaveDialog.cancelButton.click();

      await expect(topUpPage.leaveDialog.root).toBeHidden();
      await expect(page).toHaveURL(`${BASE_URL}/nok-cash`);
      await expect(topUpPage.amountInput).toHaveValue('105.00');
    });

    test('NC-26 back with an amount and "ออก" returns to the homepage', async ({ page, topUpPage }) => {
      await topUpPage.typeAmount('105');
      await topUpPage.backButton.click();
      await topUpPage.leaveDialog.confirmButton.click();

      await expect(page).toHaveURL(`${BASE_URL}/`);
    });

    test('NC-27 top-up with a valid amount opens the payment page for that amount @smoke', async ({ page, topUpPage, paymentPage }) => {
      await topUpPage.typeAmount('105');
      await topUpPage.topUp();

      await expect(page).toHaveURL(/\/payment\?orderType=POINT&amount=105(\.00)?$/);
      await expect(paymentPage.transferBox).toBeVisible();
    });
  });
});
