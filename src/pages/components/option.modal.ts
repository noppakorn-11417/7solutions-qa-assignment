import type { Locator } from '@playwright/test';

/** Two-button confirmation dialog used across the site (data-testid option-modal-*). */
export class OptionModal {
  readonly cancelButton: Locator;
  readonly confirmButton: Locator;

  constructor(readonly root: Locator) {
    this.cancelButton = root.getByTestId('option-modal-cancel-button');
    this.confirmButton = root.getByTestId('option-modal-confirm-button');
  }
}

/** One-button message dialog (data-testid dialog-modal-*), e.g. slip file errors. */
export class MessageDialog {
  readonly header: Locator;
  readonly okButton: Locator;

  constructor(readonly root: Locator) {
    this.header = root.getByTestId('dialog-modal-header-text');
    this.okButton = root.getByTestId('dialog-modal-confirm-button');
  }
}
