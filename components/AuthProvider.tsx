"use client";

import type { User } from "@supabase/supabase-js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  getSupabaseBrowserClient,
  hasSupabaseConfig,
} from "@/lib/supabase";

export interface AuthUser {
  id: string;
  email: string | null;
  nickname: string;
  profileError: string | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  configured: boolean;
  signUp: (
    email: string,
    password: string,
    nickname: string,
  ) => Promise<string | null>;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<string | null>;
  saveNickname: (nickname: string) => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function authErrorMessage(error: unknown): string {
  const errorRecord =
    typeof error === "object" && error !== null
      ? (error as Record<string, unknown>)
      : null;
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : typeof errorRecord?.message === "string"
          ? errorRecord.message
          : typeof errorRecord?.error_description === "string"
            ? errorRecord.error_description
            : "";
  const lower = message.toLowerCase();
  if (
    lower.includes("already registered") ||
    lower.includes("already exists") ||
    lower.includes("email_exists")
  ) {
    return "An account with this email already exists.";
  }
  if (
    lower.includes("invalid login credentials") ||
    lower.includes("invalid credentials")
  ) {
    return "Email or password is incorrect.";
  }
  if (
    lower.includes("fetch") ||
    lower.includes("network") ||
    lower.includes("failed to fetch")
  ) {
    return "Can't reach Supabase right now. Solo mode is still available.";
  }
  return message || "The account request failed. Please try again.";
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(hasSupabaseConfig());
  const configured = hasSupabaseConfig();

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    const supabase = client;
    let active = true;

    async function applyAuth(nextUser: User | null) {
      if (!active) return;
      if (!nextUser) {
        setUser(null);
        setLoading(false);
        return;
      }

      const metadataNickname = nextUser.user_metadata?.nickname;
      const fallbackNickname =
        typeof metadataNickname === "string" ? metadataNickname : "";
      const { data, error } = await supabase
        .from("profiles")
        .select("nickname")
        .eq("id", nextUser.id)
        .maybeSingle();
      if (!active) return;
      let profileNickname =
        typeof data?.nickname === "string" ? data.nickname : "";
      let profileError = error ? authErrorMessage(error) : null;

      if (!error && !profileNickname && fallbackNickname) {
        const { error: saveError } = await supabase
          .from("profiles")
          .upsert(
            { id: nextUser.id, nickname: fallbackNickname },
            { onConflict: "id" },
          );
        if (saveError) {
          profileError = authErrorMessage(saveError);
        } else {
          profileNickname = fallbackNickname;
        }
      }

      setUser({
        id: nextUser.id,
        email: nextUser.email ?? null,
        nickname: profileNickname || fallbackNickname,
        profileError,
      });
      setLoading(false);
    }

    const subscription = client.auth.onAuthStateChange((_event, session) => {
      void applyAuth(session?.user ?? null);
    });
    void client.auth.getSession().then(({ data }) => {
      void applyAuth(data.session?.user ?? null);
    });

    return () => {
      active = false;
      subscription.data.subscription.unsubscribe();
    };
  }, []);

  const signUp = useCallback(
    async (
      email: string,
      password: string,
      nickname: string,
    ): Promise<string | null> => {
      const client = getSupabaseBrowserClient();
      if (!client) return "Supabase is not configured.";
      const cleanNickname = nickname.trim();
      if (!cleanNickname) return "Enter a nickname.";
      if (cleanNickname.length > 32)
        return "Nickname must be 32 characters or fewer.";
      try {
        const { data, error } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { nickname: cleanNickname } },
        });
        if (error) return authErrorMessage(error);
        if (!data.user) return "Check your email to confirm your account.";
        if (!data.session) {
          return "Check your email to confirm your account, then log in.";
        }
        const { error: profileError } = await client
          .from("profiles")
          .upsert(
            { id: data.user.id, nickname: cleanNickname },
            { onConflict: "id" },
          );
        if (profileError) return authErrorMessage(profileError);
        return null;
      } catch (error: unknown) {
        return authErrorMessage(error);
      }
    },
    [],
  );

  const signIn = useCallback(
    async (email: string, password: string): Promise<string | null> => {
      const client = getSupabaseBrowserClient();
      if (!client) return "Supabase is not configured.";
      try {
        const { error } = await client.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        return error ? authErrorMessage(error) : null;
      } catch (error: unknown) {
        return authErrorMessage(error);
      }
    },
    [],
  );

  const signOut = useCallback(async (): Promise<string | null> => {
    const client = getSupabaseBrowserClient();
    if (!client) return null;
    try {
      const { error } = await client.auth.signOut();
      return error ? authErrorMessage(error) : null;
    } catch (error: unknown) {
      return authErrorMessage(error);
    }
  }, []);

  const saveNickname = useCallback(
    async (nickname: string): Promise<string | null> => {
      const client = getSupabaseBrowserClient();
      if (!client || !user) return "Sign in to save a nickname.";
      const cleanNickname = nickname.trim();
      if (!cleanNickname) return "Enter a nickname.";
      if (cleanNickname.length > 32)
        return "Nickname must be 32 characters or fewer.";
      const { error } = await client
        .from("profiles")
        .upsert(
          { id: user.id, nickname: cleanNickname },
          { onConflict: "id" },
        );
      if (error) return authErrorMessage(error);
      setUser({ ...user, nickname: cleanNickname, profileError: null });
      return null;
    },
    [user],
  );

  const value = useMemo(
    () => ({
      user,
      loading,
      configured,
      signUp,
      signIn,
      signOut,
      saveNickname,
    }),
    [user, loading, configured, signUp, signIn, signOut, saveNickname],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
