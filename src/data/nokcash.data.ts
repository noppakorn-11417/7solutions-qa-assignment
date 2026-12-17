/** Test data for the NokCash scenarios (IDs match docs/NokCash_Test_Scenarios.xlsx). */

/** Equivalence classes of characters the amount field must ignore while typing. */
export const AMOUNT_INPUT_FILTER = [
  { id: 'NC-16', typed: 'abc', kept: '', rule: 'letters are ignored' },
  { id: 'NC-16', typed: '-50', kept: '50', rule: 'minus sign is ignored' },
  { id: 'NC-16', typed: '+5', kept: '5', rule: 'plus sign is ignored' },
  { id: 'NC-16', typed: '1e5', kept: '15', rule: 'exponent "e" is ignored' },
  { id: 'NC-16', typed: '1,000', kept: '1000', rule: 'thousand separator is ignored while typing' },
  { id: 'NC-16', typed: '1.2.3', kept: '1.23', rule: 'second decimal point is ignored' },
  { id: 'NC-13', typed: '10.123', kept: '10.12', rule: 'third decimal digit is ignored' },
] as const;

/** Decision table: amount -> "เติมนกแคช" button state and payment total (boundaries around 0). */
export const TOP_UP_BUTTON_STATE = [
  { id: 'NC-15', typed: '', enabled: false, total: '0.00' },
  { id: 'NC-14', typed: '0', enabled: false, total: '0.00' },
  { id: 'NC-14', typed: '0.00', enabled: false, total: '0.00' },
  { id: 'NC-14', typed: '0.01', enabled: true, total: '0.01' },
  { id: 'NC-12', typed: '10.5', enabled: true, total: '10.50' },
  { id: 'NC-11', typed: '105', enabled: true, total: '105.00' },
] as const;

/** Different ways to build the amount; the order summary must always match it. */
export const ORDER_SUMMARY_CASES = [
  { id: 'NC-30', name: 'typed whole amount', typed: '105', quick: [], expected: 105 },
  { id: 'NC-31', name: 'typed amount with 2 decimals', typed: '100.25', quick: [], expected: 100.25 },
  { id: 'NC-32', name: 'quick amounts +1,050 and +5,000', typed: '', quick: [1050, 5000], expected: 6050 },
  { id: 'NC-33', name: 'typed 50 plus quick amount +105', typed: '50', quick: [105], expected: 155 },
  { id: 'NC-34', name: 'smallest accepted amount 0.01', typed: '0.01', quick: [], expected: 0.01 },
] as const;

export const COMPANY_BANK_ACCOUNT = {
  name: 'บจก. ลอตเตอรี่พลัส',
  number: '154-1-82583-1',
  copied: '1541825831',
} as const;

/** The slip uploader accepts JPG / PNG / WEBP up to 5,000,000 bytes. */
export const SLIP_MAX_BYTES = 5_000_000;

/** Amounts put in the payment URL by hand (the top-up page itself never produces them). */
export const TAMPERED_PAYMENT_AMOUNTS = [
  { id: 'NC-43', amount: '-100', bug: 'BUG-02: negative amount is shown as a payable order (ยอดชำระเงิน -100.00 บาท)' },
  { id: 'NC-44', amount: '0', bug: 'BUG-03: zero amount is shown as a payable order (ยอดชำระเงิน 0.00 บาท)' },
  { id: 'NC-45', amount: 'abc', bug: 'BUG-04: non-numeric amount renders empty amounts instead of an error' },
] as const;
