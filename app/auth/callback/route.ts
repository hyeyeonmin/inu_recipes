import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data?.user) {
      // public.users 테이블에 사용자 정보 안전하게 upsert (실패해도 로그인 리다이렉트는 유지)
      try {
        await supabase.from("users").upsert(
          {
            id: data.user.id,
            email: data.user.email ?? null,
            name:
              data.user.user_metadata?.full_name ??
              data.user.user_metadata?.name ??
              null,
            avatar_url: data.user.user_metadata?.avatar_url ?? null,
          },
          { onConflict: "id" }
        );
      } catch (dbError) {
        console.error("Failed to upsert user into public.users:", dbError);
      }

      const safeNext = next.startsWith("/") ? next : "/";
      return NextResponse.redirect(`${origin}${safeNext}`);
    }

    console.error("Auth callback exchangeCodeForSession error:", error?.message);
    return NextResponse.redirect(
      `${origin}/auth?error=auth_callback_failed&message=${encodeURIComponent(
        error?.message ?? "unknown"
      )}`
    );
  }

  const oauthError = searchParams.get("error_description") ?? searchParams.get("error");
  return NextResponse.redirect(
    `${origin}/auth?error=missing_code&message=${encodeURIComponent(
      oauthError ?? "missing_code"
    )}`
  );
}
