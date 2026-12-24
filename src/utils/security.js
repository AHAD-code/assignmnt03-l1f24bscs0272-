/**
 * Input sanitization and schema validation helpers to defend against XSS
 * and malformed payloads before sending data to Firestore or rendering.
 */

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;
const HTML_TAG_CHARS_RE = /[<>]/g;
const DANGEROUS_SCHEME_RE = /(javascript:|data:text\/html|vbscript:)/gi;

/**
 * Strip control characters, angle brackets, and dangerous URI schemes.
 * React JSX also escapes output automatically, giving defense-in-depth against XSS.
 */
export function sanitizeText(value, maxLength = 80) {
  return String(value ?? '')
    .replace(CONTROL_CHARS_RE, '')
    .replace(HTML_TAG_CHARS_RE, '')
    .replace(DANGEROUS_SCHEME_RE, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Normalize and validate SKU format (alphanumeric + hyphen/underscore).
 */
export function sanitizeSku(value) {
  return sanitizeText(value, 24)
    .toUpperCase()
    .replace(/[^A-Z0-9-_]/g, '');
}

/**
 * Validate product fields strictly against allowed types, bounds, and categories.
 */
export function validateAndNormalizeProduct(input, allowedCategories) {
  const name = sanitizeText(input.name, 80);
  const sku = sanitizeSku(input.sku);
  const category = allowedCategories.includes(input.category)
    ? input.category
    : allowedCategories[0];

  const rawPrice = Number(input.price);
  const rawStock = Number(input.stock);
  const rawMinStock = Number(input.minStock);

  if (!name || name.length < 2) {
    const err = new Error('Product name must be at least 2 valid characters.');
    err.code = 'invalid-argument';
    throw err;
  }

  if (!sku || sku.length < 2) {
    const err = new Error('SKU must contain at least 2 letters or numbers (A-Z, 0-9, -).');
    err.code = 'invalid-argument';
    throw err;
  }

  if (!Number.isFinite(rawPrice) || rawPrice < 0 || rawPrice > 1000000) {
    const err = new Error('Unit price must be between 0 and 1,000,000.');
    err.code = 'invalid-argument';
    throw err;
  }

  if (!Number.isInteger(rawStock) || rawStock < 0 || rawStock > 1000000) {
    const err = new Error('Stock quantity must be a whole number (0 or more).');
    err.code = 'invalid-argument';
    throw err;
  }

  const minStock =
    Number.isInteger(rawMinStock) && rawMinStock >= 1 && rawMinStock <= 100000
      ? rawMinStock
      : 5;

  return {
    name,
    sku,
    category,
    price: Number(rawPrice.toFixed(2)),
    stock: rawStock,
    minStock,
  };
}
