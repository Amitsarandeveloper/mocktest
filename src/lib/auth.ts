import { cookies } from "next/headers";
import prisma from "@/lib/db";
import { ApiError } from "@/lib/api";
import type { UserSession } from "@/types";

export async function getCurrentUser(): Promise<UserSession | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("session_token")?.value;
    if (!token) return null;
    const session = await prisma.session.findUnique({
      where: { token },
      include: { user: true },
    });
    if (!session || session.expiresAt < new Date()) return null;
    return {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name ?? undefined,
      role: session.user.role as "ADMIN" | "STUDENT",
    };
  } catch {
    return null;
  }
}

export async function requireAuth(): Promise<UserSession> {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "Unauthenticated");
  return user;
}

export async function requireAdmin(): Promise<UserSession> {
  const user = await requireAuth();
  if (user.role !== "ADMIN") throw new ApiError(403, "Forbidden: admin required");
  return user;
}
