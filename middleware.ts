import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request,
  });

  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const pathname = request.nextUrl.pathname;

  const protectedRoute =
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/api/reo" ||
    pathname.startsWith("/api/reo/");

  const apiRoute =
    pathname === "/api/reo" ||
    pathname.startsWith("/api/reo/");

  if (!supabaseUrl || !supabaseKey) {
    if (protectedRoute) {
      return NextResponse.json(
        { error: "Authentication configuration unavailable." },
        { status: 503 }
      );
    }

    return response;
  }

  const supabase = createServerClient(
    supabaseUrl,
    supabaseKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },

        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });

          response = NextResponse.next({
            request,
          });

          cookiesToSet.forEach(
            ({ name, value, options }) => {
              response.cookies.set(
                name,
                value,
                options
              );
            }
          );
        },
      },
    }
  );

  function preserveCookies(result: NextResponse) {
    response.cookies.getAll().forEach((cookie) => {
      result.cookies.set(cookie);
    });

    result.headers.set(
      "Cache-Control",
      "private, no-store"
    );

    return result;
  }

  if (!protectedRoute && pathname !== "/login") {
    return response;
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (protectedRoute) {
    if (authError || !user) {
      if (apiRoute) {
        return preserveCookies(
          NextResponse.json(
            { error: "Authentication required." },
            { status: 401 }
          )
        );
      }

      const loginUrl = request.nextUrl.clone();

      loginUrl.pathname = "/login";
      loginUrl.search = "";

      return preserveCookies(
        NextResponse.redirect(loginUrl)
      );
    }

    const { data: profile, error: profileError } =
      await supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", user.id)
        .maybeSingle();

    if (
      profileError ||
      !profile ||
      !profile.is_active ||
      profile.role !== "admin"
    ) {
      return preserveCookies(
        NextResponse.json(
          { error: "Access denied." },
          { status: 403 }
        )
      );
    }

    response.headers.set(
      "Cache-Control",
      "private, no-store"
    );
  }

  return response;
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/api/reo/:path*",
    "/login",
  ],
};
