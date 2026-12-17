import { test as base, expect } from '@playwright/test';
import { closeRandomOverlays } from '../pages/base.page';
import { LoginRequiredModal } from '../pages/components/login-required.modal';
import { HomePage } from '../pages/home.page';
import { NokCashTopUpPage } from '../pages/nokcash-topup.page';
import { PaymentPage } from '../pages/payment.page';
import { GUEST_STATE, MEMBER_STATE, hideWebdriverFlag, readSessionStatus, type SessionStatus } from '../support/site';

export type Account = 'guest' | 'member';

export interface TestOptions {
  /** Which session the project runs with; set per project in playwright.config.ts. */
  account: Account;
}

interface PageObjects {
  homePage: HomePage;
  loginRequiredModal: LoginRequiredModal;
  topUpPage: NokCashTopUpPage;
  paymentPage: PaymentPage;
}

interface WorkerFixtures {
  sessionStatus: SessionStatus;
}

export const test = base.extend<TestOptions & PageObjects, WorkerFixtures>({
  account: ['guest', { option: true }],

  sessionStatus: [
    async ({}, use) => {
      await use(readSessionStatus());
    },
    { scope: 'worker' },
  ],

  // Same User-Agent as the headed browser that obtained the Cloudflare clearance.
  userAgent: async ({ sessionStatus }, use) => {
    await use(sessionStatus.userAgent);
  },

  storageState: async ({ account, sessionStatus }, use, testInfo) => {
    if (account === 'member') {
      testInfo.skip(
        sessionStatus.member !== 'valid',
        `Member session is ${sessionStatus.member}: set LINE_EMAIL and LINE_PASSWORD in .env, or run "npm run auth".`,
      );
      await use(MEMBER_STATE);
    } else {
      await use(GUEST_STATE);
    }
  },

  context: async ({ context }, use) => {
    await context.addInitScript(hideWebdriverFlag);
    await use(context);
  },

  page: async ({ page }, use) => {
    await closeRandomOverlays(page);
    await use(page);
  },

  homePage: async ({ page }, use) => {
    await use(new HomePage(page));
  },
  loginRequiredModal: async ({ page }, use) => {
    await use(new LoginRequiredModal(page));
  },
  topUpPage: async ({ page }, use) => {
    await use(new NokCashTopUpPage(page));
  },
  paymentPage: async ({ page }, use) => {
    await use(new PaymentPage(page));
  },
});

export { expect };
