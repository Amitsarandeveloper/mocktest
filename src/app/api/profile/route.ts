import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { errorResponse } from "@/lib/api";
import prisma from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";

export async function GET() {
  try {
    const authUser = await requireAuth();
    const [user, attempts, bookmarks] = await Promise.all([
      prisma.user.findUnique({
        where: { id: authUser.id },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          createdAt: true,
          passwordHash: true,
        },
      }),
      prisma.testAttempt.findMany({
        where: { userId: authUser.id },
        select: { status: true, percentage: true },
      }),
      prisma.bookmark.count({ where: { userId: authUser.id } }),
    ]);

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const completed = attempts.filter(
      (a) => a.status === "SUBMITTED" || a.status === "COMPLETED" || a.status === "AUTO_SUBMITTED"
    );
    const percentages = completed
      .map((a) => a.percentage)
      .filter((p): p is number => typeof p === "number" && Number.isFinite(p));

    const avgPercentage =
      percentages.length > 0
        ? percentages.reduce((sum, p) => sum + p, 0) / percentages.length
        : 0;
    const bestPercentage = percentages.length > 0 ? Math.max(...percentages) : 0;

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        createdAt: user.createdAt,
        hasPassword: Boolean(user.passwordHash),
      },
      stats: {
        totalAttempts: attempts.length,
        completedAttempts: completed.length,
        avgPercentage,
        bestPercentage,
        bookmarks,
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const authUser = await requireAuth();
    const body = await req.json();

    const user = await prisma.user.findUnique({
      where: { id: authUser.id },
      select: { id: true, email: true, name: true, role: true, passwordHash: true, createdAt: true },
    });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const updateData: { name?: string; passwordHash?: string } = {};

    if (typeof body.name === "string") {
      const cleanName = body.name.trim();
      if (!cleanName) {
        return NextResponse.json({ error: "Display name cannot be empty" }, { status: 400 });
      }
      if (cleanName.length > 80) {
        return NextResponse.json({ error: "Display name must be 80 characters or fewer" }, { status: 400 });
      }
      updateData.name = cleanName;
    }

    if (typeof body.newPassword === "string" && body.newPassword.length > 0) {
      if (body.newPassword.length < 8) {
        return NextResponse.json(
          { error: "New password must be at least 8 characters" },
          { status: 400 }
        );
      }
      if (user.passwordHash) {
        const current = String(body.currentPassword || "");
        const valid = await verifyPassword(current, user.passwordHash);
        if (!valid) {
          return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
        }
      }
      updateData.passwordHash = await hashPassword(body.newPassword);
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: "No profile changes provided" }, { status: 400 });
    }

    const updated = await prisma.user.update({
      where: { id: authUser.id },
      data: updateData,
      select: { id: true, email: true, name: true, role: true, createdAt: true },
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    return errorResponse(err);
  }
}
