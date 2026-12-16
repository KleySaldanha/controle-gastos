'use client';

import { doc, onSnapshot } from 'firebase/firestore';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { auth, db } from '@/lib/firebase/client';
import type { UserProfile } from '@/types/domain';

type AuthContextValue = { user: User | null; profile: UserProfile | null; loading: boolean; logout: () => Promise<void> };
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    const stop = onAuthStateChanged(auth, nextUser => {
      unsubscribe?.();
      setUser(null);
      setProfile(null);
      setLoading(Boolean(nextUser));
      if (!nextUser) return;
      unsubscribe = onSnapshot(doc(db, 'users', nextUser.uid), snapshot => {
        const data = snapshot.data() as UserProfile | undefined;
        if (data?.active === false) { void signOut(auth); return; }
        setProfile(data ?? null);
        setUser(nextUser);
        setLoading(false);
      }, () => { void signOut(auth); setLoading(false); });
    });
    return () => { unsubscribe?.(); stop(); };
  }, []);

  const value = useMemo(() => ({ user, profile, loading, logout: () => signOut(auth) }), [user, profile, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth deve ser usado dentro de AuthProvider.');
  return context;
}
