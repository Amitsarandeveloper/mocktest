import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/db";


export async function GET(req: Request) {
  try {
    await requireAuth();
    const { searchParams } = new URL(req.url);
    const subjectId = searchParams.get("subjectId");
    const where: any = {};
    if (subjectId) where.subjectId = subjectId;
    const topics = await prisma.topic.findMany({ where, orderBy: { name: "asc" } });
    return NextResponse.json({ topics });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed to fetch topics" }, { status: 500 });
  }
}
