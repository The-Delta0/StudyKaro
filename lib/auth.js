import "server-only";
import { notFound, redirect } from "next/navigation";
import { createClient, db } from "@/lib/supabase/server";

export function isAdminEmail(email) {
  if (!email) return false;
  return (process.env.ADMIN_EMAILS || "")
    .toLowerCase()
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .includes(email.toLowerCase());
}

// The signed-in user's profile, or null.
export async function getUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  let { data: profile } = await db().from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (!profile) {
    const meta = user.user_metadata || {};
    const { data } = await db()
      .from("profiles")
      .upsert({ id: user.id, email: user.email, name: meta.full_name || meta.name || user.email, avatar_url: meta.avatar_url || null })
      .select()
      .single();
    profile = data;
  }
  return { ...profile, isAdmin: isAdminEmail(profile.email) };
}

export async function requireUser(next = "/") {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (user.banned && !user.isAdmin) redirect("/banned");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser("/admin");
  if (!user.isAdmin) notFound();
  return user;
}

// Returns "admin" | "moderator" | "member" | null
export async function spaceRole(user, spaceId) {
  if (!user || !spaceId) return null;
  if (user.isAdmin) return "admin";
  if (user.banned) return null;
  const { data } = await db().from("memberships").select("role").eq("space_id", spaceId).eq("user_id", user.id).maybeSingle();
  return data ? data.role : null;
}

export async function requireSpace(user, spaceId) {
  const role = await spaceRole(user, spaceId);
  if (!role) notFound();
  return role;
}

export const canModerate = (role) => role === "admin" || role === "moderator";

// Spaces the user can see.
export async function mySpaceIds(user) {
  if (user.isAdmin) {
    const { data } = await db().from("spaces").select("id");
    return (data || []).map((s) => s.id);
  }
  const { data } = await db().from("memberships").select("space_id").eq("user_id", user.id);
  return (data || []).map((m) => m.space_id);
}
