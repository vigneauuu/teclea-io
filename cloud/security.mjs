import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';

// OWASP's lower-memory scrypt profile: 16 MiB, five parallelization passes.
export const SCRYPT = { N: 16384, r: 8, p: 5, maxmem: 32 * 1024 * 1024 };

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const USERNAME_PATTERN = /^[a-z0-9_]{3,24}$/;
export const USERNAME_POLICY_ERROR = 'El usuario debe tener entre 3 y 24 letras, números o guion bajo (_).';
export const PASSWORD_POLICY_ERROR = `La contraseña debe tener entre ${PASSWORD_MIN_LENGTH} y ${PASSWORD_MAX_LENGTH} caracteres.`;

const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const randomToken = () => randomBytes(32).toString('hex');
export const digest = value => createHash('sha256').update(value).digest('hex');

export function generateRecoveryCode() {
  const bytes = randomBytes(16);
  let raw = '';
  for (const b of bytes) raw += RECOVERY_ALPHABET[b % RECOVERY_ALPHABET.length];
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
}

export function normalizeRecoveryCode(raw) {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z2-9]/g, '');
}

export function isValidPassword(password) {
  return typeof password === 'string' && password.length >= PASSWORD_MIN_LENGTH && password.length <= PASSWORD_MAX_LENGTH;
}

export async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const value = await new Promise((resolve, reject) =>
    scrypt(password, salt, 64, SCRYPT, (err, key) => (err ? reject(err) : resolve(key)))
  );
  return `scrypt-v1$${salt}$${value.toString('hex')}`;
}

export async function verifyPassword(password, encoded) {
  const [version, salt, hash] = encoded.split('$');
  if (version !== 'scrypt-v1' || !salt || !hash) return false;
  const candidate = (await hashPassword(password, salt)).split('$')[2];
  const a = Buffer.from(candidate, 'hex');
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
