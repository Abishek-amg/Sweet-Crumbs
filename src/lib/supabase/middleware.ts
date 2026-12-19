import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const CUSTOMER_PATHS = ["/", "/menu", "/book", "/my-bookings"];
const AUTH_PATHS = ["/login", "/signup"];

function isProtectedPath(pathname: string): boolean {
  return (
    pathname.startsWith("/book") ||
    pathname.startsWith("/my-bookings") ||
    pathname.startsWith("/admin")
  );
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return supabaseResponse;
  }

  const pathname = request.nextUrl.pathname;

  // Fast-path: if there are no Supabase auth cookies at all, avoid a remote
  // getUser() roundtrip on public pages (/ , /menu, /login, /signup).
  const hasAuthCookie = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));

  if (!hasAuthCookie) {
    if (isProtectedPath(pathname)) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("redirect", pathname + request.nextUrl.search);
      return NextResponse.redirect(loginUrl);
    }
    return supabaseResponse;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        } catch {
          // Called from a Server Component; session refresh is handled in proxy.
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Redirect unauthenticated users away from protected routes
  if (!user && isProtectedPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("redirect", pathname + request.nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    const isAdmin = profile?.role === "admin";

    // Redirect already-logged-in users away from /login and /signup
    if (AUTH_PATHS.some((p) => pathname.startsWith(p))) {
      const targetUrl = request.nextUrl.clone();
      targetUrl.pathname = isAdmin ? "/admin" : "/my-bookings";
      targetUrl.search = "";
      return NextResponse.redirect(targetUrl);
    }

    // Block non-admins from /admin
    if (!isAdmin && pathname.startsWith("/admin")) {
      const homeUrl = request.nextUrl.clone();
      homeUrl.pathname = "/";
      return NextResponse.redirect(homeUrl);
    }

    // Redirect admins away from customer pages to /admin
    const isCustomerPage = CUSTOMER_PATHS.some((p) =>
      p === "/" ? pathname === "/" : pathname.startsWith(p)
    );
    if (isAdmin && isCustomerPage) {
      const adminUrl = request.nextUrl.clone();
      adminUrl.pathname = "/admin";
      return NextResponse.redirect(adminUrl);
    }
  }

  return supabaseResponse;
}
