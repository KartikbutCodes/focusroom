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
import { eraseAllLocalData } from "@/lib/storage";

export interface AuthUser {
  id: string;
  email: string | null;
  isAnonymous: boolean;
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
  continueAsGuest: (nickname: string) => Promise<string | null>;
  saveAccount: (
    email: string,
    password: string,
  ) => Promise<{ message: string | null; error: string | null }>;
  signOut: () => Promise<string | null>;
  signOutAndEraseLocalData: () => Promise<string | null>;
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
  const code =
    typeof errorRecord?.code === "string" ? errorRecord.code.toLowerCase() : "";
  const lower = `${message} ${code}`.toLowerCase();
  const status =
    typeof errorRecord?.status === "number" ? errorRecord.status : null;
  if (
    lower.includes("anonymous") &&
    (lower.includes("disabled") || lower.includes("not enabled"))
  ) {
    return "Guest sign-in is disabled for this Supabase project. Ask the project administrator to enable anonymous sign-ins.";
  }
  if (
    lower.includes("rate limit") ||
    lower.includes("too many requests") ||
    lower.includes("over_email_send_rate_limit") ||
    status === 429
  ) {
    return "Too many account attempts. Please wait a few minutes and try again.";
  }
  if (
    lower.includes("already registered") ||
    lower.includes("already exists") ||
    lower.includes("email_exists") ||
    lower.includes("email already in use")
  ) {
    return "This email is already in use. Try another email or log in to that account.";
  }
  if (
    lower.includes("invalid login credentials") ||
    lower.includes("invalid credentials")
  ) {
    return "Email or password is incorrect.";
  }
  if (
    lower.includes("weak_password") ||
    lower.includes("password should be at least")
  ) {
    return "Choose a stronger password (at least 6 characters).";
  }
  if (lower.includes("invalid format") || lower.includes("unable to validate email")) {
    return "Enter a valid email address.";
  }
  if (
    lower.includes("row-level security") ||
    lower.includes("permission denied")
  ) {
    return "You don't have permission to update this profile.";
  }
  if (
    lower.includes("violates check constraint") ||
    lower.includes("value too long")
  ) {
    return "Nickname must be between 2 and 20 characters.";
  }
  if (
    lower.includes("fetch") ||
    lower.includes("network") ||
    lower.includes("failed to fetch") ||
    lower.includes("load failed") ||
    lower.includes("timeout")
  ) {
    return "Can't reach Supabase right now. Check your connection and try again. Solo mode is still available.";
  }
  return "The account request failed. Please try again.";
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
        isAnonymous: nextUser.is_anonymous === true,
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
      if (cleanNickname.length < 2 || cleanNickname.length > 20) {
        return "Nickname must be between 2 and 20 characters.";
      }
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

  const continueAsGuest = useCallback(
    async (nickname: string): Promise<string | null> => {
      const client = getSupabaseBrowserClient();
      if (!client) return "Supabase is not configured.";
      const cleanNickname = nickname.trim();
      if (cleanNickname.length < 2 || cleanNickname.length > 20) {
        return "Nickname must be between 2 and 20 characters.";
      }
      try {
        const { data, error } = await client.auth.signInAnonymously({
          options: { data: { nickname: cleanNickname } },
        });
        if (error) return authErrorMessage(error);
        if (!data.user) return "Guest sign-in did not return an account. Please try again.";
        const { error: profileError } = await client
          .from("profiles")
          .upsert(
            { id: data.user.id, nickname: cleanNickname },
            { onConflict: "id" },
          );
        if (profileError) return authErrorMessage(profileError);
        setUser({
          id: data.user.id,
          email: data.user.email ?? null,
          isAnonymous: data.user.is_anonymous === true,
          nickname: cleanNickname,
          profileError: null,
        });
        return null;
      } catch (error: unknown) {
        return authErrorMessage(error);
      }
    },
    [],
  );

  const saveAccount = useCallback(
    async (
      email: string,
      password: string,
    ): Promise<{ message: string | null; error: string | null }> => {
      const client = getSupabaseBrowserClient();
      if (!client || !user) {
        return { message: null, error: "Sign in before saving your account." };
      }
      if (!user.isAnonymous) {
        return { message: null, error: "This account is already saved." };
      }
      const cleanEmail = email.trim();
      if (!cleanEmail || password.length < 6) {
        return {
          message: null,
          error: "Enter a valid email and a password of at least 6 characters.",
        };
      }
      try {
        const { data, error } = await client.auth.updateUser({
          email: cleanEmail,
          password,
        });
        if (error) return { message: null, error: authErrorMessage(error) };
        if (!data.user) {
          return {
            message: null,
            error: "The account could not be saved. Please try again.",
          };
        }
        if (data.user.id !== user.id) {
          return {
            message: null,
            error: "The account identity changed unexpectedly. Please contact support.",
          };
        }
        const emailConfirmed =
          data.user.email?.toLowerCase() === cleanEmail.toLowerCase();
        setUser((currentUser) =>
          currentUser?.id === data.user.id
            ? {
                ...currentUser,
                email: emailConfirmed
                  ? data.user.email ?? null
                  : currentUser.email,
                isAnonymous:
                  data.user.is_anonymous ?? currentUser.isAnonymous,
              }
            : currentUser,
        );
        return {
          message: emailConfirmed
            ? "Your guest account is now saved with this email and password."
            : `Check ${cleanEmail} for a confirmation link to finish saving your account.`,
          error: null,
        };
      } catch (error: unknown) {
        return { message: null, error: authErrorMessage(error) };
      }
    },
    [user],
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

  const signOutAndEraseLocalData = useCallback(async (): Promise<string | null> => {
    const client = getSupabaseBrowserClient();
    if (client) {
      try {
        await client.realtime.removeAllChannels();
      } catch {
        // Continue erasing local data even if realtime cleanup throws.
      }
      try {
        await client.auth.signOut({ scope: "local" });
      } catch {
        // Continue erasing local storage even if signOut throws.
      }
    }
    eraseAllLocalData();
    setUser(null);
    return null;
  }, []);

  const saveNickname = useCallback(
    async (nickname: string): Promise<string | null> => {
      const client = getSupabaseBrowserClient();
      if (!client || !user) return "Sign in to save a nickname.";
      const cleanNickname = nickname.trim();
      if (cleanNickname.length < 2 || cleanNickname.length > 20) {
        return "Nickname must be between 2 and 20 characters.";
      }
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
      continueAsGuest,
      saveAccount,
      signOut,
      signOutAndEraseLocalData,
      saveNickname,
    }),
    [
      user,
      loading,
      configured,
      signUp,
      signIn,
      continueAsGuest,
      saveAccount,
      signOut,
      signOutAndEraseLocalData,
      saveNickname,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
