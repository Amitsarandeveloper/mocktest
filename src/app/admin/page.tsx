import Link from "next/link";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  FileText,
  Upload,
  TestTube,
  Users,
  ShieldAlert,
  Clock,
  type LucideIcon,
} from "lucide-react";

function StatCard({
  icon: Icon,
  title,
  value,
  desc,
  color,
}: {
  icon: LucideIcon;
  title: string;
  value: number | string;
  desc: string;
  color: string;
}) {
  return (
    <Card className="border border-gray-200">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className={`h-4 w-4 ${color}`} />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        <p className="text-xs text-muted-foreground">{desc}</p>
      </CardContent>
    </Card>
  );
}

export const instant = false;

export default async function AdminOverview() {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") redirect("/login");

  const [questions, publishedTests, attempts, students, pending, recentFiles, recentTests] =
    await Promise.all([
      prisma.question.count(),
      prisma.mockTest.count({ where: { isPublished: true } }),
      prisma.testAttempt.count(),
      prisma.user.count({ where: { role: "STUDENT" } }),
      prisma.question.count({ where: { approvalStatus: "PENDING" } }),
      prisma.importedFile.findMany({
        orderBy: { importedAt: "desc" },
        take: 3,
        select: { id: true, fileName: true, totalDetected: true, status: true, importedAt: true },
      }),
      prisma.mockTest.findMany({
        orderBy: { createdAt: "desc" },
        take: 3,
        select: { id: true, title: true, totalQuestions: true, createdAt: true },
      }),
    ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row gap-4">
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Manage your CUET PG Mass Communication question bank and mock tests.
          </p>
        </div>
        <Link href="/admin/import">
          <button className="flex items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm font-medium hover:bg-accent">
            <Upload className="h-4 w-4" /> New Import
          </button>
        </Link>
      </div>

      <div className="grid md:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard
          icon={FileText}
          title="Total Questions"
          value={questions}
          desc="In question bank"
          color="text-blue-600"
        />
        <StatCard
          icon={ShieldAlert}
          title="Pending Review"
          value={pending}
          desc="Awaiting approval"
          color="text-amber-600"
        />
        <StatCard
          icon={TestTube}
          title="Mock Tests"
          value={publishedTests}
          desc="Published tests"
          color="text-purple-600"
        />
        <StatCard
          icon={Users}
          title="Students"
          value={students}
          desc="Registered students"
          color="text-green-600"
        />
        <StatCard
          icon={Clock}
          title="Attempts"
          value={attempts}
          desc="Test attempts"
          color="text-indigo-600"
        />
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Recent Activity</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-4 text-sm">
              {recentFiles.map((f) => (
                <div key={f.id} className="flex items-center gap-3 text-gray-600">
                  <Upload className="h-4 w-4 text-blue-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-medium truncate">{f.fileName}</div>
                    <div className="text-xs text-gray-500">
                      {f.totalDetected} question(s) detected • {f.status} •{" "}
                      {new Date(f.importedAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              ))}
              {recentTests.map((t) => (
                <div key={t.id} className="flex items-center gap-3 text-gray-600">
                  <TestTube className="h-4 w-4 text-purple-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-medium truncate">{t.title}</div>
                    <div className="text-xs text-gray-500">
                      {t.totalQuestions} question(s) • {new Date(t.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              ))}
              {recentFiles.length === 0 && recentTests.length === 0 && (
                <p className="text-xs text-gray-500">
                  No recent imports or mock tests yet. Start by importing a question file.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="pt-0 space-y-2">
            <Link href="/admin/import">
              <button className="w-full flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-left text-sm text-gray-700 hover:bg-[#1e293b] hover:text-white transition-colors">
                <Upload className="h-4 w-4" /> Import Question File
              </button>
            </Link>
            <Link href="/admin/mock-tests">
              <button className="w-full flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-left text-sm text-gray-700 hover:bg-[#1e293b] hover:text-white transition-colors">
                <TestTube className="h-4 w-4" /> Generate Mock Test
              </button>
            </Link>
            <Link href="/admin/questions?status=PENDING">
              <button className="w-full flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-left text-sm text-gray-700 hover:bg-[#1e293b] hover:text-white transition-colors">
                <ShieldAlert className="h-4 w-4" /> Review Pending Questions
              </button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
