import { expect, test } from '../src/fixtures/test';
import { BASE_URL } from '../src/support/site';

test.describe('NokCash entry - guest (not logged in)', () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.open();
  });

  test('NC-01 opening NokCash from the homepage asks the guest to log in @smoke', async ({ homePage, loginRequiredModal }) => {
    await homePage.openNokCash();

    await expect(loginRequiredModal.message).toBeVisible();
    await expect(loginRequiredModal.cancelButton).toHaveText('ยกเลิก');
    await expect(loginRequiredModal.confirmButton).toHaveText('ตกลง');
  });

  test('NC-02 cancelling the login dialog keeps the guest on the homepage', async ({ page, homePage, loginRequiredModal }) => {
    await homePage.openNokCash();
    await loginRequiredModal.cancel();

    await expect(loginRequiredModal.root).toBeHidden();
    await expect(page).toHaveURL(`${BASE_URL}/`);
  });

  test('NC-03 confirming the login dialog redirects to LINE Login that returns to this site', async ({ page, homePage, loginRequiredModal }) => {
    await homePage.openNokCash();
    await loginRequiredModal.goToLineLogin();

    const loginUrl = decodeURIComponent(decodeURIComponent(page.url()));
    expect(loginUrl).toContain(`redirect_uri=${BASE_URL}/checklogin`);
  });
});

test.describe('NokCash deep links - guest', () => {
  test('NC-04 opening the top-up page URL directly asks the guest to log in', async ({ page, loginRequiredModal }) => {
    await page.goto('/nok-cash');

    await expect(loginRequiredModal.message).toBeVisible();
  });

  test('NC-05 opening the payment page URL directly asks the guest to log in', async ({ page, paymentPage, loginRequiredModal }) => {
    await page.goto('/payment?orderType=POINT&amount=105.00');

    await expect(loginRequiredModal.message).toBeVisible();
    await expect(paymentPage.bankAccountNumber).toBeHidden();
  });
});
