import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  logOutUser,
  OperationType,
  signInAnon,
  signInWithGoogle,
} from '../lib/firebase';
import { hashPinOnly, isValidPinFormat, verifyPinAgainstHash } from '../lib/pinAuth';
import type { AuthorizedAccount, PinPass, UserProfile, UserRole } from '../types/sdms';

const BOOTSTRAP_ADMIN_EMAIL = 'insidebukidnon08@gmail.com';
const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

export type AccessStatus = 'loading' | 'unauthenticated' | 'authorized' | 'unauthorized' | 'inactive';

interface PinVerificationResult {
  ok: boolean;
  message: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  accessStatus: AccessStatus;
  authError: string | null;
  anonymousAuthDisabled: boolean;
  needsPinVerification: boolean;
  pinGateNotice: string | null;
  signInWithPin: (pin: string) => Promise<void>;
  verifyPortalPin: (pin: string) => Promise<{ ok: boolean; message?: string; account?: PinPass }>;
  completePortalPinLogin: () => Promise<void>;
  signInAsAdminWithGoogle: () => Promise<void>;
  verifySubmittedPin: (pin: string) => Promise<PinVerificationResult>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasRole: (...roles: UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [accessStatus, setAccessStatus] = useState<AccessStatus>('loading');
  const [authError, setAuthError] = useState<string | null>(null);
  const [anonymousAuthDisabled, setAnonymousAuthDisabled] = useState(false);
  const [sessionPinPassed, setSessionPinPassed] = useState(false);
  const [pinGateNotice, setPinGateNotice] = useState<string | null>(null);

  const pinLoginInProgressRef = useRef(false);
  const idleTimerRef = useRef<number | null>(null);
  const pendingPinSessionRef = useRef<{ cred: { user: User }; pass: PinPass; pinHash: string } | null>(null);

  const checkAndUnlockPin = useCallback(
    async (profile: UserProfile, isBootstrapAdmin: boolean): Promise<boolean> => {
      const hasAdminPin = Boolean(profile.pinHash && profile.pinHash.length >= 32);

      // Bootstrap Admin enters directly unless an Admin PIN has been explicitly set for them
      if (isBootstrapAdmin && !hasAdminPin) {
        setSessionPinPassed(true);
        setPinGateNotice(null);
        return true;
      }

      if (!hasAdminPin) {
        setSessionPinPassed(false);
        setPinGateNotice(
          'No Login PIN has been assigned to your account yet. Please ask the School Administrator to set your Portal PIN in User & System Admin.',
        );
        return false;
      }

      if (profile.pinVerified === true) {
        setSessionPinPassed(true);
        setPinGateNotice(null);
        return true;
      }

      setSessionPinPassed(false);
      setPinGateNotice(null);
      return false;
    },
    [],
  );

  const resolveUserProfile = useCallback(
    async (user: User) => {
      const userRef = doc(db, 'users', user.uid);

      // Branch 1: PIN-Only Session (Firebase Anonymous session bound to a verified PinPass)
      if (user.isAnonymous) {
        try {
          const existingSnap = await getDoc(userRef);
          if (!existingSnap.exists()) {
            setUserProfile(null);
            setAccessStatus('unauthenticated');
            setSessionPinPassed(false);
            return;
          }

          const data = existingSnap.data() as UserProfile;
          if (!data.active || !data.pinVerified || !data.pinHash || data.pinHash.length !== 64) {
            setUserProfile(null);
            setAccessStatus('unauthenticated');
            setSessionPinPassed(false);
            return;
          }

          const passSnap = await getDoc(doc(db, 'pinPasses', data.pinHash));
          if (!passSnap.exists()) {
            setUserProfile(null);
            setAccessStatus('unauthenticated');
            setSessionPinPassed(false);
            return;
          }

          const pass = passSnap.data() as PinPass;
          if (!pass.active) {
            setUserProfile(data);
            setAccessStatus('inactive');
            setSessionPinPassed(false);
            return;
          }

          const effectiveProfile: UserProfile = {
            ...data,
            email: pass.email,
            displayName: pass.displayName,
            role: pass.role,
            assignedSection: pass.assignedSection ?? '',
            linkedLearnerId: pass.linkedLearnerId ?? '',
            employeeId: pass.employeeId ?? '',
            position: pass.position ?? '',
            department: pass.department ?? '',
            assignedGrade: pass.assignedGrade ?? '',
            contactNumber: pass.contactNumber ?? '',
            pinVerified: true,
            active: true,
          };

          setUserProfile(effectiveProfile);
          setAccessStatus('authorized');
          setSessionPinPassed(true);
          setPinGateNotice(null);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
        }
        return;
      }

      // Branch 2: Google-authenticated Admin / Verified User
      const emailLower = (user.email ?? '').trim().toLowerCase();
      const isBootstrapAdmin = emailLower === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified;

      try {
        const existingSnap = await getDoc(userRef);
        if (existingSnap.exists()) {
          const data = existingSnap.data() as UserProfile;
          if (!data.active && !isBootstrapAdmin) {
            setUserProfile(data);
            setAccessStatus('inactive');
            return;
          }

          let authAcctPatch: Partial<AuthorizedAccount> = {};
          if (emailLower) {
            try {
              const acctSnap = await getDoc(doc(db, 'authorizedAccounts', emailLower));
              if (acctSnap.exists()) {
                authAcctPatch = acctSnap.data() as AuthorizedAccount;
              }
            } catch {
              // Non-fatal
            }
          }

          const effectiveProfile: UserProfile = isBootstrapAdmin
            ? {
                ...data,
                role: 'admin',
                active: true,
                pinHash: authAcctPatch.pinHash || data.pinHash || '',
              }
            : {
                ...data,
                role: authAcctPatch.role ?? data.role,
                assignedSection: authAcctPatch.assignedSection ?? data.assignedSection ?? '',
                linkedLearnerId: authAcctPatch.linkedLearnerId ?? data.linkedLearnerId ?? '',
                employeeId: authAcctPatch.employeeId ?? data.employeeId ?? '',
                position: authAcctPatch.position ?? data.position ?? '',
                department: authAcctPatch.department ?? data.department ?? '',
                assignedGrade: authAcctPatch.assignedGrade ?? data.assignedGrade ?? '',
                contactNumber: authAcctPatch.contactNumber ?? data.contactNumber ?? '',
                pinHash: authAcctPatch.pinHash || data.pinHash || '',
              };

          setUserProfile(effectiveProfile);
          setAccessStatus('authorized');

          try {
            await updateDoc(userRef, {
              displayName: user.displayName || data.displayName || emailLower,
              lastLoginAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch {
            // Non-fatal
          }

          await checkAndUnlockPin(effectiveProfile, isBootstrapAdmin);
          return;
        }

        if (isBootstrapAdmin) {
          const newProfile: UserProfile = {
            uid: user.uid,
            email: emailLower,
            displayName: user.displayName || 'System Administrator',
            role: 'admin',
            assignedSection: '',
            linkedLearnerId: '',
            employeeId: 'ADMIN-001',
            position: 'System Administrator',
            department: 'Administration',
            assignedGrade: '',
            contactNumber: '',
            pinHash: '',
            pinVerified: true,
            active: true,
            lastLoginAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, newProfile);
          setUserProfile(newProfile);
          setAccessStatus('authorized');
          setSessionPinPassed(true);
          setPinGateNotice(null);
          return;
        }

        if (!emailLower || !user.emailVerified) {
          setUserProfile(null);
          setAccessStatus('unauthorized');
          return;
        }

        const authAcctRef = doc(db, 'authorizedAccounts', emailLower);
        const authAcctSnap = await getDoc(authAcctRef);
        if (!authAcctSnap.exists()) {
          setUserProfile(null);
          setAccessStatus('unauthorized');
          return;
        }

        const acct = authAcctSnap.data() as AuthorizedAccount;
        if (!acct.active) {
          setUserProfile(null);
          setAccessStatus('inactive');
          return;
        }

        const provisionedProfile: UserProfile = {
          uid: user.uid,
          email: emailLower,
          displayName: acct.displayName || user.displayName || emailLower,
          role: acct.role,
          assignedSection: acct.assignedSection ?? '',
          linkedLearnerId: acct.linkedLearnerId ?? '',
          employeeId: acct.employeeId ?? '',
          position: acct.position ?? '',
          department: acct.department ?? '',
          assignedGrade: acct.assignedGrade ?? '',
          contactNumber: acct.contactNumber ?? '',
          pinHash: acct.pinHash ?? '',
          pinVerified: false,
          active: true,
          lastLoginAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(userRef, provisionedProfile);
        setUserProfile(provisionedProfile);
        setAccessStatus('authorized');

        await checkAndUnlockPin(provisionedProfile, false);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
      }
    },
    [checkAndUnlockPin],
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (pinLoginInProgressRef.current) {
        return;
      }
      setAuthError(null);
      setFirebaseUser(user);
      setSessionPinPassed(false);
      setPinGateNotice(null);
      if (!user) {
        setUserProfile(null);
        setAccessStatus('unauthenticated');
        return;
      }
      setAccessStatus('loading');
      try {
        await resolveUserProfile(user);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Failed to verify account access.');
        setAccessStatus('unauthorized');
      }
    });
    return unsubscribe;
  }, [resolveUserProfile]);

  // Automatic idle session expiration
  useEffect(() => {
    if (accessStatus !== 'authorized') {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      return;
    }

    const resetIdleTimer = () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => {
        void logOutUser();
      }, IDLE_TIMEOUT_MS);
    };

    resetIdleTimer();
    const events = ['mousemove', 'keydown', 'click', 'scroll'] as const;
    events.forEach((ev) => window.addEventListener(ev, resetIdleTimer, { passive: true }));
    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetIdleTimer));
    };
  }, [accessStatus]);

  // Pure PIN Login — NO Google Sign-In popup!
  const verifyPortalPin = async (
    pin: string,
  ): Promise<{ ok: boolean; message?: string; account?: PinPass }> => {
    setAuthError(null);
    setAnonymousAuthDisabled(false);
    const cleanedPin = pin.trim();
    if (!isValidPinFormat(cleanedPin)) {
      return { ok: false, message: 'Please enter a valid 4 to 8 digit Portal PIN.' };
    }

    pinLoginInProgressRef.current = true;
    try {
      if (auth.currentUser) {
        await logOutUser().catch(() => {});
      }

      const cred = await signInAnon();
      const pinHash = await hashPinOnly(cleanedPin);
      const passSnap = await getDoc(doc(db, 'pinPasses', pinHash));

      if (!passSnap.exists()) {
        await logOutUser().catch(() => {});
        pendingPinSessionRef.current = null;
        return { ok: false, message: 'Invalid PIN. Please check the PIN assigned by the Administrator.' };
      }

      const pass = passSnap.data() as PinPass;
      if (!pass.active) {
        await logOutUser().catch(() => {});
        pendingPinSessionRef.current = null;
        return { ok: false, message: 'This account is currently deactivated. Please contact the Administrator.' };
      }

      pendingPinSessionRef.current = { cred, pass, pinHash };
      return { ok: true, account: pass };
    } catch (err) {
      if (auth.currentUser) {
        await logOutUser().catch(() => {});
      }
      pendingPinSessionRef.current = null;
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
      if (code === 'auth/admin-restricted-operation' || code === 'auth/operation-not-allowed') {
        setAnonymousAuthDisabled(true);
        return {
          ok: false,
          message: 'PIN-only login requires enabling the Anonymous sign-in provider in Firebase Authentication.',
        };
      }
      return { ok: false, message: err instanceof Error ? err.message : 'Unable to verify PIN.' };
    } finally {
      pinLoginInProgressRef.current = false;
    }
  };

  const completePortalPinLogin = async () => {
    if (!pendingPinSessionRef.current) {
      throw new Error('No verified PIN session to complete.');
    }
    const { cred, pass, pinHash } = pendingPinSessionRef.current;
    const uid = cred.user.uid;
    const userRef = doc(db, 'users', uid);

    const newProfile: UserProfile = {
      uid,
      email: pass.email,
      displayName: pass.displayName,
      role: pass.role,
      assignedSection: pass.assignedSection ?? '',
      linkedLearnerId: pass.linkedLearnerId ?? '',
      employeeId: pass.employeeId ?? '',
      position: pass.position ?? '',
      department: pass.department ?? '',
      assignedGrade: pass.assignedGrade ?? '',
      contactNumber: pass.contactNumber ?? '',
      pinHash,
      pinVerified: true,
      active: true,
      lastLoginAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, newProfile);
    setFirebaseUser(cred.user);
    setUserProfile(newProfile);
    setAccessStatus('authorized');
    setSessionPinPassed(true);
    setPinGateNotice(null);
    pendingPinSessionRef.current = null;
  };

  const signInWithPin = async (pin: string) => {
    const res = await verifyPortalPin(pin);
    if (!res.ok) {
      setAuthError(res.message || 'Invalid PIN.');
      setAccessStatus('unauthenticated');
      return;
    }
    await completePortalPinLogin();
  };

  const signInAsAdminWithGoogle = async () => {
    setAuthError(null);
    setAnonymousAuthDisabled(false);
    try {
      await signInWithGoogle(BOOTSTRAP_ADMIN_EMAIL);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.';
      setAuthError(msg);
    }
  };

  const verifySubmittedPin = async (pin: string): Promise<PinVerificationResult> => {
    if (!userProfile || !firebaseUser) {
      return { ok: false, message: 'Not signed in.' };
    }
    const cleaned = pin.trim();
    if (!isValidPinFormat(cleaned)) {
      return { ok: false, message: 'Please enter a valid 4 to 8 digit PIN.' };
    }
    if (!userProfile.pinHash || userProfile.pinHash.length < 32) {
      return {
        ok: false,
        message: 'No Login PIN has been added by the School Administrator for your account yet.',
      };
    }

    const matched = await verifyPinAgainstHash(userProfile.email, cleaned, userProfile.pinHash);
    if (!matched) {
      return { ok: false, message: 'Incorrect PIN. Please check the PIN assigned by the Administrator.' };
    }

    try {
      await updateDoc(doc(db, 'users', userProfile.uid), {
        pinVerified: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userProfile.uid}`);
    }

    setUserProfile((prev) => (prev ? { ...prev, pinVerified: true } : prev));
    setSessionPinPassed(true);
    setPinGateNotice(null);
    return { ok: true, message: 'PIN verified. Entering portal...' };
  };

  const signOut = async () => {
    if (userProfile) {
      try {
        await updateDoc(doc(db, 'users', userProfile.uid), {
          pinVerified: false,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-fatal
      }
    }
    await logOutUser();
    setUserProfile(null);
    setAccessStatus('unauthenticated');
    setSessionPinPassed(false);
    setPinGateNotice(null);
  };

  const refreshProfile = async () => {
    if (firebaseUser) {
      await resolveUserProfile(firebaseUser);
    }
  };

  const hasRole = (...roles: UserRole[]) => {
    if (!userProfile) return false;
    return roles.includes(userProfile.role);
  };

  const needsPinVerification =
    accessStatus === 'authorized' && Boolean(userProfile) && !sessionPinPassed;

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        userProfile,
        accessStatus,
        authError,
        anonymousAuthDisabled,
        needsPinVerification,
        pinGateNotice,
        signInWithPin,
        verifyPortalPin,
        completePortalPinLogin,
        signInAsAdminWithGoogle,
        verifySubmittedPin,
        signOut,
        refreshProfile,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
