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
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("StudyKaro setup: SUPABASE_SERVICE_ROLE_KEY is missing in Vercel's environment variables.");
  }
  const found = await db().from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (found.error) {
    throw new Error(`StudyKaro setup: can't read the profiles table — ${found.error.message}. Check that schema.sql was run and that SUPABASE_SERVICE_ROLE_KEY is the secret key.`);
  }
  let profile = found.data;
  if (!profile) {
    const meta = user.user_metadata || {};
    const created = await db()
      .from("profiles")
      .upsert({ id: user.id, email: user.email, name: meta.full_name || meta.name || user.email, avatar_url: meta.avatar_url || null })
      .select()
      .single();
    if (created.error) throw new Error(`StudyKaro setup: couldn't create your profile — ${created.error.message}`);
    profile = created.data;
  }
  const isAdmin = isAdminEmail(profile.email) || profile.role === "admin";
  // Someone waiting for approval is treated like a paused account everywhere.
  const pending = !isAdmin && profile.approved === false;
  // Teachers (approved by an admin) and admins create and manage learning content.
  return { ...profile, pending, banned: profile.banned || pending, isAdmin, isTeacher: isAdmin || profile.role === "teacher" };
}

export async function requireUser(next = "/") {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (user.banned && !user.isAdmin) redirect("/banned");
  return user;
}

export async function requireTeacher(next = "/") {
  const user = await requireUser(next);
  if (!user.isTeacher) throw new Error("Only teachers can do that.");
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
  if (data) return data.role;
  // Grades are open to every signed-in student: joining happens on first visit.
  const { data: space } = await db().from("spaces").select("is_public").eq("id", spaceId).maybeSingle();
  if (!space?.is_public) return null;
  await db().from("memberships").upsert({ space_id: spaceId, user_id: user.id }, { onConflict: "space_id,user_id", ignoreDuplicates: true });
  return "member";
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
  const [{ data }, { data: open }] = await Promise.all([
    db().from("memberships").select("space_id").eq("user_id", user.id),
    db().from("spaces").select("id").eq("is_public", true),
  ]);
  return [...new Set([...(data || []).map((m) => m.space_id), ...(open || []).map((s) => s.id)])];
}
