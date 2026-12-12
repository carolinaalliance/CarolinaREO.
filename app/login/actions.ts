"use server";

import { redirect } from "next/navigation";
import { createClient } from "../../lib/supabase/server";

export async function signIn(formData: FormData) {
  const email = String(
    formData.get("email") || ""
  ).trim();

  const password = String(
    formData.get("password") || ""
  );

  if (
    !email ||
    !password ||
    email.length > 254 ||
    password.length > 1024
  ) {
    redirect("/login?error=required");
  }

  const supabase = await createClient();

  const { data, error } =
    await supabase.auth.signInWithPassword({
      email,
      password,
    });

  if (error || !data.user) {
    redirect("/login?error=credentials");
  }

  const {
    data: profile,
    error: profileError,
  } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", data.user.id)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    !profile.is_active ||
    profile.role !== "admin"
  ) {
    await supabase.auth.signOut();

    redirect("/login?error=access");
  }

  redirect("/admin");
}
