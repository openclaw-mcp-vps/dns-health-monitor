import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextRequest } from "next/server";
import { getUserIdFromAccessToken } from "@/lib/database";

export const ACCESS_COOKIE = "dhm_access";

export async function getUserIdFromRequestCookie(request: NextRequest): Promise<number | null> {
  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  return getUserIdFromAccessToken(token);
}

export async function requireUserIdFromRequestCookie(request: NextRequest): Promise<number> {
  const userId = await getUserIdFromRequestCookie(request);
  if (!userId) {
    throw new Error("UNAUTHORIZED");
  }
  return userId;
}

export async function requireUserIdFromServerCookie(): Promise<number> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCESS_COOKIE)?.value;
  const userId = await getUserIdFromAccessToken(token);

  if (!userId) {
    redirect("/");
  }

  return userId;
}
