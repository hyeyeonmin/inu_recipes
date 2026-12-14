"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { GoogleLoginCard } from "@/components/google-login-card";
import { useAuth } from "@/contexts/auth-context";

export default function AuthPage() {
  const { user, loading, signInWithGoogle } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace("/");
    }
  }, [loading, user, router]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#fffdf5] p-4">
      <GoogleLoginCard onGoogleLogin={signInWithGoogle} />
    </div>
  );
}
