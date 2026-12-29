// İlk kapı: /admin ve /firmalar altındaki sayfalara oturumsuz gelen istekleri giriş sayfasına yönlendirir.
// Asıl yetki kontrolü her sayfada ve server action'da tekrar yapılır (modules/admin/guard.ts).

import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, verifySessionToken } from "@/modules/admin/session";

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === "/admin/login") return NextResponse.next();

  const ok = await verifySessionToken(request.cookies.get(ADMIN_COOKIE)?.value);
  if (ok) return NextResponse.next();

  const url = new URL("/admin/login", request.url);
  url.searchParams.set("next", pathname + search);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/firmalar", "/firmalar/:path*"],
};
