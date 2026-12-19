import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import prisma from "@/lib/db";
import { cookies } from "next/headers";
import { errorResponse } from "@/lib/api";
import { verifyPassword } from "@/lib/password";

/**
 * POST /api/auth/login - sign in with email/password.
 * Verifies local scrypt hash when present, and falls back to Supabase Auth
 * when configured (auto-provisioning a local User row on first sign-in).
 */
export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();
    const cleanEmail = String(email || "").toLowerCase().trim();
    const cleanPassword = String(password || "");
    if (!cleanEmail || !cleanPassword) {
      return NextResponse.json({ error: "Email and password required" }, { status: 400 });
    }

    const dbUser = await prisma.user.findUnique({ where: { email: cleanEmail } });

    // 1. Verify against local scrypt passwordHash if present (works even if Supabase email is unconfirmed).
    if (dbUser?.passwordHash) {
      const valid = await verifyPassword(cleanPassword, dbUser.passwordHash);
      if (valid) {
        await createSession(dbUser);
        return NextResponse.json({
          user: { id: dbUser.id, email: dbUser.email, name: dbUser.name, role: dbUser.role },
        });
      }
      if (!supabase) {
        return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
      }
    } else if (!supabase) {
      return NextResponse.json(
        { error: dbUser ? "Password not set for this account" : "No account found for this email" },
        { status: 401 }
      );
    }

    // 2. Try Supabase Auth when configured (e.g. users created directly in Supabase Auth).
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: cleanPassword,
    });
    if (error || !data.user) {
      return NextResponse.json(
        {
          error: dbUser
            ? "Invalid email or password"
            : error?.message || "Invalid email or password",
        },
        { status: 401 }
      );
    }

    const provisionedUser = await createSessionFromSupabase(data.user);
    return NextResponse.json({
      user: {
        id: provisionedUser.id,
        email: provisionedUser.email,
        name: provisionedUser.name,
        role: provisionedUser.role,
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}

async function createSession(user: { id: string; email: string; name?: string | null; role: string }) {
  const cookieStore = await cookies();
  const token = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await prisma.session.create({ data: { userId: user.id, token, expiresAt } });
  cookieStore.set("session_token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

async function createSessionFromSupabase(user: { email?: string | null; user_metadata?: { name?: string } }) {
  const email = String(user.email || "").toLowerCase().trim();
  let dbUser = await prisma.user.findUnique({ where: { email } });
  if (!dbUser) {
    const role = (await prisma.user.count()) === 0 ? "ADMIN" : "STUDENT";
    dbUser = await prisma.user.create({
      data: {
        email,
        name: user.user_metadata?.name || email.split("@")[0],
        role,
      },
    });
  }
  await createSession(dbUser);
  return dbUser;
}

/**
 * GET /api/auth/login - get current user
 */
export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("session_token")?.value;
    if (!token) return NextResponse.json({ user: null });

    const session = await prisma.session.findUnique({ where: { token }, include: { user: true } });
    if (!session || session.expiresAt < new Date()) {
      return NextResponse.json({ user: null });
    }
    return NextResponse.json({
      user: {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
        role: session.user.role,
      },
    });
  } catch {
    return NextResponse.json({ user: null });
  }
}
