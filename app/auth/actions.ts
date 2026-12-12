"use server";

import { redirect } from "next/navigation";
import { createClient } from "../../lib/supabase/server";

export async function signOut() {
  const supabase = await createClient();

  const { error } = await supabase.auth.signOut({
    scope: "local",
  });

  if (error) {
    console.error(
      "Carolina REO sign-out failed:",
      error.message
    );

    redirect("/admin?auth_error=logout");
  }

  redirect("/login");
}
