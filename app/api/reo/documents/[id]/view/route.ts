import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

import {
  requireAdministrator,
  authorizationErrorResponse,
} from "../../../../../../lib/auth/permissions";

export const dynamic = "force-dynamic";

export const revalidate = 0;

function getSupabase() {
  const supabaseUrl =
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY;

  if (!supabaseUrl || !serviceKey) {
    throw new Error(
      "Supabase server environment variables are missing."
    );
  }

  return createClient(
    supabaseUrl,
    serviceKey,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
}

function privateResponse(
  message: string,
  status: number
) {
  return new NextResponse(message, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}

export async function GET(
  _request: Request,
  context: {
    params: Promise<{
      id: string;
    }>;
  }
) {
  try {
    // Verify authorization before accessing
    // privileged database or storage operations.

    await requireAdministrator();

    const { id } = await context.params;

    const validUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!validUuid.test(id)) {
      return privateResponse(
        "Invalid document identifier.",
        400
      );
    }

    const supabase = getSupabase();

    const {
      data: document,
      error,
    } = await supabase
      .from("reo_documents")
      .select(`
        id,
        storage_bucket,
        storage_path
      `)
      .eq("id", id)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!document) {
      return privateResponse(
        "Document not found.",
        404
      );
    }

    if (
      !document.storage_bucket ||
      !document.storage_path
    ) {
      return privateResponse(
        "Document storage information is missing.",
        404
      );
    }

    const {
      data: signedData,
      error: signedError,
    } = await supabase.storage
      .from(document.storage_bucket)
      .createSignedUrl(
        document.storage_path,
        60
      );

    if (signedError) {
      throw signedError;
    }

    if (!signedData?.signedUrl) {
      return privateResponse(
        "Unable to generate document link.",
        500
      );
    }

    const response = NextResponse.redirect(
      signedData.signedUrl
    );

    response.headers.set(
      "Cache-Control",
      "private, no-store"
    );

    response.headers.set(
      "Referrer-Policy",
      "no-referrer"
    );

    response.headers.set(
      "X-Content-Type-Options",
      "nosniff"
    );

    return response;

  } catch (error) {
    return authorizationErrorResponse(error);
  }
}
