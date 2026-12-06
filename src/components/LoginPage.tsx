import React, { useState } from 'react';
import { signInMerchant, registerMerchant, formatAuthError } from '../db/firebase';

interface LoginPageProps {
  onLoginSuccess?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [identifier, setIdentifier] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [lang, setLang] = useState<'EN' | 'HI'>('EN');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isHi = lang === 'HI';

  const switchMode = (nextMode: 'signin' | 'register') => {
    setMode(nextMode);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedId = identifier.trim();
    if (!trimmedId) {
      setErrorMsg(isHi ? 'कृपया यूज़रनेम या ईमेल दर्ज करें।' : 'Please enter your username or email.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg(
        isHi
          ? 'पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।'
          : 'Password must be at least 6 characters.'
      );
      return;
    }

    if (mode === 'register' && password !== confirmPassword) {
      setErrorMsg(
        isHi ? 'दोनों पासवर्ड मेल नहीं खाते।' : 'Passwords do not match.'
      );
      return;
    }

    setIsLoading(true);
    try {
      if (mode === 'signin') {
        await signInMerchant(trimmedId, password);
      } else {
        await registerMerchant(trimmedId, password, businessName);
      }
      onLoginSuccess?.();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-[#050507] text-slate-100 flex flex-col min-h-screen pt-safe pb-safe font-sans antialiased selection:bg-[#D4AF37]/30 selection:text-white">
      <main className="flex flex-col relative w-full min-h-screen overflow-hidden bg-[#050507]">
        {/* Ambient Top Glow */}
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[520px] h-[480px] subtle-glow pointer-events-none" />

        <div className="flex flex-col w-full max-w-md mx-auto min-h-screen px-4 pb-6 pt-1 relative z-10">
          {/* Top Navigation & Language Switcher */}
          <div className="flex items-center justify-between pt-2 pb-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-900/80 border border-zinc-800 text-[11px] text-zinc-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              <span>Cloud Sync Ready</span>
            </div>
            <button
              onClick={() => setLang((l) => (l === 'EN' ? 'HI' : 'EN'))}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-900/80 border border-zinc-800 text-zinc-300 hover:border-zinc-700 hover:text-white transition-all text-[11.5px] font-medium tracking-wide shadow-sm group cursor-pointer"
              type="button"
            >
              <span className="material-symbols-outlined text-[15px] text-zinc-400 group-hover:text-white transition-colors">
                language
              </span>
              <span>{lang === 'EN' ? 'EN • हिंदी' : 'हिंदी • EN'}</span>
              <span className="material-symbols-outlined text-[14px] text-zinc-500">expand_more</span>
            </button>
          </div>

          {/* Executive Brand Header */}
          <div className="flex flex-col items-center text-center mt-2 mb-5">
            <div className="relative mb-3 flex items-center justify-center">
              <div className="relative w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-700/60 flex items-center justify-center shadow-xl shadow-black/40 ring-1 ring-white/10">
                <span
                  className="material-symbols-outlined text-[28px] text-zinc-100"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  account_balance_wallet
                </span>
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-zinc-900/90 border border-zinc-800 text-zinc-300 mb-2.5 shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="text-[10.5px] font-semibold tracking-wider uppercase text-zinc-300 font-sans">
                Khata Enterprise
              </span>
            </div>
            <h1 className="text-[24px] font-bold tracking-tight text-white mb-1.5 font-sans">
              {isHi ? 'डिजिटल खाता' : 'Digital Khata'}
            </h1>
            <p className="text-[12.5px] text-zinc-400 font-normal tracking-normal max-w-[300px] leading-relaxed">
              {isHi
                ? 'सभी डिवाइस पर एक ही यूज़रनेम और पासवर्ड से रियल-टाइम सिंक'
                : 'Sign in with the same Username/Email & Password on any device to sync your ledger'}
            </p>
          </div>

          {/* Auth Card */}
          <div className="dark-card rounded-2xl p-5 backdrop-blur-2xl space-y-4 mb-4 relative overflow-hidden">
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-950/90 border border-zinc-800">
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={`py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-white text-zinc-950 shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {isHi ? 'साइन इन' : 'Sign In'}
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-zinc-950 shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {isHi ? 'नया खाता बनाएं' : 'Create Account'}
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-950/50 border border-red-800/70 text-red-200 text-xs flex items-start gap-2">
                <span className="material-symbols-outlined text-[16px] text-red-400 shrink-0 mt-0.5">
                  error
                </span>
                <span className="leading-relaxed">{errorMsg}</span>
              </div>
            )}

            <form className="space-y-3.5 relative z-10" onSubmit={handleSubmit}>
              {/* Username / Email */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11.5px] font-medium tracking-wide text-zinc-300">
                    {isHi ? 'यूज़रनेम, फ़ोन या ईमेल' : 'Username, Phone or Email'}
                  </label>
                  <span className="text-[10px] text-zinc-500 tracking-wide uppercase font-medium">
                    Sync ID
                  </span>
                </div>
                <div className="relative flex items-center group">
                  <span className="material-symbols-outlined absolute left-3.5 text-[18px] text-zinc-500 group-focus-within:text-zinc-200 transition-colors pointer-events-none">
                    person
                  </span>
                  <input
                    autoComplete="username"
                    className="w-full py-3 pl-10 pr-4 rounded-xl bg-zinc-950/80 border border-zinc-800 text-zinc-100 placeholder-zinc-500 text-[13.5px] font-medium focus:outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500/30 transition-all"
                    placeholder="e.g. patel_kirana or you@email.com"
                    required
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                  />
                </div>
              </div>

              {/* Optional Store Display Name on Register */}
              {mode === 'register' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-[11.5px] font-medium tracking-wide text-zinc-300">
                      {isHi ? 'दुकान / व्यापार का नाम (वैकल्पिक)' : 'Store / Business Name (Optional)'}
                    </label>
                  </div>
                  <div className="relative flex items-center group">
                    <span className="material-symbols-outlined absolute left-3.5 text-[18px] text-zinc-500 group-focus-within:text-zinc-200 transition-colors pointer-events-none">
                      storefront
                    </span>
                    <input
                      className="w-full py-3 pl-10 pr-4 rounded-xl bg-zinc-950/80 border border-zinc-800 text-zinc-100 placeholder-zinc-500 text-[13.5px] font-medium focus:outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500/30 transition-all"
                      placeholder="e.g. Patel Kirana Store"
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {/* Password Field */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11.5px] font-medium tracking-wide text-zinc-300">
                    {isHi ? 'पासवर्ड (कम से कम 6 अक्षर)' : 'Password (min. 6 characters)'}
                  </label>
                  <span className="text-[10px] text-zinc-500 tracking-wide">Firebase Auth</span>
                </div>
                <div className="relative flex items-center group">
                  <span className="material-symbols-outlined absolute left-3.5 text-[18px] text-zinc-500 group-focus-within:text-zinc-200 transition-colors pointer-events-none">
                    lock
                  </span>
                  <input
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    className="w-full py-3 pl-10 pr-10 rounded-xl bg-zinc-950/80 border border-zinc-800 text-zinc-100 placeholder-zinc-500 text-[13.5px] font-medium tracking-wider focus:outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500/30 transition-all"
                    id="password-input"
                    placeholder="Enter your password"
                    required
                    minLength={6}
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    aria-label="Toggle password visibility"
                    className="absolute right-3.5 p-1 text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer"
                    id="toggle-password-btn"
                    onClick={() => setShowPassword(!showPassword)}
                    type="button"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Confirm Password on Register */}
              {mode === 'register' && (
                <div>
                  <label className="block text-[11.5px] font-medium tracking-wide text-zinc-300 mb-1.5">
                    {isHi ? 'पासवर्ड की पुष्टि करें' : 'Confirm Password'}
                  </label>
                  <div className="relative flex items-center group">
                    <span className="material-symbols-outlined absolute left-3.5 text-[18px] text-zinc-500 group-focus-within:text-zinc-200 transition-colors pointer-events-none">
                      verified_user
                    </span>
                    <input
                      autoComplete="new-password"
                      className="w-full py-3 pl-10 pr-4 rounded-xl bg-zinc-950/80 border border-zinc-800 text-zinc-100 placeholder-zinc-500 text-[13.5px] font-medium tracking-wider focus:outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500/30 transition-all"
                      placeholder="Re-enter your password"
                      required
                      minLength={6}
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {/* Help Information */}
              <div className="flex items-center justify-end pt-0.5 text-[12.5px]">
                <a
                  className="text-zinc-400 hover:text-white text-[12px] font-medium transition-colors cursor-pointer"
                  href="#info"
                  onClick={(e) => {
                    e.preventDefault();
                    alert(
                      'Create an account once using a Username (or Email) and Password (min 6 characters). Then sign in with the exact same Username/Email and Password on your other devices to sync automatically.'
                    );
                  }}
                >
                  {isHi ? 'मदद चाहिए?' : 'How multi-device sync works?'}
                </a>
              </div>

              {/* Primary CTA Button */}
              <div className="pt-1">
                <button
                  disabled={isLoading}
                  className="w-full py-3 px-4 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-[13.5px] tracking-tight flex items-center justify-center gap-2 transition-all shadow-lg active:scale-[0.98] cursor-pointer disabled:opacity-75"
                  type="submit"
                >
                  {isLoading ? (
                    <span className="inline-block w-4 h-4 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin"></span>
                  ) : (
                    <>
                      <span>
                        {mode === 'signin'
                          ? isHi
                            ? 'खाता में साइन इन करें'
                            : 'Sign In to Khata'
                          : isHi
                          ? 'नया खाता बनाएं'
                          : 'Create Synced Khata'}
                      </span>
                      <span className="material-symbols-outlined text-[17px]">arrow_forward</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Trust Badges & Mode Switch Footer */}
          <div className="flex flex-col items-center space-y-3.5 text-center mt-auto pt-4">
            <div className="flex items-center justify-center flex-wrap gap-2 px-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-900/70 border border-zinc-800 text-zinc-400 text-[11px] shadow-sm">
                <span
                  className="material-symbols-outlined text-[13px] text-emerald-400"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  cloud_sync
                </span>
                <span>Multi-Device Cloud Sync</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-900/70 border border-zinc-800 text-zinc-400 text-[11px] shadow-sm">
                <span className="material-symbols-outlined text-[13px] text-zinc-400">offline_bolt</span>
                <span>Offline-First Storage</span>
              </div>
            </div>

            <p className="text-[12.5px] text-zinc-400">
              {mode === 'signin' ? (
                <>
                  {isHi ? 'नया व्यापारी खाता?' : 'New business merchant?'}{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="text-white hover:text-zinc-300 font-semibold hover:underline underline-offset-4 transition-colors ml-1 inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    {isHi ? 'नया खाता रजिस्टर करें' : 'Register New Business Khata'}
                    <span className="material-symbols-outlined text-[13px]">north_east</span>
                  </button>
                </>
              ) : (
                <>
                  {isHi ? 'पहले से खाता है?' : 'Already have an account?'}{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="text-white hover:text-zinc-300 font-semibold hover:underline underline-offset-4 transition-colors ml-1 inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    {isHi ? 'साइन इन करें' : 'Sign In instead'}
                    <span className="material-symbols-outlined text-[13px]">arrow_forward</span>
                  </button>
                </>
              )}
            </p>

            <span className="text-[10px] text-zinc-600 tracking-wider uppercase font-medium">
              Authenticated Ledger • Offline-First + Cloud Synced
            </span>
          </div>
        </div>
      </main>
    </div>
  );
};
