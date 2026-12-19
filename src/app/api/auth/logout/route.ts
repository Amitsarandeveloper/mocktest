import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import prisma from "@/lib/db";


export async function POST() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("session_token")?.value;
    if (token) {
      await prisma.session.delete({ where: { token } }).catch(() => {});
      cookieStore.set("session_token", "", { httpOnly: true, path: "/", maxAge: 0 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
