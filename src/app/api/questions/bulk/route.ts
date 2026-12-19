import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { errorResponse } from "@/lib/api";
import prisma from "@/lib/db";

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const body = (await req.json()) as { ids?: string[]; action?: string };
    const { ids, action } = body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: "ids array is required" }, { status: 400 });
    }

    if (!action || !["approve", "reject", "delete"].includes(action)) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    if (action === "delete") {
      await prisma.$transaction([
        prisma.mockTestQuestion.deleteMany({ where: { questionId: { in: ids } } }),
        prisma.studentResponse.deleteMany({ where: { questionId: { in: ids } } }),
        prisma.bookmark.deleteMany({ where: { questionId: { in: ids } } }),
        prisma.questionOption.deleteMany({ where: { questionId: { in: ids } } }),
        prisma.question.deleteMany({ where: { id: { in: ids } } }),
      ]);
      return NextResponse.json({ ok: true, deleted: ids.length, action });
    }

    const nextStatus = action === "approve" ? "APPROVED" : "REJECTED";
    const nextApproval = action === "approve" ? "APPROVED" : "REJECTED";

    const result = await prisma.question.updateMany({
      where: { id: { in: ids } },
      data: {
        status: nextStatus,
        approvalStatus: nextApproval,
      },
    });

    return NextResponse.json({ ok: true, updated: result.count, action });
  } catch (err: unknown) {
    return errorResponse(err);
  }
}
