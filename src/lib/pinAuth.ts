/**
 * Web Crypto SHA-256 salted PIN hashing & secure CSPRNG 6-digit PIN generator.
 * Plaintext PINs are never stored in Firestore; only salted SHA-256 hashes are saved.
 */

export function normalizePin(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 8);
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4,8}$/.test(pin.trim());
}

export function generateSixDigitPin(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  const num = 100000 + (arr[0] % 900000);
  return String(num);
}

export async function hashPinOnly(pin: string): Promise<string> {
  const normalizedPin = pin.trim();
  const input = `wba-sdms-pin-only-v2:${normalizedPin}`;
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashPinForEmail(email: string, pin: string): Promise<string> {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedPin = pin.trim();
  const input = `wba-sdms-pin-v1:${normalizedEmail}:${normalizedPin}`;
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyPinOnlyAgainstHash(
  pin: string,
  expectedHash?: string,
): Promise<boolean> {
  if (!expectedHash || expectedHash.length !== 64 || !isValidPinFormat(pin)) {
    return false;
  }
  const computed = await hashPinOnly(pin);
  return constantTimeEquals(computed, expectedHash);
}

export async function verifyPinAgainstHash(
  email: string,
  pin: string,
  expectedHash?: string,
): Promise<boolean> {
  if (!expectedHash || expectedHash.length < 32 || !isValidPinFormat(pin)) {
    return false;
  }
  const pinOnlyHash = await hashPinOnly(pin);
  if (constantTimeEquals(pinOnlyHash, expectedHash)) return true;
  const computed = await hashPinForEmail(email, pin);
  return constantTimeEquals(computed, expectedHash);
}
