import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import prisma from "@/lib/db";
import { cookies } from "next/headers";

export async function GET(req: Request) {
  const redirectTo = (path: string) => NextResponse.redirect(new URL(path, req.url));
  try {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code");
    const error = searchParams.get("error");
    if (error || !code) {
      return redirectTo(`/?drive_error=${encodeURIComponent(error || "missing_code")}`);
    }

    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI || new URL("/api/auth/google/callback", req.url).toString();
    if (!clientId || !clientSecret) {
      return redirectTo("/?drive_error=not_configured");
    }

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    const tokens = await tokenRes.json();
    if (!tokens.access_token) {
      return redirectTo("/?drive_error=token_failed");
    }

    const cookieStore = await cookies();
    const sessionToken = cookieStore.get("session_token")?.value;
    if (!sessionToken) return redirectTo("/?drive_error=not_authenticated");
    const session = await prisma.session.findUnique({ where: { token: sessionToken } });
    if (!session) return redirectTo("/?drive_error=not_authenticated");

    const expiresAt = new Date(Date.now() + (tokens.expires_in || 3600) * 1000);
    await prisma.driveConnection.upsert({
      where: { userId: session.userId },
      create: {
        userId: session.userId,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token || "",
        expiresAt,
        syncStatus: "IDLE",
      },
      update: {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token || "",
        expiresAt,
        updatedAt: new Date(),
      },
    });

    return redirectTo("/admin?drive_connected=1");
  } catch (err) {
    return redirectTo(`/?drive_error=${encodeURIComponent(err instanceof Error ? err.message : "callback_failed")}`);
  }
}
