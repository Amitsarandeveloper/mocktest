import Link from "next/link";
import prisma from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LayoutDashboard, TestTube, Wallet, Clock, PlusCircle } from "lucide-react";
import { cookies } from "next/headers";

export const instant = false;

export default async function StudentDashboard() {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;
  let userId = "";
  if (token) {
    const session = await prisma.session.findUnique({ where: { token }, select: { userId: true } });
    if (session) userId = session.userId;
  }

  const [tests, attempts] = await Promise.all([
    prisma.mockTest.findMany({ where: { isPublished: true }, orderBy: { createdAt: "desc" } }),
    userId ? prisma.testAttempt.findMany({ where: { userId }, orderBy: { startedAt: "desc" }, take: 5, include: { mockTest: true } }) : [],
  ]);

  const avgScore = attempts.length ? (attempts.reduce((s: any, a: any) => s + (a.percentage || 0), 0) / attempts.length).toFixed(0) : "0";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-4 sm:items-center justify-between">
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">Student Dashboard</h1>
          <p className="text-sm text-muted-foreground">Your CUET PG Mass Communication mock tests.</p>
        </div>
        <Link href="/student/create-test">
          <Button className="bg-[#1e293b] text-white hover:bg-[#334155]">
            <PlusCircle className="h-4 w-4 mr-2" /> Create Mock Test
          </Button>
        </Link>
      </div>

      <div className="grid md:grid-cols-4 gap-4">
        <Card className="border border-gray-200">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Available Tests</CardTitle></CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{tests.length}</div>
            <p className="text-xs text-muted-foreground">published</p>
          </CardContent>
        </Card>
        <Card className="border border-gray-200">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Tests Taken</CardTitle></CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{attempts.length}</div>
            <p className="text-xs text-muted-foreground">attempts</p>
          </CardContent>
        </Card>
        <Card className="border border-gray-200">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Avg Score</CardTitle></CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{avgScore}%</div>
            <p className="text-xs text-muted-foreground">across attempts</p>
          </CardContent>
        </Card>
        <Card className="border border-gray-200">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Best</CardTitle></CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {attempts.length ? Math.max(...attempts.map((a: any) => a.percentage || 0)).toFixed(0) : "0"}%
            </div>
            <p className="text-xs text-muted-foreground">highest percentage</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {tests.map((t: any) => (
          <Card key={t.id} className="border border-gray-200 hover:shadow-md transition">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t.title}</CardTitle>
              <Badge variant="outline" className="text-xs">{t.totalQuestions} Q</Badge>
            </CardHeader>
            <CardContent className="pt-0 space-y-2">
              <div className="text-sm text-gray-600">{t.durationMin} min • {t.maxMarks} max marks</div>
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <Clock className="h-3 w-3" /> Negative marking: {t.negativeMarks}
              </div>
              <a href={`/student/exam/${t.id}`} className="w-full inline-block mt-3 py-2 rounded-lg border border-[#1e293b] text-[#1e293b] text-center text-sm font-semibold hover:bg-[#1e293b] hover:text-white transition">
                Start Test
              </a>
            </CardContent>
          </Card>
        ))}
        {tests.length === 0 && (
          <div className="col-span-full flex flex-col items-center justify-center py-16 text-gray-500">
            <TestTube className="h-10 w-10 mb-2 opacity-50" />
            <p>No tests available yet.</p>
          </div>
        )}
      </div>

      <Card className="border border-gray-200">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Recent Attempts</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="space-y-3 text-sm">
            {attempts.map((a: any) => (
              <div key={a.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50">
                <div className="h-8 w-8 rounded-full bg-gray-100 flex items-center justify-center text-xs font-medium">{a.mockTest.title[0]}</div>
                <div className="flex-1">
                  <div className="font-medium truncate">{a.mockTest.title}</div>
                  <div className="text-xs text-gray-500">{new Date(a.startedAt).toLocaleDateString()} • {a.status}</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold">{a.score ?? 0}/{a.maxScore ?? 0}</div>
                  <Badge variant={((a.percentage || 0) >= 60 ? "success" : "default")} className="text-xs">
                    {a.percentage?.toFixed(0)}%
                  </Badge>
                </div>
              </div>
            ))}
            {attempts.length === 0 && <p className="text-gray-500 text-sm py-4">No attempts yet</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
