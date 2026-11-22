/**
 * Shared team login + password gate for WildEye (Edge + Node compatible).
 * Cookie is an HMAC-signed expiry; credentials are never stored in the cookie.
 */

export const SESSION_COOKIE = "wildeye_session";
export const SESSION_MAX_AGE_SEC = 14 * 24 * 60 * 60; // 14 days

function envTrim(name: string): string {
  const raw = process.env[name];
  if (!raw) return "";
  return raw.trim().replace(/^["']|["']$/g, "");
}

/** Team login / username (shared for Forest First). */
export function getAccessUsername(): string {
  return envTrim("WILDEYE_ACCESS_USERNAME");
}

export function getAccessPassword(): string {
  return envTrim("WILDEYE_ACCESS_PASSWORD");
}

export function getSessionSecret(): string {
  const dedicated = envTrim("WILDEYE_SESSION_SECRET");
  if (dedicated) return dedicated;
  // Dev convenience: derive from access password when secret unset.
  return getAccessPassword();
}

/** Production on Vercel must set login + password (fail closed). */
export function isAccessGateRequired(): boolean {
  if (getAccessUsername() && getAccessPassword()) return true;
  return process.env.VERCEL_ENV === "production";
}

export function isAccessGateConfigured(): boolean {
  return Boolean(
    getAccessUsername() && getAccessPassword() && getSessionSecret(),
  );
}

function toBase64Url(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  for (let i = 0; i < arr.length; i++) binary += String.fromCharCode(arr[i]!);
  const b64 =
    typeof btoa !== "undefined"
      ? btoa(binary)
      : Buffer.from(arr).toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(s: string): Uint8Array {
  const padded = s.replace(/-/g, "+").replace(/_/g, "/");
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  const b64 = padded + pad;
  if (typeof atob !== "undefined") {
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(b64, "base64"));
}

async function hmacSha256(
  secret: string,
  message: string,
): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return new Uint8Array(sig);
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}

async function secretsMatch(
  provided: string,
  expected: string,
): Promise<boolean> {
  if (!expected) return false;
  const enc = new TextEncoder();
  const a = new Uint8Array(
    await crypto.subtle.digest("SHA-256", enc.encode(provided)),
  );
  const b = new Uint8Array(
    await crypto.subtle.digest("SHA-256", enc.encode(expected)),
  );
  return timingSafeEqualBytes(a, b);
}

/** Username compare is case-insensitive; password is exact. */
export async function credentialsMatch(
  username: string,
  password: string,
): Promise<boolean> {
  const expectedUser = getAccessUsername();
  const expectedPass = getAccessPassword();
  if (!expectedUser || !expectedPass) return false;
  const userOk = await secretsMatch(
    username.trim().toLowerCase(),
    expectedUser.trim().toLowerCase(),
  );
  const passOk = await secretsMatch(password, expectedPass);
  // Always check both (avoid leaking which field failed via timing as much as practical).
  return userOk && passOk;
}

/** @deprecated use credentialsMatch */
export async function passwordsMatch(
  provided: string,
  expected: string,
): Promise<boolean> {
  return secretsMatch(provided, expected);
}

/** Create signed session cookie value. */
export async function createSessionToken(
  maxAgeSec = SESSION_MAX_AGE_SEC,
): Promise<string> {
  const secret = getSessionSecret();
  if (!secret) throw new Error("Session secret not configured");
  const exp = Date.now() + maxAgeSec * 1000;
  const payload = `v1.${exp}`;
  const sig = toBase64Url(await hmacSha256(secret, payload));
  return `${payload}.${sig}`;
}

/** Verify signed session cookie value. */
export async function verifySessionToken(
  token: string | undefined | null,
): Promise<boolean> {
  if (!token) return false;
  const secret = getSessionSecret();
  if (!secret) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [ver, expStr, sig] = parts;
  if (ver !== "v1" || !expStr || !sig) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;
  const payload = `${ver}.${expStr}`;
  const expected = await hmacSha256(secret, payload);
  let provided: Uint8Array;
  try {
    provided = fromBase64Url(sig);
  } catch {
    return false;
  }
  return timingSafeEqualBytes(expected, provided);
}

export function sessionCookieOptions(maxAgeSec = SESSION_MAX_AGE_SEC) {
  const secure =
    process.env.VERCEL === "1" ||
    process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSec,
  };
}
