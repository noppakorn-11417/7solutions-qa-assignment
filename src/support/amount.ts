/** First number in a text such as "ยอดชำระเงิน 1,050.00 บาท" -> 1050. NaN when the text has no number. */
export function parseAmount(text: string): number {
  const match = text.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : Number.NaN;
}

/** Display format used by the site: 1050 -> "1,050.00". */
export function formatAmount(value: number): string {
  return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
