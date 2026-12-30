/**
 * Email OTP Authentication & Session Management (Cloudflare D1 + Web Crypto)
 * Allows ALL valid email addresses and verifies via 6-digit one-time code.
 * Sends real emails via Brevo (BREVO_API_KEY) or Resend (RESEND_API_KEY) when configured.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const MAX_OTP_ATTEMPTS = 5;

export function normalizeEmail(raw) {
  return String(raw || '').trim().toLowerCase();
}

export function isValidEmail(email) {
  return EMAIL_RE.test(normalizeEmail(email));
}

export function deriveDisplayName(email) {
  const local = normalizeEmail(email).split('@')[0] || 'Analyst';
  return local
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

export function generateSixDigitCode() {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(arr[0] % 1000000).padStart(6, '0');
}

export function generateSessionToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(input) {
  const data = new TextEncoder().encode(String(input));
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function ensureAuthTables(db) {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS users (
        email TEXT PRIMARY KEY,
        display_name TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL DEFAULT 'Senior Analyst',
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        last_login_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      )`
    )
    .run();

  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS auth_codes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL,
        code_hash TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        used INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      )`
    )
    .run();

  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS auth_sessions (
        token TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      )`
    )
    .run();
}

function buildOtpEmailHtml(code, email) {
  return `
  <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 480px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
    <div style="height: 6px; background: linear-gradient(90deg, #008037 0%, #00a84a 60%, #c8102e 100%);"></div>
    <div style="padding: 28px 28px 24px;">
      <div style="font-size: 13px; font-weight: 800; color: #008037; letter-spacing: 0.04em;">CHIP MONG <span style="color: #c8102e;">FoodBev</span></div>
      <div style="font-size: 11px; color: #64748b; margin-top: 2px;">Social Intelligence Executive Platform</div>
      <h2 style="font-size: 20px; color: #0f172a; margin: 20px 0 8px;">Your Sign-In Verification Code</h2>
      <p style="font-size: 13px; color: #475569; line-height: 1.6; margin: 0 0 20px;">
        Use the 6-digit verification code below to sign in as <strong>${email}</strong>. This code expires in <strong>10 minutes</strong>.
      </p>
      <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 18px; text-align: center; margin-bottom: 20px;">
        <span style="font-family: 'Courier New', monospace; font-size: 32px; font-weight: 800; letter-spacing: 10px; color: #008037;">${code}</span>
      </div>
      <p style="font-size: 11px; color: #94a3b8; margin: 0;">
        If you did not request this code, you can safely ignore this email.
      </p>
    </div>
  </div>`;
}

async function sendEmailHtml({ to, subject, html, env }) {
  const fromEmail = String(env?.EMAIL_FROM || 'noreply@chipmong-foodbev.com').trim();
  const fromName = 'Chip Mong FoodBev Intelligence';

  // 1. Brevo (Sendinblue) — free 300 emails/day to any recipient
  if (env?.BREVO_API_KEY) {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': env.BREVO_API_KEY,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        sender: { name: fromName, email: fromEmail },
        to: [{ email: to }],
        subject,
        htmlContent: html
      })
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Brevo email delivery failed (${res.status}): ${errText.slice(0, 160)}`);
    }
    return { delivered: true, provider: 'brevo' };
  }

  // 2. Resend — simple REST API
  if (env?.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: `${fromName} <${fromEmail}>`,
        to: [to],
        subject,
        html
      })
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Resend email delivery failed (${res.status}): ${errText.slice(0, 160)}`);
    }
    return { delivered: true, provider: 'resend' };
  }

  return { delivered: false, provider: 'instant' };
}

async function sendVerificationEmail(email, code, env) {
  return sendEmailHtml({
    to: email,
    subject: `${code} — Your Chip Mong FoodBev Sign-In Code`,
    html: buildOtpEmailHtml(code, email),
    env
  });
}

function buildSignInAlertHtml(email, signedInAtIso) {
  return `
  <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 480px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
    <div style="height: 6px; background: linear-gradient(90deg, #008037 0%, #00a84a 60%, #c8102e 100%);"></div>
    <div style="padding: 28px 28px 24px;">
      <div style="font-size: 13px; font-weight: 800; color: #008037; letter-spacing: 0.04em;">CHIP MONG <span style="color: #c8102e;">FoodBev</span></div>
      <div style="font-size: 11px; color: #64748b; margin-top: 2px;">Security Sign-In Alert</div>
      <h2 style="font-size: 19px; color: #0f172a; margin: 18px 0 8px;">New Sign-In Verified</h2>
      <p style="font-size: 13px; color: #475569; line-height: 1.6; margin: 0 0 16px;">
        Your account <strong>${email}</strong> successfully verified a 6-digit code and signed in to the <strong>Chip Mong FoodBev Social Intelligence Dashboard</strong>.
      </p>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; font-size: 12px; color: #334155; margin-bottom: 16px;">
        <div><strong>Account:</strong> ${email}</div>
        <div style="margin-top: 4px;"><strong>Time (UTC):</strong> ${signedInAtIso}</div>
        <div style="margin-top: 4px;"><strong>Portal:</strong> dashboard.chipmong-foodbev.workers.dev</div>
      </div>
      <p style="font-size: 11px; color: #94a3b8; margin: 0;">
        If this was not you, sign out immediately or contact your workspace administrator.
      </p>
    </div>
  </div>`;
}

export function isDashboardAdmin(email, env) {
  return Boolean(email && env.DASHBOARD_ADMIN_EMAIL &&
    normalizeEmail(email) === normalizeEmail(env.DASHBOARD_ADMIN_EMAIL));
}

export async function ensureDashboardAccessTable(db) {
  await db.prepare('CREATE TABLE IF NOT EXISTS dashboard_members (email TEXT PRIMARY KEY)').run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS dashboard_roles (
    email TEXT PRIMARY KEY, role TEXT NOT NULL DEFAULT 'User' CHECK (role IN ('Admin', 'User'))
  )`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS dashboard_profiles (
    email TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', location TEXT NOT NULL DEFAULT '',
    latitude REAL, longitude REAL
  )`).run();
}

export function isAllowedDomain(email, env) {
  const domain = String(env?.ALLOWED_SIGNIN_DOMAIN || '').trim().toLowerCase().replace(/^@/, '');
  if (!domain) return true;
  const normalized = normalizeEmail(email);
  return isValidEmail(normalized) && normalized.endsWith(`@${domain}`);
}

async function canSignIn(db, email, env) {
  const domain = String(env?.ALLOWED_SIGNIN_DOMAIN || '').trim().toLowerCase().replace(/^@/, '');
  if (domain) {
    return isAllowedDomain(email, env);
  }
  if (!env.DASHBOARD_ADMIN_EMAIL || isDashboardAdmin(email, env)) return true;
  await ensureDashboardAccessTable(db);
  return Boolean(await db.prepare(
    'SELECT email FROM users WHERE email = ? UNION SELECT email FROM dashboard_members WHERE email = ?'
  ).bind(email, email).first());
}

export async function isDashboardAdminUser(db, user, env) {
  if (isDashboardAdmin(user?.email, env)) return true;
  if (!user?.email) return false;
  await ensureDashboardAccessTable(db);
  const member = await db.prepare('SELECT role FROM dashboard_roles WHERE email = ?').bind(user.email).first();
  return String(member?.role || user.role || '').toLowerCase() === 'admin';
}

export async function requestEmailCode(db, rawEmail, env) {
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    return { error: 'Please enter a valid email address.', status: 400 };
  }

  await ensureAuthTables(db);

  if (!await canSignIn(db, email, env)) {
    const domain = String(env?.ALLOWED_SIGNIN_DOMAIN || '').trim().toLowerCase().replace(/^@/, '');
    return { error: domain ? `Only @${domain} email addresses are allowed to sign in.` : 'Ask your dashboard admin to add your email.', status: 403 };
  }

  // Invalidate any previous unused codes for this email
  await db
    .prepare('UPDATE auth_codes SET used = 1 WHERE email = ? AND used = 0')
    .bind(email)
    .run();

  const code = generateSixDigitCode();
  const codeHash = await sha256Hex(`${email}:${code}`);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();

  await db
    .prepare('INSERT INTO auth_codes (email, code_hash, expires_at) VALUES (?, ?, ?)')
    .bind(email, codeHash, expiresAt)
    .run();

  const delivery = await sendVerificationEmail(email, code, env);

  return {
    ok: true,
    email,
    expiresInSec: Math.round(OTP_TTL_MS / 1000),
    deliveryMode: delivery.delivered ? 'email' : 'instant',
    provider: delivery.provider,
    // Only expose code when no external email provider (Brevo/Resend) is configured yet
    ...(delivery.delivered ? {} : { instantCode: code })
  };
}

export async function verifyEmailCode(db, rawEmail, rawCode, env = {}) {
  const email = normalizeEmail(rawEmail);
  const code = String(rawCode || '').replace(/\s+/g, '').trim();

  if (!isValidEmail(email)) {
    return { error: 'Invalid email address.', status: 400 };
  }
  if (!/^\d{6}$/.test(code)) {
    return { error: 'Please enter the 6-digit verification code.', status: 400 };
  }

  await ensureAuthTables(db);
  await ensureDashboardAccessTable(db);

  if (!await canSignIn(db, email, env)) {
    const domain = String(env?.ALLOWED_SIGNIN_DOMAIN || '').trim().toLowerCase().replace(/^@/, '');
    return { error: domain ? `Only @${domain} email addresses are allowed to sign in.` : 'Ask your dashboard admin to add your email.', status: 403 };
  }

  const row = await db
    .prepare(
      'SELECT * FROM auth_codes WHERE email = ? AND used = 0 ORDER BY id DESC LIMIT 1'
    )
    .bind(email)
    .first();

  if (!row) {
    return { error: 'No active verification code found. Please request a new code.', status: 400 };
  }

  if (new Date(row.expires_at).getTime() < Date.now()) {
    await db.prepare('UPDATE auth_codes SET used = 1 WHERE id = ?').bind(row.id).run();
    return { error: 'Verification code has expired. Please request a new code.', status: 400 };
  }

  if (Number(row.attempts || 0) >= MAX_OTP_ATTEMPTS) {
    await db.prepare('UPDATE auth_codes SET used = 1 WHERE id = ?').bind(row.id).run();
    return { error: 'Too many failed attempts. Please request a new code.', status: 429 };
  }

  const candidateHash = await sha256Hex(`${email}:${code}`);
  if (candidateHash !== row.code_hash) {
    await db
      .prepare('UPDATE auth_codes SET attempts = attempts + 1 WHERE id = ?')
      .bind(row.id)
      .run();
    const remaining = Math.max(0, MAX_OTP_ATTEMPTS - (Number(row.attempts || 0) + 1));
    return {
      error: `Incorrect code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      status: 401
    };
  }

  // Mark code used
  await db.prepare('UPDATE auth_codes SET used = 1 WHERE id = ?').bind(row.id).run();

  // Upsert user record
  const nowIso = new Date().toISOString();
  const displayName = deriveDisplayName(email);
  const existingUser = await db
    .prepare('SELECT email, display_name, role, created_at FROM users WHERE email = ?')
    .bind(email)
    .first();

  if (existingUser) {
    await db
      .prepare('UPDATE users SET last_login_at = ? WHERE email = ?')
      .bind(nowIso, email)
      .run();
  } else {
    await db
      .prepare(
        'INSERT INTO users (email, display_name, role, created_at, last_login_at) VALUES (?, ?, ?, ?, ?)'
      )
      .bind(email, displayName, 'Senior Analyst', nowIso, nowIso)
      .run();
  }

  // Create 30-day session token
  const token = generateSessionToken();
  const sessionExpiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  await db
    .prepare('INSERT INTO auth_sessions (token, email, expires_at) VALUES (?, ?, ?)')
    .bind(token, email, sessionExpiresAt)
    .run();

  const membership = await db.prepare('SELECT role FROM dashboard_roles WHERE email = ?').bind(email).first();
  const role = isDashboardAdmin(email, env) ? 'Admin' : membership?.role || 'User';
  const user = existingUser
    ? {
        email: existingUser.email,
        displayName: existingUser.display_name || displayName,
        role,
        lastLoginAt: nowIso
      }
    : {
        email,
        displayName,
        role,
        lastLoginAt: nowIso
      };

  // Send sign-in security alert email (non-blocking if email provider is configured)
  let signInAlertSent = false;
  try {
    const alertRes = await sendEmailHtml({
      to: email,
      subject: 'Sign-In Alert — Chip Mong FoodBev Social Intelligence',
      html: buildSignInAlertHtml(email, nowIso),
      env
    });
    signInAlertSent = Boolean(alertRes?.delivered);
  } catch {
    signInAlertSent = false;
  }

  return { ok: true, token, expiresAt: sessionExpiresAt, user, signInAlertSent };
}

export async function getSessionUser(db, request) {
  const authHeader = request.headers.get('Authorization') || '';
  const headerMatch = authHeader.match(/^Bearer\s+([a-f0-9]{32,128})$/i);
  let token = headerMatch ? headerMatch[1] : '';
  if (!token) {
    try {
      const url = new URL(request.url);
      const qToken = url.searchParams.get('token') || '';
      if (/^[a-f0-9]{32,128}$/i.test(qToken)) token = qToken;
    } catch {
      // ignore
    }
  }
  if (!token) return null;

  await ensureAuthTables(db);
  await ensureDashboardAccessTable(db);
  const session = await db
    .prepare('SELECT token, email, expires_at FROM auth_sessions WHERE token = ? LIMIT 1')
    .bind(token)
    .first();

  if (!session) return null;
  if (new Date(session.expires_at).getTime() < Date.now()) {
    await db.prepare('DELETE FROM auth_sessions WHERE token = ?').bind(token).run();
    return null;
  }

  const user = await db
    .prepare('SELECT email, display_name, role, last_login_at FROM users WHERE email = ?')
    .bind(session.email)
    .first();

  if (!user) return null;
  const membership = await db.prepare('SELECT role FROM dashboard_roles WHERE email = ?').bind(user.email).first();
  return {
    email: user.email,
    displayName: user.display_name || deriveDisplayName(user.email),
    role: membership?.role || 'User',
    lastLoginAt: user.last_login_at
  };
}

export async function revokeSession(db, request) {
  const authHeader = request.headers.get('Authorization') || '';
  const match = authHeader.match(/^Bearer\s+([a-f0-9]{32,128})$/i);
  if (!match) return false;
  await ensureAuthTables(db);
  await db.prepare('DELETE FROM auth_sessions WHERE token = ?').bind(match[1]).run();
  return true;
}
