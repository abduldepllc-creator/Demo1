/**
 * A readable random password: 12 letters and digits, always at least one of
 * each, without look-alike characters (no 0/O, 1/l/I). Uses the Web Crypto
 * API, so it works in the browser and on the server.
 */
export function generatePassword(): string {
  const letters = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ";
  const digits = "23456789";
  const pool = letters + digits;
  const bytes = crypto.getRandomValues(new Uint32Array(12));
  const chars = Array.from(bytes, (b) => pool[b % pool.length]);
  chars[0] = letters[bytes[0] % letters.length];
  chars[11] = digits[bytes[11] % digits.length];
  return chars.join("");
}
