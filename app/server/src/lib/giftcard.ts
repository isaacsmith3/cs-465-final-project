// Legacy POS gift-card format: 12 digits + a 4-character checksum (business rule §5.2.8).
// This is a FORMAT checksum for POS compatibility, not a security control.

export function computeGiftCardChecksum(digits: string): string {
  let acc = 0;
  for (let i = 0; i < digits.length; i++) {
    const d = digits.charCodeAt(i) - 48;
    const weight = i % 2 === 0 ? 3 : 7;
    acc = (acc + d * weight * (i + 1)) % 1679616; // 36^4
  }
  return acc.toString(36).toUpperCase().padStart(4, "0").slice(-4);
}

export function giftCardNumberIsValid(number: string): boolean {
  const normalized = number.replace(/[\s-]/g, "").toUpperCase();
  if (!/^\d{12}[0-9A-Z]{4}$/.test(normalized)) return false;
  const base = normalized.slice(0, 12);
  const check = normalized.slice(12);
  return computeGiftCardChecksum(base) === check;
}
