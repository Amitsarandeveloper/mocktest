import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import prisma from "@/lib/db";
import { cookies } from "next/headers";
import { errorResponse } from "@/lib/api";
import { hashPassword } from "@/lib/password";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email || "").toLowerCase().trim();
    const password = String(body.password || "");

    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "A valid email is required" }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
    }

    // Only the very first account is promoted to administrator.
    const role = (await prisma.user.count()) === 0 ? "ADMIN" : "STUDENT";

    if (supabase) {
      // Best-effort sync to Supabase Auth; do not block local DB account creation
      // on Supabase email rate limits or unconfirmed email settings.
      const { error } = await supabase.auth.signUp({ email, password });
      if (error && /already registered/i.test(error.message)) {
        return NextResponse.json({ error: "An account with this email already exists in Auth" }, { status: 409 });
      }
    }

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        email,
        name: email.split("@")[0],
        role,
        passwordHash,
      },
    });
    await createSession(user);
    return NextResponse.json({
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    });
  } catch (err) {
    return errorResponse(err);
  }
}

async function createSession(user: { id: string }) {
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
