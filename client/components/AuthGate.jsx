import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mail,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  KeyRound,
  RefreshCw,
  CheckCircle2,
  Sparkles,
  Sun,
  Moon,
  Lock
} from 'lucide-react';
import brandLogo from '../assets/chipmong-foodbev-logo.jpg';
import { requestAuthCode, verifyAuthCode, setStoredAuthToken } from '../lib/api.js';

export default function AuthGate({ theme, onToggleTheme, onAuthenticated }) {
  const [step, setStep] = useState('email'); // 'email' | 'code'
  const [email, setEmail] = useState('');
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [deliveryInfo, setDeliveryInfo] = useState(null);
  const [cooldown, setCooldown] = useState(0);

  const inputRefs = useRef([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const ALLOWED_DOMAIN = 'chipmongfoodbev.com';

  const handleRequestCode = async (e) => {
    if (e) e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned)) {
      setError(`Please enter a valid @${ALLOWED_DOMAIN} email address.`);
      return;
    }
    if (!cleaned.endsWith(`@${ALLOWED_DOMAIN}`)) {
      setError(`Only @${ALLOWED_DOMAIN} email addresses are allowed to sign in.`);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await requestAuthCode(cleaned);
      setEmail(res.email || cleaned);
      setDeliveryInfo(res);
      if (res.instantCode) {
        const verified = await verifyAuthCode(res.email || cleaned, res.instantCode);
        if (verified.token) setStoredAuthToken(verified.token);
        onAuthenticated(verified.user, { signInAlertSent: Boolean(verified.signInAlertSent) });
        return;
      }
      setDigits(['', '', '', '', '', '']);
      setStep('code');
      setCooldown(45);
      setTimeout(() => inputRefs.current[0]?.focus(), 120);
    } catch (err) {
      setError(err.message || 'Could not sign in.');
    } finally {
      setLoading(false);
    }
  };

  const submitVerification = async (codeStr) => {
    if (!/^\d{6}$/.test(codeStr)) {
      setError('Enter all 6 digits of your verification code.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await verifyAuthCode(email, codeStr);
      if (res.token) {
        setStoredAuthToken(res.token);
      }
      onAuthenticated(res.user, { signInAlertSent: Boolean(res.signInAlertSent) });
    } catch (err) {
      setError(err.message || 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleDigitChange = (index, rawVal) => {
    const cleaned = rawVal.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }

    // Handle paste of multiple digits
    if (cleaned.length > 1) {
      const chars = cleaned.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      chars.forEach((ch, idx) => {
        next[idx] = ch;
      });
      setDigits(next);
      const focusIdx = Math.min(5, chars.length);
      inputRefs.current[focusIdx]?.focus();
      if (chars.length === 6) {
        submitVerification(chars.join(''));
      }
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
    const joined = next.join('');
    if (joined.length === 6) {
      submitVerification(joined);
    }
  };

  const handleDigitKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleAutoFillInstant = () => {
    if (!deliveryInfo?.instantCode) return;
    const chars = String(deliveryInfo.instantCode).slice(0, 6).split('');
    setDigits(chars);
    submitVerification(chars.join(''));
  };

  return (
    <div className="ambient-bg relative flex min-h-screen flex-col items-center justify-center bg-[#f4f7f5] px-4 py-10 text-slate-900 dark:bg-[#070c0a] dark:text-slate-100">
      {/* Top-right theme switch */}
      <button
        onClick={onToggleTheme}
        className="fixed right-5 top-5 flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white/90 text-slate-600 shadow-xs backdrop-blur-md transition hover:bg-white dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-300"
        title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
      >
        {theme === 'dark' ? (
          <Sun className="h-4.5 w-4.5 text-amber-400" />
        ) : (
          <Moon className="h-4.5 w-4.5 text-[#008037]" />
        )}
      </button>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200/90 bg-white/95 shadow-2xl shadow-emerald-950/10 backdrop-blur-xl dark:border-white/10 dark:bg-[#0d1411]/95"
      >
        {/* Brand Ribbon */}
        <div className="brand-ribbon h-1.5 w-full" />

        <div className="p-7 sm:p-8">
          {/* Logo Header */}
          <div className="mb-6 flex items-center gap-3.5">
            <img
              src={brandLogo}
              alt="Chip Mong FoodBev"
              className="h-14 w-14 shrink-0 rounded-2xl border border-emerald-900/10 bg-white object-contain p-1 shadow-xs"
            />
            <div>
              <div className="font-display text-base font-extrabold tracking-tight text-[#008037]">
                CHIP MONG <span className="text-[#c8102e]">FoodBev</span>
              </div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Senior Social Intelligence Suite
              </div>
              <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-[#008037] dark:text-emerald-300">
                <Lock className="h-2.5 w-2.5" />
                Verified Email Access
              </div>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {step === 'email' ? (
              <motion.form
                key="step-email"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.2 }}
                onSubmit={handleRequestCode}
                className="space-y-4"
              >
                <div>
                  <h1 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                    Sign in with Email
                  </h1>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    Enter your authorized Chip Mong FoodBev email address to access the dashboard.
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      required
                      autoFocus
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="phearom.ra@chipmongfoodbev.com"
                      className="w-full rounded-xl border border-slate-200/90 bg-slate-50/70 py-3 pl-10 pr-4 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#008037] focus:bg-white focus:ring-2 focus:ring-emerald-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:focus:bg-white/[0.07]"
                    />
                  </div>
                </div>

                {error && (
                  <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                    {error}
                  </div>
                )}

                <motion.button
                  whileTap={{ scale: 0.98 }}
                  type="submit"
                  disabled={loading}
                  className="accent-btn flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white transition disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      Signing In…
                    </>
                  ) : (
                    <>
                      Sign In
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </motion.button>

                <div className="flex items-center justify-between pt-2 text-[11px] text-slate-400 dark:text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                    @chipmongfoodbev.com only
                  </span>
                  <span>30-day secure session</span>
                </div>
              </motion.form>
            ) : (
              <motion.div
                key="step-code"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.2 }}
                className="space-y-4"
              >
                <button
                  type="button"
                  onClick={() => {
                    setStep('email');
                    setError('');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Change email
                </button>

                <div>
                  <h1 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                    Enter Verification Code
                  </h1>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {deliveryInfo?.deliveryMode === 'email' ? (
                      <>
                        We sent a 6-digit code to <strong className="text-slate-800 dark:text-white">{email}</strong>. Check your inbox or spam folder.
                      </>
                    ) : (
                      <>
                        Enter the 6-digit verification code for <strong className="text-slate-800 dark:text-white">{email}</strong>.
                      </>
                    )}
                  </p>
                </div>

                {/* Instant verification code notice when Brevo/Resend SMTP is not configured yet */}
                {deliveryInfo?.deliveryMode === 'instant' && deliveryInfo?.instantCode && (
                  <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.07] p-3.5 dark:border-emerald-400/20 dark:bg-emerald-500/10">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#008037] dark:text-emerald-300">
                        <Sparkles className="h-3.5 w-3.5" />
                        Instant Verification Code
                      </div>
                      <button
                        type="button"
                        onClick={handleAutoFillInstant}
                        className="rounded-lg bg-[#008037] px-2.5 py-1 text-[10px] font-bold text-white transition hover:bg-emerald-700"
                      >
                        Auto-Fill &amp; Verify
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="font-mono-num text-2xl font-extrabold tracking-[0.28em] text-slate-900 dark:text-white">
                        {deliveryInfo.instantCode}
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">
                        Expires in 10 min
                      </span>
                    </div>
                    <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
                      To email codes directly to inboxes, add a free <code className="font-mono">BREVO_API_KEY</code> or <code className="font-mono">RESEND_API_KEY</code> secret in Cloudflare Workers.
                    </p>
                  </div>
                )}

                {/* 6-digit OTP boxes */}
                <div className="flex items-center justify-between gap-2 py-1">
                  {digits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={digit}
                      onChange={(e) => handleDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                      aria-label={`Verification digit ${idx + 1}`}
                      className="h-12 w-full rounded-xl border border-slate-200/90 bg-slate-50/80 text-center font-mono-num text-lg font-extrabold text-slate-900 outline-none transition focus:border-[#008037] focus:bg-white focus:ring-2 focus:ring-emerald-500/20 dark:border-white/15 dark:bg-white/[0.05] dark:text-white"
                    />
                  ))}
                </div>

                {error && (
                  <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                    {error}
                  </div>
                )}

                <motion.button
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  disabled={loading || digits.join('').length < 6}
                  onClick={() => submitVerification(digits.join(''))}
                  className="accent-btn flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white transition disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      Verifying…
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-4 w-4" />
                      Verify &amp; Enter Dashboard
                    </>
                  )}
                </motion.button>

                <div className="flex items-center justify-between pt-1 text-xs text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-1">
                    <KeyRound className="h-3.5 w-3.5" />
                    Code valid for 10m
                  </span>
                  <button
                    type="button"
                    disabled={cooldown > 0 || loading}
                    onClick={() => handleRequestCode()}
                    className="font-semibold text-[#008037] hover:underline disabled:text-slate-400 disabled:no-underline dark:text-emerald-400"
                  >
                    {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Code'}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      <p className="mt-6 text-center text-[11px] text-slate-500 dark:text-slate-400">
        Chip Mong FoodBev · Cloudflare D1 Secured · Real-Time Social Intelligence
      </p>
    </div>
  );
}
