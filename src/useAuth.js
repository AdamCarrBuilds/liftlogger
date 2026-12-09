import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// undefined while the stored session is being read, then a session or null.
export function useAuth() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session ?? null)).catch(() => setSession(null));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}
