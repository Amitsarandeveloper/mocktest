import { NextResponse } from "next/server";
import { requireAdmin, requireAuth } from "@/lib/auth";
import { errorResponse } from "@/lib/api";
import prisma from "@/lib/db";

export async function GET() {
  try {
    await requireAuth();
    const subjects = await prisma.subject.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { topics: true } } },
    });
    return NextResponse.json({ subjects });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const body = await req.json();
    const { name, code, description } = body;
    if (!name) return NextResponse.json({ error: "name is required" }, { status: 400 });
    const subject = await prisma.subject.create({ data: { name, code, description } });
    return NextResponse.json({ subject }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
