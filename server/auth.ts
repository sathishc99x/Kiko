import crypto from 'node:crypto';
import type { UserRole } from '../src/shared/types.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  return process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : EPHEMERAL_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

export interface TokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  name: string;
  iat: number;
  exp: number;
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf8')
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64').toString('utf8');
}

export function signAuthToken(user: { id: string; email: string; role: UserRole; name: string }): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    iat: now,
    exp: now + 60 * 60 * 24 * 7, // 7 days
  };
  const payloadEncoded = base64UrlEncode(JSON.stringify(payload));
  const data = `${header}.${payloadEncoded}`;
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(data)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${data}.${signature}`;
}

export function verifyAuthToken(token: string): TokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, payloadEncoded, signature] = parts;
    const data = `${header}.${payloadEncoded}`;
    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(data)
      .digest('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
    const a = Buffer.from(signature, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(base64UrlDecode(payloadEncoded)) as TokenPayload;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function generateOtp(digits = 4): string {
  const min = Math.pow(10, digits - 1);
  const max = Math.pow(10, digits);
  return String(crypto.randomInt(min, max));
}

// In-memory OTP challenge store for phone OTP sign-in
const otpChallenges = new Map<string, { code: string; expiresAt: number; role?: UserRole }>();

export function issuePhoneOtp(phone: string, role?: UserRole): string {
  const cleanPhone = phone.replace(/\s+/g, '');
  const code = generateOtp(6);
  otpChallenges.set(cleanPhone, {
    code,
    expiresAt: Date.now() + 5 * 60 * 1000,
    role,
  });
  return code;
}

export function checkPhoneOtp(phone: string, code: string): { valid: boolean; role?: UserRole } {
  const cleanPhone = phone.replace(/\s+/g, '');
  const entry = otpChallenges.get(cleanPhone);
  if (!entry) return { valid: false };
  if (Date.now() > entry.expiresAt) {
    otpChallenges.delete(cleanPhone);
    return { valid: false };
  }
  const a = Buffer.from(entry.code, 'utf8');
  const b = Buffer.from(code.trim(), 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false };
  }
  otpChallenges.delete(cleanPhone);
  return { valid: true, role: entry.role };
}
