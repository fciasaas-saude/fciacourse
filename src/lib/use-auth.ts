import { useEffect, useState } from "react";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

const RECOVERY_FLAG_KEY = "fcia-password-recovery";

function hasRecoveryParamsInUrl(): boolean {
  if (typeof window === "undefined") return false;
  const searchParams = new URLSearchParams(window.location.search);
  const hashRaw = window.location.hash.startsWith("#")
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hashParams = new URLSearchParams(hashRaw);

  return (
    searchParams.get("type") === "recovery" ||
    hashParams.get("type") === "recovery" ||
    window.location.pathname === "/reset-password"
  );
}

function readRecoveryFlag(): boolean {
  if (typeof window === "undefined") return false;
  if (hasRecoveryParamsInUrl()) {
    const searchParams = new URLSearchParams(window.location.search);
    const hashRaw = window.location.hash.startsWith("#")
      ? window.location.hash.slice(1)
      : window.location.hash;
    const hashParams = new URLSearchParams(hashRaw);
    if (searchParams.get("type") === "recovery" || hashParams.get("type") === "recovery") {
      window.sessionStorage.setItem(RECOVERY_FLAG_KEY, "1");
      return true;
    }
  }
  return window.sessionStorage.getItem(RECOVERY_FLAG_KEY) === "1";
}

export function clearPasswordRecovery(): void {
  if (typeof window !== "undefined") {
    window.sessionStorage.removeItem(RECOVERY_FLAG_KEY);
  }
}

export type AuthState = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  lastEvent: AuthChangeEvent | null;
  isPasswordRecovery: boolean;
};

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>(() => ({
    session: null,
    user: null,
    loading: Boolean(supabase),
    lastEvent: null,
    isPasswordRecovery: readRecoveryFlag(),
  }));

  useEffect(() => {
    if (!supabase) return;
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const recoveryActive = readRecoveryFlag();
      setState((prev) => ({
        session: data.session ?? null,
        user: data.session?.user ?? null,
        loading: false,
        lastEvent: prev.lastEvent,
        isPasswordRecovery: recoveryActive || prev.isPasswordRecovery,
      }));
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;

      if (event === "PASSWORD_RECOVERY") {
        window.sessionStorage.setItem(RECOVERY_FLAG_KEY, "1");
      } else if (event === "SIGNED_OUT") {
        clearPasswordRecovery();
      }

      setState({
        session: session ?? null,
        user: session?.user ?? null,
        loading: false,
        lastEvent: event,
        isPasswordRecovery:
          event === "PASSWORD_RECOVERY"
            ? true
            : event === "SIGNED_OUT"
              ? false
              : readRecoveryFlag(),
      });
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return state;
}
