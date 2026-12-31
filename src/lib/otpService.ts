/**
 * Client-side OTP helper that talks to /api/auth/* first and falls back to an
 * in-memory WebCrypto CSPRNG + salted SHA-256 verifier if the backend route is
 * unreachable (for example in static preview hosting).
 */

interface LocalOtpEntry {
  hashHex: string;
  saltHex: string;
  expiresAt: number;
  attempts: number;
  verified: boolean;
  resetToken?: string;
}

const localOtpStore = new Map<string, LocalOtpEntry>();

function normalizeKey(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.includes('@')) return `email:${trimmed}`;
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length >= 10) return `phone:${digits.slice(-10)}`;
  return `id:${trimmed}`;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Hex(value: string, saltHex: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${saltHex}:${value}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

function randomSixDigitCode(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(100000 + (buf[0] % 900000));
}

function randomHex(byteLen: number): string {
  const buf = new Uint8Array(byteLen);
  crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

async function tryJsonFetch(url: string, body: Record<string, unknown>): Promise<
  | { reached: true; ok: boolean; data: Record<string, unknown> }
  | { reached: false }
> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return { reached: false };
    }
    const data = (await res.json()) as Record<string, unknown>;
    return { reached: true, ok: res.ok, data };
  } catch {
    return { reached: false };
  }
}

export interface RequestOtpResult {
  ok: boolean;
  error?: string;
  deliveryMode?: 'gateway' | 'in-app';
  verificationCode?: string;
  backend?: 'server' | 'local';
}

export async function requestOtpCode(identifier: string): Promise<RequestOtpResult> {
  const clean = identifier.trim();
  if (!clean) {
    return { ok: false, error: 'Please provide an email ID or phone number.' };
  }

  const serverRes = await tryJsonFetch('/api/auth/request-otp', { identifier: clean });
  if (serverRes.reached) {
    if (!serverRes.ok) {
      return { ok: false, error: String(serverRes.data.error || 'Could not generate OTP.') };
    }
    return {
      ok: true,
      deliveryMode: serverRes.data.deliveryMode === 'gateway' ? 'gateway' : 'in-app',
      verificationCode: serverRes.data.verificationCode ? String(serverRes.data.verificationCode) : undefined,
      backend: 'server',
    };
  }

  // Fallback in-memory WebCrypto OTP when backend route is unavailable
  const key = normalizeKey(clean);
  const code = randomSixDigitCode();
  const saltHex = randomHex(16);
  const hashHex = await sha256Hex(code, saltHex);
  localOtpStore.set(key, {
    hashHex,
    saltHex,
    expiresAt: Date.now() + 10 * 60 * 1000,
    attempts: 0,
    verified: false,
  });

  return {
    ok: true,
    deliveryMode: 'in-app',
    verificationCode: code,
    backend: 'local',
  };
}

export interface VerifyOtpResult {
  ok: boolean;
  error?: string;
  resetToken?: string;
  backend?: 'server' | 'local';
}

export async function verifyOtpCode(
  identifier: string,
  code: string,
  preferredBackend: 'server' | 'local' = 'server'
): Promise<VerifyOtpResult> {
  const cleanId = identifier.trim();
  const cleanCode = code.trim();
  if (!cleanId || !cleanCode) {
    return { ok: false, error: 'Identifier and 6-digit OTP code are required.' };
  }

  if (preferredBackend === 'server') {
    const serverRes = await tryJsonFetch('/api/auth/verify-otp', { identifier: cleanId, code: cleanCode });
    if (serverRes.reached) {
      if (!serverRes.ok || !serverRes.data.resetToken) {
        return { ok: false, error: String(serverRes.data.error || 'OTP verification failed.') };
      }
      return { ok: true, resetToken: String(serverRes.data.resetToken), backend: 'server' };
    }
  }

  const key = normalizeKey(cleanId);
  const record = localOtpStore.get(key);
  if (!record) {
    return { ok: false, error: 'No active OTP found. Please request a new OTP.' };
  }
  if (Date.now() > record.expiresAt) {
    localOtpStore.delete(key);
    return { ok: false, error: 'OTP has expired. Please request a new OTP.' };
  }
  if (record.attempts >= 5) {
    localOtpStore.delete(key);
    return { ok: false, error: 'Too many invalid attempts. Please request a new OTP.' };
  }
  const candidate = await sha256Hex(cleanCode, record.saltHex);
  if (candidate !== record.hashHex) {
    record.attempts += 1;
    return { ok: false, error: `Invalid OTP code. ${Math.max(0, 5 - record.attempts)} attempt(s) left.` };
  }
  record.verified = true;
  record.resetToken = randomHex(24);
  return { ok: true, resetToken: record.resetToken, backend: 'local' };
}

export async function consumeOtpResetToken(
  identifier: string,
  resetToken: string,
  preferredBackend: 'server' | 'local' = 'server'
): Promise<{ ok: boolean; error?: string }> {
  const cleanId = identifier.trim();
  if (!cleanId || !resetToken) {
    return { ok: false, error: 'Missing reset token.' };
  }

  if (preferredBackend === 'server') {
    const serverRes = await tryJsonFetch('/api/auth/consume-reset-token', {
      identifier: cleanId,
      resetToken,
    });
    if (serverRes.reached) {
      if (!serverRes.ok) {
        return { ok: false, error: String(serverRes.data.error || 'Reset session expired. Request a new OTP.') };
      }
      return { ok: true };
    }
  }

  const key = normalizeKey(cleanId);
  const record = localOtpStore.get(key);
  if (!record || !record.verified || record.resetToken !== resetToken || Date.now() > record.expiresAt) {
    return { ok: false, error: 'Reset session expired or invalid. Please verify OTP again.' };
  }
  localOtpStore.delete(key);
  return { ok: true };
}
