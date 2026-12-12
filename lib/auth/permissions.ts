import "server-only";

import { redirect } from "next/navigation";
import { createClient } from "../supabase/server";

export type AuthorizationStatus = 401 | 403 | 503;

export class AuthorizationError extends Error {
  public readonly status: AuthorizationStatus;

  constructor(
    message: string,
    status: AuthorizationStatus
  ) {
    super(message);

    this.name = "AuthorizationError";
    this.status = status;
  }
}

export type AuthenticatedIdentity = {
  id: string;
  email: string | null;
  role: string;
  isActive: true;
};

export async function requireAuthenticatedIdentity():
  Promise<AuthenticatedIdentity> {

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new AuthorizationError(
      "Authentication required.",
      401
    );
  }

  const {
    data: profile,
    error: profileError,
  } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error(
      "Carolina REO profile verification failed:",
      profileError.code
    );

    throw new AuthorizationError(
      "Account verification unavailable.",
      503
    );
  }

  if (
    !profile ||
    profile.id !== user.id ||
    profile.is_active !== true ||
    typeof profile.role !== "string" ||
    !profile.role ||
    profile.role === "pending"
  ) {
    throw new AuthorizationError(
      "Account access denied.",
      403
    );
  }

  return {
    id: user.id,
    email: user.email ?? null,
    role: profile.role,
    isActive: true,
  };
}

export async function requireRole(
  allowedRoles: readonly string[]
): Promise<AuthenticatedIdentity> {

  const identity =
    await requireAuthenticatedIdentity();

  if (
    allowedRoles.length === 0 ||
    !allowedRoles.includes(identity.role)
  ) {
    throw new AuthorizationError(
      "Insufficient permissions.",
      403
    );
  }

  return identity;
}

export async function requireAdministrator():
  Promise<AuthenticatedIdentity> {

  return requireRole(["admin"]);
}

export async function requireAdministratorPage():
  Promise<AuthenticatedIdentity> {

  try {
    return await requireAdministrator();
  } catch (error) {
    if (
      error instanceof AuthorizationError &&
      error.status === 401
    ) {
      redirect("/login");
    }

    throw error;
  }
}

export function authorizationErrorResponse(
  error: unknown
): Response {

  if (error instanceof AuthorizationError) {
    return Response.json(
      {
        error: error.message,
      },
      {
        status: error.status,
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  }

  console.error(
    "Carolina REO protected operation failed:",
    error instanceof Error
      ? error.name
      : "Unknown error"
  );

  return Response.json(
    {
      error: "Unable to complete this operation.",
    },
    {
      status: 500,
      headers: {
        "Cache-Control": "private, no-store",
      },
    }
  );
}
