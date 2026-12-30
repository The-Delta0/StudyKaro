import { NextResponse } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { createClient, db } from "@/lib/supabase/server";

export async function GET(request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"));
  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const meta = data.user.user_metadata || {};
      await db()
        .from("profiles")
        .upsert({ id: data.user.id, email: data.user.email, name: meta.full_name || meta.name || data.user.email, avatar_url: meta.avatar_url || null }, { onConflict: "id" });
      return NextResponse.redirect(new URL(next, url.origin));
    }
  }
  return NextResponse.redirect(new URL("/login?error=1", url.origin));
}
