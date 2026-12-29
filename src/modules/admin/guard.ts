// Sunucu tarafı yetki kontrolü. proxy.ts yalnızca ilk kapıdır;
// her admin sayfası ve HER server action veriye dokunmadan önce bunu çağırır.

import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, verifySessionToken } from "./session";

export async function isAdmin(): Promise<boolean> {
  // Oturum süresi kontrolü saati okur; bunun ön-render'da değil yalnızca gerçek istekte çalışmasını sağlar
  await connection();
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  return verifySessionToken(token);
}

/** Oturum yoksa giriş sayfasına yönlendirir */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
}
