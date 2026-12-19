import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/db";


export async function GET() {
  try {
    await requireAuth();
    const exams = await prisma.exam.findMany({ orderBy: { createdAt: "desc" } });
    return NextResponse.json({ exams });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed to fetch exams" }, { status: 500 });
  }
}
