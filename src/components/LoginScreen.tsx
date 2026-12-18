import React, { useState, useRef, useEffect } from 'react';
import {
  Check,
  X,
  KeyRound,
  ShieldAlert,
  Loader2,
  Lock,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { normalizePin } from '../lib/pinAuth';
import type { PinPass } from '../types/sdms';

const WBA_LOGO = '/assets/aistudio/unnamed_fe90b3a2.webp';
const FIREBASE_AUTH_PROVIDERS_URL =
  'https://console.firebase.google.com/project/gen-lang-client-0769410938/authentication/providers';

export function LoginScreen() {
  const {
    accessStatus,
    anonymousAuthDisabled,
    firebaseUser,
    needsPinVerification,
    pinGateNotice,
    verifyPortalPin,
    completePortalPinLogin,
    signInAsAdminWithGoogle,
    verifySubmittedPin,
    signOut,
  } = useAuth();

  const [pin, setPin] = useState('');
  const [verifyState, setVerifyState] = useState<'input' | 'verifying' | 'success' | 'wrong'>('input');
  const [verifiedAccount, setVerifiedAccount] = useState<PinPass | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [adminMode, setAdminMode] = useState(false);
  const [adminSigningIn, setAdminSigningIn] = useState(false);
  const [completing, setCompleting] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);

  // Auto-focus input when in input mode
  useEffect(() => {
    if (verifyState === 'input') {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [verifyState]);

  // Handle PIN verification
  const handleVerify = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanPin = pin.trim();
    if (cleanPin.length < 4) {
      setErrorMessage('Please enter your 4 to 8 digit Portal PIN.');
      setVerifyState('wrong');
      return;
    }

    setVerifyState('verifying');
    setErrorMessage('');

    try {
      if (needsPinVerification) {
        // Active session waiting for PIN unlock
        const res = await verifySubmittedPin(cleanPin);
        if (res.ok) {
          setVerifyState('success');
        } else {
          setErrorMessage(res.message || 'Incorrect PIN. Please enter the PIN assigned by the Administrator.');
          setVerifyState('wrong');
        }
      } else {
        // Pure PIN portal sign-in
        const res = await verifyPortalPin(cleanPin);
        if (res.ok && res.account) {
          setVerifiedAccount(res.account);
          setVerifyState('success');
        } else {
          setErrorMessage(res.message || 'Incorrect PIN. The entered PIN was not found or is not registered.');
          setVerifyState('wrong');
        }
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'PIN verification failed. Please try again.');
      setVerifyState('wrong');
    }
  };

  // Handle Continue button click on Success card (matches user reference image)
  const handleContinue = async () => {
    setCompleting(true);
    try {
      if (!needsPinVerification) {
        await completePortalPinLogin();
      }
      // If needsPinVerification, verifying already unlocked the session in AuthContext
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to complete sign-in.');
      setVerifyState('wrong');
    } finally {
      setCompleting(false);
    }
  };

  // Handle WRONG PIN button click to reset and try again
  const handleReset = () => {
    setPin('');
    setErrorMessage('');
    setVerifiedAccount(null);
    setVerifyState('input');
  };

  // Keypad button click
  const handleKeypadPress = (val: string) => {
    if (val === 'clear') {
      setPin('');
    } else if (val === 'backspace') {
      setPin((prev) => prev.slice(0, -1));
    } else if (pin.length < 8) {
      setPin((prev) => normalizePin(prev + val));
    }
  };

  const handleAdminGoogleSignIn = async () => {
    setAdminSigningIn(true);
    try {
      await signInAsAdminWithGoogle();
    } finally {
      setAdminSigningIn(false);
    }
  };

  if (accessStatus === 'loading') {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex flex-col items-center justify-center p-6">
        <div className="w-20 h-20 rounded-2xl bg-white border border-slate-200 p-2 flex items-center justify-center shadow-sm mb-4 animate-pulse">
          <img src={WBA_LOGO} alt="WESTERN BUKIDNON ACADEMY, INC." className="w-full h-full object-contain" />
        </div>
        <p className="text-sm font-medium text-slate-600">Verifying Western Bukidnon Academy portal...</p>
      </div>
    );
  }

  if (accessStatus === 'unauthorized' || accessStatus === 'inactive') {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-100 shadow-xl p-8 text-center space-y-6">
          <div className="mx-auto w-16 h-16 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center ring-8 ring-amber-50/50">
            <Lock className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            {accessStatus === 'inactive' ? 'Account Deactivated' : 'Authorization Required'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {accessStatus === 'inactive'
              ? 'Your school portal account is currently deactivated. Please contact the School Administrator to reactivate your access.'
              : 'Please enter a valid Portal PIN assigned by the School Administrator.'}
          </p>
          {firebaseUser?.email && (
            <p className="text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700">
              Account: {firebaseUser.email}
            </p>
          )}
          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full py-3.5 px-6 rounded-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold text-sm transition-all shadow-md"
          >
            Return to PIN Entry
          </button>
        </div>
      </div>
    );
  }

  // Card background container
  return (
    <div className="min-h-screen bg-[#f1f5f9] flex flex-col items-center justify-center p-4 sm:p-6 font-sans">
      {/* 1. SUCCESS CARD: Exact match to user attachment IMG_20261218_134045_32d59f70.jpg */}
      {verifyState === 'success' && (
        <div className="max-w-sm w-full bg-white rounded-[32px] border border-slate-100 shadow-2xl p-8 sm:p-10 text-center space-y-7 animate-in fade-in zoom-in-95 duration-200">
          {/* Centered green circle with white checkmark */}
          <div className="w-16 h-16 rounded-full bg-[#16a34a] text-white flex items-center justify-center mx-auto shadow-md ring-8 ring-emerald-50">
            <Check className="w-8 h-8 stroke-[3.5]" />
          </div>

          {/* Verification Complete! heading */}
          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold text-[#16a34a] tracking-tight">
              Verification Complete!
            </h2>
            <p className="text-sm text-slate-500 font-normal">
              Your account has been verified successfully.
            </p>
          </div>

          {/* Account Details if present */}
          {verifiedAccount && (
            <div className="py-2.5 px-4 bg-slate-50 rounded-2xl border border-slate-100 text-left text-xs space-y-0.5">
              <p className="font-semibold text-slate-800 truncate">{verifiedAccount.displayName}</p>
              <p className="text-slate-500 font-mono text-[11px] truncate">{verifiedAccount.email}</p>
              <span className="inline-block px-2 py-0.5 mt-1 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase tracking-wider">
                {verifiedAccount.role}
              </span>
            </div>
          )}

          {/* Rounded blue Continue button */}
          <button
            type="button"
            onClick={() => void handleContinue()}
            disabled={completing}
            className="w-full py-3.5 px-6 rounded-full bg-[#2563eb] hover:bg-[#1d4ed8] active:bg-[#1e40af] text-white font-semibold text-base shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-75 cursor-pointer"
          >
            {completing ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Entering Portal...</span>
              </>
            ) : (
              <span>Continue</span>
            )}
          </button>
        </div>
      )}

      {/* 2. WRONG CARD: Prominent red WRONG PIN - TRY AGAIN button */}
      {verifyState === 'wrong' && (
        <div className="max-w-sm w-full bg-white rounded-[32px] border border-slate-100 shadow-2xl p-8 sm:p-10 text-center space-y-7 animate-in fade-in zoom-in-95 duration-200">
          {/* Centered red circle with white X */}
          <div className="w-16 h-16 rounded-full bg-rose-600 text-white flex items-center justify-center mx-auto shadow-md ring-8 ring-rose-50">
            <X className="w-8 h-8 stroke-[3.5]" />
          </div>

          {/* Verification Failed heading */}
          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold text-rose-600 tracking-tight">
              Verification Failed
            </h2>
            <p className="text-sm text-slate-500 font-normal leading-relaxed">
              {errorMessage || 'The PIN you entered is incorrect or not registered by the School Administrator.'}
            </p>
          </div>

          {/* WRONG PIN - TRY AGAIN button */}
          <button
            type="button"
            onClick={handleReset}
            className="w-full py-3.5 px-6 rounded-full bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-bold text-base shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider"
          >
            WRONG PIN — TRY AGAIN
          </button>
        </div>
      )}

      {/* 3. INITIAL SCREEN: ONLY THE LOGO AND THE PIN INPUT */}
      {(verifyState === 'input' || verifyState === 'verifying') && (
        <div className="max-w-sm w-full bg-white rounded-[32px] border border-slate-100 shadow-2xl p-8 sm:p-10 text-center space-y-7 animate-in fade-in duration-200">
          {/* School Logo only */}
          <div className="space-y-3">
            <div className="w-24 h-24 mx-auto rounded-3xl p-2.5 bg-white shadow-md border border-slate-100 flex items-center justify-center">
              <img
                src={WBA_LOGO}
                alt="Western Bukidnon Academy, Inc."
                className="w-full h-full object-contain"
              />
            </div>
            <div className="space-y-0.5">
              <h1 className="text-base font-bold text-slate-800 tracking-tight">
                WESTERN BUKIDNON ACADEMY, INC.
              </h1>
              <p className="text-xs text-slate-400 font-medium">
                Enter your Administrator-assigned PIN
              </p>
            </div>
          </div>

          {pinGateNotice && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 text-left">
              {pinGateNotice}
            </div>
          )}

          {anonymousAuthDisabled && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-left space-y-2">
              <div className="flex items-center gap-2 text-amber-800 font-semibold text-xs">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                <span>Anonymous Sign-in Required</span>
              </div>
              <p className="text-[11px] text-amber-700 leading-relaxed">
                To sign in with pure PIN, please enable <strong>Anonymous</strong> under Sign-in providers in your Firebase Authentication Console.
              </p>
              <a
                href={FIREBASE_AUTH_PROVIDERS_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900 underline"
              >
                Open Firebase Auth Providers
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}

          {/* PIN Input Form */}
          <form onSubmit={(e) => void handleVerify(e)} className="space-y-5">
            <div className="space-y-2">
              <input
                ref={inputRef}
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="one-time-code"
                required
                maxLength={8}
                value={pin}
                onChange={(e) => setPin(normalizePin(e.target.value))}
                placeholder="••••••"
                disabled={verifyState === 'verifying'}
                className="w-full py-3 px-4 text-center text-3xl font-mono font-bold tracking-[0.45em] rounded-2xl border-2 border-slate-200 focus:border-[#2563eb] focus:ring-4 focus:ring-blue-100 outline-none transition-all placeholder:text-slate-300 disabled:opacity-50"
              />
              <p className="text-[11px] text-slate-400 font-medium">
                {pin.length > 0 ? `${pin.length} digits entered` : '4 to 8 digits'}
              </p>
            </div>

            {/* Quick Numeric Keypad for convenience on touch & mobile */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleKeypadPress(digit)}
                  disabled={verifyState === 'verifying'}
                  className="py-3 rounded-2xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200 text-slate-800 text-lg font-bold font-mono transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleKeypadPress('clear')}
                disabled={verifyState === 'verifying' || pin.length === 0}
                className="py-3 rounded-2xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200 text-slate-400 text-xs font-semibold uppercase transition-colors disabled:opacity-40 cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => handleKeypadPress('0')}
                disabled={verifyState === 'verifying'}
                className="py-3 rounded-2xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200 text-slate-800 text-lg font-bold font-mono transition-colors disabled:opacity-50 cursor-pointer"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => handleKeypadPress('backspace')}
                disabled={verifyState === 'verifying' || pin.length === 0}
                className="py-3 rounded-2xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200 text-slate-500 text-sm font-semibold transition-colors disabled:opacity-40 cursor-pointer flex items-center justify-center"
                aria-label="Backspace"
              >
                ⌫
              </button>
            </div>

            {/* Verify PIN button */}
            <button
              type="submit"
              disabled={verifyState === 'verifying' || pin.length < 4}
              className="w-full py-3.5 px-6 rounded-full bg-[#2563eb] hover:bg-[#1d4ed8] active:bg-[#1e40af] text-white font-semibold text-base shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
            >
              {verifyState === 'verifying' ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Verifying PIN...</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  <span>Verify PIN</span>
                </>
              )}
            </button>
          </form>

          {/* Subtle emergency Admin login toggle */}
          <div className="pt-2 border-t border-slate-100">
            {!adminMode ? (
              <button
                type="button"
                onClick={() => setAdminMode(true)}
                className="text-[11px] text-slate-400 hover:text-slate-600 transition-colors"
              >
                School Administrator Google Setup
              </button>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={adminSigningIn}
                  onClick={() => void handleAdminGoogleSignIn()}
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
                >
                  {adminSigningIn ? 'Connecting to Google...' : 'Sign in as Admin (insidebukidnon08@gmail.com)'}
                </button>
                <button
                  type="button"
                  onClick={() => setAdminMode(false)}
                  className="text-[10px] text-slate-400 hover:text-slate-600 block mx-auto"
                >
                  Cancel Admin Setup
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
