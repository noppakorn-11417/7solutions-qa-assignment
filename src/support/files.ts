import type { SlipFile } from '../pages/payment.page';

/** A valid 1x1 PNG. Browsers ignore bytes after the PNG end chunk, so padding gives any exact file size. */
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

export function pngOfSize(bytes: number): SlipFile {
  return {
    name: `slip-${bytes}.png`,
    mimeType: 'image/png',
    buffer: Buffer.concat([PNG_1X1, Buffer.alloc(bytes - PNG_1X1.length)]),
  };
}

export function pdfFile(): SlipFile {
  return { name: 'slip.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%%EOF\n') };
}
