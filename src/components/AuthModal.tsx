import { useState } from 'react';
import { ArrowLeft, ArrowRight, Mail, ShieldCheck, Smartphone, X, Zap } from 'lucide-react';
import { useKiko } from '../context/KikoContext.tsx';
import { apiRequest } from '../lib/api.ts';
import type { User, UserRole } from '../shared/types.ts';
import kikoLoginHeroV3 from '../assets/images/kiko_login_hero_v3_1798027841880.jpg';

export function AuthModal() {
  const { authModalOpen, closeAuthModal, authPreferredRole, loginWithToken, categories } = useKiko();
  const [mode, setMode] = useState<'otp' | 'login' | 'signup'>('otp');
  const [role, setRole] = useState<UserRole>(authPreferredRole);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('customer@kiko.app');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [password, setPassword] = useState('kiko2026');
  const [storeName, setStoreName] = useState('');
  const [categoryId, setCategoryId] = useState('cat-food');
  const [vehicleNumber, setVehicleNumber] = useState('TN-09-EV-2090');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpPreview, setOtpPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!authModalOpen) return null;

  const formattedPhone = `+91 ${phoneDigits.replace(/\D/g, '').slice(0, 10)}`;
  const validPhoneDigits = phoneDigits.replace(/\D/g, '');
  const canSendOtp = validPhoneDigits.length >= 10;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      await loginWithToken(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name,
          email,
          phone: formattedPhone,
          password,
          role: role === 'ADMIN' ? 'CUSTOMER' : role,
          storeName: role === 'STORE_PARTNER' ? storeName : undefined,
          categoryId: role === 'STORE_PARTNER' ? categoryId : undefined,
          vehicleNumber: role === 'DELIVERY_PARTNER' ? vehicleNumber : undefined,
        }),
      });
      await loginWithToken(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!canSendOtp) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ sent: boolean; previewCode: string }>('/api/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ phone: formattedPhone, role: role === 'ADMIN' ? 'CUSTOMER' : role }),
      });
      setOtpSent(true);
      setOtpPreview(res.previewCode);
      setOtpCode(res.previewCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ phone: formattedPhone, code: otpCode, name: name || undefined }),
      });
      await loginWithToken(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="animate-kiko-backdrop fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#140E24]/70 p-3 backdrop-blur-md sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Login to KIKO"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAuthModal();
      }}
    >
      <div className="animate-kiko-modal relative my-auto w-full max-w-[880px]">
        {/* Ambient layered color glows floating behind the popup */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-10 -top-10 h-60 w-60 rounded-full bg-[#FFD9B3]/45 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-10 -right-8 h-64 w-64 rounded-full bg-[#7C3AED]/38 blur-3xl"
        />

        {/* Floating "10-minute delivery" badge (preserved) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-3.5 left-8 z-30 hidden items-center gap-1.5 rounded-full border border-white/90 bg-white/95 px-3.5 py-1.5 text-[11px] font-extrabold text-[#5B21B6] shadow-[0_12px_28px_-6px_rgba(91,33,182,0.3)] backdrop-blur-sm md:inline-flex"
        >
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#D9F99D] text-[#191622]">
            <Zap className="h-2.5 w-2.5 fill-current" />
          </span>
          10-minute delivery
        </div>

        {/* ONE Continuous Seamless Composition */}
        <div className="relative grid overflow-hidden rounded-[32px] border border-white/75 bg-gradient-to-br from-[#FFF4E8] via-[#FFE7CF] to-[#F7D7C4] shadow-[0_40px_100px_-20px_rgba(17,12,34,0.6),0_18px_40px_-12px_rgba(124,58,237,0.34)] md:min-h-[560px] md:grid-cols-[1.08fr_1fr]">
          {/* Soft continuous color spill from left peach into white form side */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden bg-[radial-gradient(ellipse_at_24%_70%,rgba(255,214,173,0.75)_0%,rgba(255,233,214,0.38)_42%,rgba(255,255,255,0)_76%)] md:block"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 right-20 hidden h-64 w-64 rounded-full bg-[#F3E8FF]/65 blur-3xl md:block"
          />

          {/* LEFT: Seamless Integrated Illustration & Headline */}
          <div className="relative flex flex-col justify-between px-6 pt-7 pb-0 md:px-9 md:pt-11 md:pb-3">
            {/* Soft warm organic radial halo behind brand & artwork */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-24 h-64 w-64 rounded-full bg-white/40 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-6 top-16 h-20 w-20 rounded-full bg-[#D9F99D]/25 blur-2xl"
            />

            {/* Header: Logo + Headline (unchanged copy) */}
            <div className="relative z-10 flex items-start justify-between gap-3 md:block">
              <div>
                <span className="inline-flex items-center gap-1.5 font-display text-2xl font-extrabold tracking-[-0.045em] text-[#7C3AED] md:text-[32px]">
                  kiko
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#D9F99D] text-[#191622] shadow-sm">
                    <Zap className="h-3 w-3 fill-current" />
                  </span>
                </span>
                <h2 className="mt-2 font-display text-[22px] font-extrabold leading-[1.06] tracking-[-0.03em] text-[#191622] md:mt-3.5 md:text-[34px]">
                  Everything
                  <br className="hidden md:block" />{' '}
                  Delivered in
                  <br />
                  <span className="bg-gradient-to-r from-[#5B21B6] via-[#7C3AED] to-[#9333EA] bg-clip-text text-transparent">
                    minutes
                  </span>
                </h2>
              </div>

              {/* Mobile Close Button */}
              <button
                type="button"
                onClick={closeAuthModal}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/85 text-[#4B4659] shadow-sm backdrop-blur-sm transition-all hover:rotate-90 hover:bg-white hover:text-[#191622] md:hidden"
                aria-label="Close sign in dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Blended Seamless Artwork — zero stacking isolation so mix-blend-multiply melts pure white straight into the peach gradient */}
            <div className="relative -mx-5 -mt-1 flex items-end justify-center md:-mx-9 md:-mb-2 md:mt-0">
              <img
                src={kikoLoginHeroV3}
                alt="KIKO express delivery handoff"
                className="block w-full max-w-[235px] select-none object-contain object-bottom mix-blend-multiply md:max-w-[440px]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#F7D7C4] via-[#F9DEC8]/55 to-transparent"
              />
            </div>

            {/* Soft double flowing wave divider — Mobile (Horizontal) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 400 48"
              preserveAspectRatio="none"
              className="pointer-events-none absolute -bottom-px left-0 right-0 z-20 h-9 w-full md:hidden"
            >
              <path
                d="M0,22 C85,46 185,4 285,26 C340,38 378,24 400,14 L400,48 L0,48 Z"
                fill="rgba(255,255,255,0.52)"
              />
              <path
                d="M0,28 C95,50 195,10 295,30 C348,40 382,30 400,20 L400,48 L0,48 Z"
                fill="rgba(255,255,255,0.96)"
              />
            </svg>

            {/* Soft double flowing wave divider — Desktop (Vertical S-Curve with color spill) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 96 560"
              preserveAspectRatio="none"
              className="pointer-events-none absolute -right-11 top-0 bottom-0 z-20 hidden h-full w-24 md:block"
            >
              <path
                d="M52,0 C12,110 74,215 36,330 C6,422 64,495 28,560 L96,560 L96,0 Z"
                fill="rgba(255,255,255,0.42)"
              />
              <path
                d="M66,0 C28,118 84,225 48,340 C20,430 74,500 40,560 L96,560 L96,0 Z"
                fill="rgba(255,255,255,0.94)"
              />
            </svg>
          </div>

          {/* RIGHT: Clean Continuous White Form Area with Gentle Left Warmth Spill */}
          <div className="relative z-20 flex flex-col justify-between bg-[linear-gradient(125deg,rgba(255,244,234,0.34)_0%,rgba(255,255,255,0.96)_24%,rgba(255,255,255,1)_72%,rgba(245,240,255,0.72)_100%)] px-6 pt-5 pb-6 sm:px-9 md:bg-[linear-gradient(110deg,rgba(255,255,255,0.94)_0%,rgba(255,255,255,0.98)_55%,rgba(246,240,255,0.75)_100%)] md:px-10 md:py-8">
            <div>
              {/* Top Row */}
              <div className="flex items-center justify-between gap-2">
                {mode !== 'otp' || otpSent ? (
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      if (otpSent) {
                        setOtpSent(false);
                      } else {
                        setMode('otp');
                      }
                    }}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E8E5F2] bg-white/90 text-[#5B566B] shadow-sm transition-all hover:-translate-x-0.5 hover:border-[#7C3AED]/40 hover:text-[#5B21B6]"
                    aria-label="Go back"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                ) : (
                  <span className="hidden h-9 md:block" />
                )}

                <button
                  type="button"
                  onClick={closeAuthModal}
                  className="ml-auto hidden h-9 w-9 items-center justify-center rounded-full border border-[#E8E5F2] bg-white/90 text-[#5B566B] shadow-sm transition-all hover:rotate-90 hover:border-[#7C3AED]/40 hover:text-[#191622] md:flex"
                  aria-label="Close sign in dialog"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Heading (unchanged copy) */}
              <div className="mt-1 text-center md:mt-5">
                <h1 className="font-display text-[25px] font-extrabold tracking-[-0.025em] text-[#191622] sm:text-[27px]">
                  {mode === 'otp' ? (
                    otpSent ? (
                      'Verify your number'
                    ) : (
                      <>
                        Login to explore{' '}
                        <span className="bg-gradient-to-r from-[#5B21B6] to-[#9333EA] bg-clip-text text-transparent">
                          more
                        </span>
                      </>
                    )
                  ) : mode === 'login' ? (
                    <>
                      Sign in with{' '}
                      <span className="bg-gradient-to-r from-[#5B21B6] to-[#9333EA] bg-clip-text text-transparent">
                        email
                      </span>
                    </>
                  ) : (
                    <>
                      Create your{' '}
                      <span className="bg-gradient-to-r from-[#5B21B6] to-[#9333EA] bg-clip-text text-transparent">
                        KIKO
                      </span>{' '}
                      account
                    </>
                  )}
                </h1>
                {mode === 'otp' && otpSent && (
                  <p className="mt-1.5 text-xs text-[#777386]">
                    OTP sent to <span className="font-mono font-bold text-[#191622]">{formattedPhone}</span>
                  </p>
                )}
              </div>

              {error && (
                <div className="animate-kiko-in mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              {/* Primary Phone OTP Form (vibrant active Continue button) */}
              {mode === 'otp' && !otpSent && (
                <form onSubmit={handleRequestOtp} className="mt-6 space-y-4">
                  <div className="group flex items-center overflow-hidden rounded-2xl border-2 border-[#E6E2F0] bg-[#FAF9FD]/90 px-3.5 py-1 shadow-sm transition-all duration-200 focus-within:border-[#7C3AED] focus-within:bg-white focus-within:shadow-[0_12px_28px_-12px_rgba(124,58,237,0.38)] focus-within:ring-4 focus-within:ring-[#7C3AED]/12">
                    <span className="flex items-center gap-1.5 border-r border-[#E6E2F0] pr-3 text-sm font-bold text-[#191622]">
                      <span className="text-base leading-none" aria-hidden="true">🇮🇳</span>
                      <span>+91</span>
                    </span>
                    <input
                      id="kiko-phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      autoFocus
                      placeholder="Enter Phone Number"
                      value={phoneDigits}
                      onChange={(e) => setPhoneDigits(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      className="w-full bg-transparent px-3 py-3 text-[15px] font-semibold tracking-wide text-[#191622] placeholder:font-normal placeholder:tracking-normal placeholder:text-[#9CA3AF] outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="kiko-btn-glow group flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#5B21B6] via-[#7C3AED] to-[#9333EA] py-3.5 text-sm font-bold text-white shadow-[0_14px_30px_-8px_rgba(124,58,237,0.62)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_36px_-8px_rgba(124,58,237,0.72)] active:translate-y-0 active:scale-[0.98] disabled:opacity-65"
                  >
                    <span>{busy ? 'Sending OTP…' : 'Continue'}</span>
                    {!busy && (
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                    )}
                  </button>

                  <p className="pt-1 text-center text-[11px] leading-relaxed text-[#777386]">
                    By continuing, you agree to our
                    <br />
                    <span className="cursor-pointer font-semibold text-[#7C3AED] hover:underline">
                      Terms of Use
                    </span>{' '}
                    &{' '}
                    <span className="cursor-pointer font-semibold text-[#7C3AED] hover:underline">
                      Privacy Policy
                    </span>
                  </p>

                  <div className="flex items-center justify-center gap-4 pt-1 text-[11px] font-semibold text-[#777386]">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setError('');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 transition-colors hover:bg-[#F8F7FC] hover:text-[#5B21B6]"
                    >
                      <Mail className="h-3.5 w-3.5" /> Email login
                    </button>
                    <span className="h-3 w-px bg-[#E8E5F2]" />
                    <button
                      type="button"
                      onClick={() => {
                        setMode('signup');
                        setError('');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 transition-colors hover:bg-[#F8F7FC] hover:text-[#5B21B6]"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" /> Sign up
                    </button>
                  </div>
                </form>
              )}

              {/* OTP Code Step */}
              {mode === 'otp' && otpSent && (
                <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
                  <div className="rounded-2xl border border-[#7C3AED]/20 bg-gradient-to-r from-[#7C3AED]/[0.06] to-[#D9F99D]/20 px-3.5 py-2.5 text-center text-xs text-[#5B21B6]">
                    Test verification code:{' '}
                    <span className="font-mono text-sm font-extrabold tracking-widest">{otpPreview}</span>
                  </div>
                  <input
                    id="kiko-otp"
                    type="text"
                    inputMode="numeric"
                    required
                    autoFocus
                    placeholder="Enter 6-digit OTP"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full rounded-2xl border-2 border-[#E6E2F0] bg-[#FAF9FD] px-3.5 py-3.5 text-center font-mono text-xl font-bold tracking-[0.35em] text-[#191622] outline-none transition-all focus:border-[#7C3AED] focus:bg-white focus:ring-4 focus:ring-[#7C3AED]/12"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="kiko-btn-glow group flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#5B21B6] via-[#7C3AED] to-[#9333EA] py-3.5 text-sm font-bold text-white shadow-[0_14px_30px_-8px_rgba(124,58,237,0.62)] transition-all hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] disabled:opacity-60"
                  >
                    <span>{busy ? 'Verifying…' : 'Verify & Login'}</span>
                    {!busy && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRequestOtp()}
                    className="w-full text-center text-xs font-semibold text-[#7C3AED] hover:underline"
                  >
                    Resend OTP
                  </button>
                </form>
              )}

              {/* Secondary Email Login Flow */}
              {mode === 'login' && (
                <form onSubmit={handleLogin} className="mt-5 space-y-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEmail('customer@kiko.app');
                      setPassword('kiko2026');
                      setRole('CUSTOMER');
                    }}
                    className="w-full rounded-2xl border border-[#7C3AED]/25 bg-gradient-to-r from-[#7C3AED]/[0.06] to-[#FFE9D6]/40 px-3.5 py-2.5 text-left text-xs transition-all hover:border-[#7C3AED]/60 hover:shadow-sm"
                  >
                    <div className="font-bold text-[#191622]">Quick-fill demo shopper</div>
                    <div className="text-[11px] text-[#777386]">
                      customer@kiko.app · Password: <span className="font-mono font-semibold text-[#191622]">kiko2026</span>
                    </div>
                  </button>
                  <input
                    id="kiko-email"
                    type="email"
                    required
                    placeholder="Email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-2xl border-2 border-[#E6E2F0] bg-[#FAF9FD] px-3.5 py-3 text-sm text-[#191622] outline-none transition-all focus:border-[#7C3AED] focus:bg-white focus:ring-4 focus:ring-[#7C3AED]/12"
                  />
                  <input
                    id="kiko-password"
                    type="password"
                    required
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-2xl border-2 border-[#E6E2F0] bg-[#FAF9FD] px-3.5 py-3 text-sm text-[#191622] outline-none transition-all focus:border-[#7C3AED] focus:bg-white focus:ring-4 focus:ring-[#7C3AED]/12"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="kiko-btn-glow group flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#5B21B6] via-[#7C3AED] to-[#9333EA] py-3.5 text-sm font-bold text-white shadow-[0_14px_30px_-8px_rgba(124,58,237,0.58)] transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60"
                  >
                    <span>{busy ? 'Signing in…' : 'Sign in'}</span>
                    {!busy && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />}
                  </button>
                </form>
              )}

              {/* Secondary Sign Up Flow */}
              {mode === 'signup' && (
                <form onSubmit={handleSignup} className="mt-5 space-y-3">
                  <input
                    type="text"
                    required
                    placeholder="Full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-2xl border-2 border-[#E6E2F0] bg-[#FAF9FD] px-3.5 py-2.5 text-sm outline-none transition-all focus:border-[#7C3AED] focus:bg-white focus:ring-4 focus:ring-[#7C3AED]/12"
                  />
                  <input
                    type="email"
                    required
                    placeholder="Email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-2xl border-2 border-[#E6E2F0] bg-[#FAF9FD] px-3.5 py-2.5 text-sm outline-none transition-all focus:border-[#7C3AED] focus:bg-white focus:ring-4 focus:ring-[#7C3AED]/12"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="Mobile number (10 digits)"
                    value={phoneDigits}
                    onChange={(e) => setPhoneDigits(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    className="w-full rounded-2xl border-2 border-[#E6E2F0] bg-[#FAF9FD] px-3.5 py-2.5 text-sm outline-none transition-all focus:border-[#7C3AED] focus:bg-white focus:ring-4 focus:ring-[#7C3AED]/12"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Password (min 6 chars)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-2xl border-2 border-[#E6E2F0] bg-[#FAF9FD] px-3.5 py-2.5 text-sm outline-none transition-all focus:border-[#7C3AED] focus:bg-white focus:ring-4 focus:ring-[#7C3AED]/12"
                  />
                  {role === 'STORE_PARTNER' && (
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        placeholder="Store name"
                        value={storeName}
                        onChange={(e) => setStoreName(e.target.value)}
                        className="rounded-xl border border-[#E8E5F2] px-3 py-2 text-sm outline-none focus:border-[#7C3AED]"
                      />
                      <select
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                        className="rounded-xl border border-[#E8E5F2] bg-white px-3 py-2 text-sm outline-none focus:border-[#7C3AED]"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  {role === 'DELIVERY_PARTNER' && (
                    <input
                      type="text"
                      placeholder="Vehicle number"
                      value={vehicleNumber}
                      onChange={(e) => setVehicleNumber(e.target.value)}
                      className="w-full rounded-xl border border-[#E8E5F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#7C3AED]"
                    />
                  )}
                  <button
                    type="submit"
                    disabled={busy}
                    className="kiko-btn-glow group flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#5B21B6] via-[#7C3AED] to-[#9333EA] py-3.5 text-sm font-bold text-white shadow-[0_14px_30px_-8px_rgba(124,58,237,0.58)] transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60"
                  >
                    <span>{busy ? 'Creating account…' : 'Create Account'}</span>
                    {!busy && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />}
                  </button>
                </form>
              )}
            </div>

            {/* Mobile App Promo Strip (unchanged) */}
            {mode === 'otp' && !otpSent && (
              <div className="mt-7 rounded-2xl border border-[#ECEAF3]/90 bg-gradient-to-br from-[#F7F6FC]/90 to-[#FFF6EE]/90 px-4 py-3.5 text-center shadow-inner">
                <p className="text-[11px] font-medium text-[#545063]">
                  Order faster & easier everytime with the kiko app
                </p>
                <div className="mt-2.5 flex items-center justify-center gap-2">
                  <span className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#191622] px-3 py-1.5 text-[10px] font-bold text-white shadow-sm transition-transform hover:-translate-y-0.5">
                    <Smartphone className="h-3.5 w-3.5 text-[#D9F99D]" /> App Store
                  </span>
                  <span className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#191622] px-3 py-1.5 text-[10px] font-bold text-white shadow-sm transition-transform hover:-translate-y-0.5">
                    <Smartphone className="h-3.5 w-3.5 text-[#D9F99D]" /> Google Play
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
