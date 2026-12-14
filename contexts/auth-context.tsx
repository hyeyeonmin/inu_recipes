"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const syncPublicUser = async (authUser: User | null) => {
      if (!authUser) return;
      try {
        await supabase.from("users").upsert(
          {
            id: authUser.id,
            email: authUser.email ?? null,
            name:
              authUser.user_metadata?.full_name ??
              authUser.user_metadata?.name ??
              null,
            avatar_url: authUser.user_metadata?.avatar_url ?? null,
          },
          { onConflict: "id" }
        );
      } catch (err) {
        console.error("Failed to sync public.users:", err);
      }
    };

    supabase.auth.getUser().then(({ data: { user: initialUser } }) => {
      if (mounted) {
        setUser(initialUser ?? null);
        setLoading(false);
        void syncPublicUser(initialUser ?? null);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        const nextUser = session?.user ?? null;
        setUser(nextUser);
        setLoading(false);
        void syncPublicUser(nextUser);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  const signInWithGoogle = async () => {
    const redirectTo = `${window.location.origin}/auth/callback`;
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        queryParams: {
          prompt: "select_account",
        },
      },
    });
    if (error) {
      console.error("Google sign-in error:", error.message);
      alert(`Google 로그인 오류: ${error.message}`);
      return;
    }
    if (data?.url) {
      window.location.assign(data.url);
    }
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("Sign-out error:", error.message);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signInWithGoogle,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
