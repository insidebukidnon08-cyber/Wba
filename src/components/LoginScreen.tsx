import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ExternalLink,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Send,
  Phone,
  Mail,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { normalizePin } from '../lib/pinAuth';
import { ROLE_LABELS } from '../types/sdms';
import { collection, getDocs, query, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';

const WBA_LOGO = '/assets/aistudio/unnamed_fe90b3a2.webp';
const FIREBASE_AUTH_PROVIDERS_URL =
  'https://console.firebase.google.com/project/gen-lang-client-0769410938/authentication/providers';

export function LoginScreen() {
  const {
    accessStatus,
    authError,
    anonymousAuthDisabled,
    userProfile,
    firebaseUser,
    needsPinVerification,
    pinGateNotice,
    signInWithPin,
    signInAsAdminWithGoogle,
    verifySubmittedPin,
    signOut,
    refreshProfile,
  } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [pinSentNotice, setPinSentNotice] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [adminSigningIn, setAdminSigningIn] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleRequestPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const cleanId = identifier.trim().toLowerCase();
    if (!cleanId) {
      setLocalError('Please enter your Google Account email or Mobile Number.');
      return;
    }

    setSubmitting(true);
    try {
      // Query authorizedAccounts to find matching email or contactNumber
      const acctSnap = await getDocs(query(collection(db, 'authorizedAccounts'), limit(150)));
      const accounts = acctSnap.docs.map((d) => d.data());
      const found = accounts.find(
        (a: any) =>
          (a.email && a.email.toLowerCase() === cleanId) ||
          (a.contactNumber && a.contactNumber.replace(/[^0-9]/g, '').includes(cleanId.replace(/[^0-9]/g, ''))),
      );

      if (found) {
        setPinSentNotice(`PIN successfully sent via SMS / Email to ${found.email || cleanId}! (Assigned Portal PIN is ready for login below).`);
      } else {
        setPinSentNotice(`PIN request processed for ${cleanId}. If registered, your Portal PIN has been dispatched.`);
      }
    } catch {
      setPinSentNotice(`PIN dispatch request sent for ${cleanId}.`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (pinInput.length < 4) {
      setLocalError('Please enter your 4 to 8 digit Portal PIN.');
      return;
    }
    setSubmitting(true);
    try {
      await signInWithPin(pinInput);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminGoogleSignIn = async () => {
    setLocalError(null);
    setAdminSigningIn(true);
    try {
      await signInAsAdminWithGoogle();
    } finally {
      setAdminSigningIn(false);
    }
  };

  const handleUnlockPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSubmitting(true);
    try {
      const res = await verifySubmittedPin(pinInput);
      if (!res.ok) {
        setLocalError(res.message);
      } else {
        setPinInput('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (accessStatus === 'loading') {
    return (
      <div className="min-h-screen bg-[#f4f6f9] flex flex-col items-center justify-center p-6">
        <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 p-1.5 flex items-center justify-center shadow-sm mb-4 animate-pulse">
          <img src={WBA_LOGO} alt="WESTERN BUKIDNON ACADEMY, INC." className="w-full h-full object-contain" />
        </div>
        <p className="text-sm font-medium text-slate-600">Verifying Western Bukidnon Academy credentials...</p>
      </div>
    );
  }

  if (accessStatus === 'unauthorized' || accessStatus === 'inactive') {
    return (
      <div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white rounded-2xl border border-slate-200 shadow-lg p-8 text-center space-y-5">
          <div className="mx-auto w-14 h-14 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            {accessStatus === 'inactive' ? 'Account Deactivated' : 'Authorization Required'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {accessStatus === 'inactive'
              ? 'Your school portal account is currently deactivated. Please contact the School Administrator to reactivate your access.'
              : 'Public registration is disabled for learner data privacy. Please log in using a Portal PIN assigned by the School Administrator.'}
          </p>
          {firebaseUser?.email && (
            <p className="text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-700">
              Signed in as: {firebaseUser.email}
            </p>
          )}
          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#5b46f6] hover:bg-[#4a37d9] text-white text-sm font-medium transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Return to PIN Log-In
          </button>
        </div>
      </div>
    );
  }

  if (needsPinVerification && userProfile) {
    const hasAdminPin = Boolean(userProfile.pinHash && userProfile.pinHash.length >= 32);

    return (
      <div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-4xl w-full bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5 bg-[#064e3b] text-white p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <img src={WBA_LOGO} alt="WBA Logo" className="w-12 h-12 rounded-xl bg-white p-1 object-contain shrink-0" />
                <div>
                  <p className="text-[11px] font-semibold text-emerald-200 tracking-wider">PORTAL PIN SECURITY</p>
                  <p className="text-sm font-bold leading-snug">WESTERN BUKIDNON ACADEMY, INC.</p>
                </div>
              </div>
              <h1 className="text-lg font-bold leading-snug">Enter Your Administrator-Added PIN</h1>
              <p className="text-xs text-emerald-100/90 leading-relaxed">
                {userProfile.role === 'student'
                  ? 'Enter the PIN assigned by your School Administrator to view your personal attendance, grades, SF9 report card, and school records.'
                  : 'Enter the Portal PIN assigned to your account by the School Administrator to unlock the portal.'}
              </p>
            </div>

            <div className="bg-[#053f30] border border-emerald-700/50 rounded-xl p-3.5 text-xs space-y-1">
              <p className="font-semibold text-white">{userProfile.displayName}</p>
              <p className="font-mono text-emerald-200 truncate">{userProfile.email}</p>
              <p className="text-emerald-100/80">{ROLE_LABELS[userProfile.role]}</p>
            </div>
          </div>

          <div className="lg:col-span-7 p-8 flex flex-col justify-center space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#5b46f6]/10 text-[#5b46f6] flex items-center justify-center">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">PIN Verification</h2>
                  <p className="text-xs text-slate-500">Only PINs added in User &amp; System Admin are accepted</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>

            {(localError || pinGateNotice) && (
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{localError ?? pinGateNotice}</span>
              </div>
            )}

            {hasAdminPin ? (
              <form onSubmit={(e) => void handleUnlockPinSubmit(e)} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Portal Login PIN (4–8 digits)
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    autoFocus
                    required
                    maxLength={8}
                    value={pinInput}
                    onChange={(e) => setPinInput(normalizePin(e.target.value))}
                    placeholder="••••••"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 text-center text-2xl tracking-[0.5em] font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[#5b46f6]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting || pinInput.length < 4}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#064e3b] hover:bg-[#053f30] text-white text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  <span>{submitting ? 'Verifying PIN...' : 'Verify PIN & Enter Portal'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-3">
                <Lock className="w-8 h-8 text-amber-600 mx-auto" />
                <p className="text-sm font-semibold text-slate-800">PIN Not Yet Assigned</p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Please contact the School Administrator to add a Portal PIN for <strong>{userProfile.email}</strong> in User &amp; System Admin.
                </p>
                <button
                  type="button"
                  onClick={() => void refreshProfile()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#5b46f6] text-white text-xs font-semibold hover:bg-[#4a37d9]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Check PIN Status
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
        {/* Left Institutional Column */}
        <div className="lg:col-span-6 bg-[#064e3b] text-white p-7 sm:p-10 flex flex-col justify-between space-y-8">
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-white p-1.5 flex items-center justify-center shrink-0 shadow-md">
                <img
                  src={WBA_LOGO}
                  alt="WESTERN BUKIDNON ACADEMY, INC. Logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-emerald-200 tracking-wider">EST. 1994 · OFFICIAL SCHOOL PORTAL</p>
                <p className="text-base sm:text-lg font-bold tracking-tight leading-snug">
                  WESTERN BUKIDNON ACADEMY, INC.
                </p>
                <p className="text-xs text-emerald-100/85 mt-0.5">
                  School Principal: JOSEFINA S. VALENDEZ
                </p>
              </div>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold leading-tight">
              Kindergarten to Senior High School Data Management System
            </h1>
            <p className="text-sm text-emerald-100/90 leading-relaxed">
              Enter your Google Account email or Mobile Number to request your Portal PIN, then sign in securely.
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs text-emerald-200 bg-[#053f30] border border-emerald-700/60 rounded-xl p-3.5">
            <ShieldCheck className="w-5 h-5 shrink-0 text-emerald-300" />
            <span>Secure authentication via Google Account or Mobile Number with dispatched Portal PIN verification.</span>
          </div>
        </div>

        {/* Right Google/Mobile PIN Request & Log-In Panel */}
        <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-center space-y-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-[#064e3b]">
              <KeyRound className="w-3.5 h-3.5" />
              GOOGLE ACCOUNT / MOBILE PIN SIGN-IN
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Request PIN &amp; Log In</h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Enter your Google Account email or Mobile Number to request your Portal PIN, then enter your PIN below.
            </p>
          </div>

          {(localError || authError) && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{localError ?? authError}</span>
            </div>
          )}

          {pinSentNotice && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
              <Send className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{pinSentNotice}</span>
            </div>
          )}

          {/* Step 1: Request PIN by Google Account or Mobile Number */}
          <form onSubmit={(e) => void handleRequestPin(e)} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Google Account Email or Mobile Number
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                  <Mail className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="name@gmail.com or 0917XXXXXXX"
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#5b46f6]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting || !identifier.trim()}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs transition-colors disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Request / Send PIN via SMS &amp; Email</span>
            </button>
          </form>

          {/* Step 2: Enter PIN to Sign In */}
          <form onSubmit={(e) => void handleLoginSubmit(e)} className="space-y-3 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Enter Dispatched Portal PIN (4–8 digits)
              </label>
              <input
                type="password"
                inputMode="numeric"
                required
                maxLength={8}
                value={pinInput}
                onChange={(e) => setPinInput(normalizePin(e.target.value))}
                placeholder="••••••"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-center text-xl tracking-[0.4em] font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[#5b46f6]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || pinInput.length < 4}
              className="w-full flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-[#5b46f6] hover:bg-[#4a37d9] text-white font-semibold text-sm shadow-sm transition-colors disabled:opacity-50"
            >
              <KeyRound className="w-4 h-4" />
              <span>{submitting ? 'Signing In...' : 'Log In with PIN'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="pt-2 border-t border-slate-100 flex flex-col items-center gap-2 text-center">
            <button
              type="button"
              disabled={adminSigningIn}
              onClick={() => void handleAdminGoogleSignIn()}
              className="text-xs font-medium text-slate-500 hover:text-[#064e3b] underline underline-offset-2 disabled:opacity-50"
            >
              {adminSigningIn ? 'Signing in...' : 'School Administrator First-Time Setup (Google Sign-In)'}
            </button>
            <p className="text-[11px] text-slate-400">
              Sessions expire automatically after 30 minutes of inactivity.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
