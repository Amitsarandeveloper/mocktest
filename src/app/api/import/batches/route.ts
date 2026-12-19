import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { errorResponse } from "@/lib/api";
import prisma from "@/lib/db";
import type { ImportBatchStatus, Prisma } from "@prisma/client";

export async function GET(req: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const pageSize = parseInt(searchParams.get("pageSize") || "20", 10);
    const status = searchParams.get("status");

    const where: Prisma.ImportBatchWhereInput = {};
    if (status) where.status = status as ImportBatchStatus;

    const [batches, total] = await Promise.all([
      prisma.importBatch.findMany({
        where,
        include: {
          _count: { select: { jobs: true, questions: true } },
          jobs: {
            orderBy: { createdAt: "desc" },
            take: 3,
            select: { id: true, fileName: true, status: true, progressPct: true, currentStage: true },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.importBatch.count({ where }),
    ]);

    return NextResponse.json({ batches, total, page, pageSize });
  } catch (err: unknown) {
    return errorResponse(err);
  }
}
