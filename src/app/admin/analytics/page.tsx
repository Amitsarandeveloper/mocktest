import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BarChart3, TestTube, Clock, Users } from "lucide-react";

export const instant = false;

export default async function AnalyticsPage() {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") redirect("/login");

  const [totalQuestions, publishedTests, completedAttempts, totalUsers, recentAttempts] = await Promise.all([
    prisma.question.count(),
    prisma.mockTest.count({ where: { isPublished: true } }),
    prisma.testAttempt.count({ where: { status: { in: ["SUBMITTED", "COMPLETED", "AUTO_SUBMITTED"] } } }),
    prisma.user.count(),
    prisma.testAttempt.findMany({ take: 5, orderBy: { startedAt: "desc" }, include: { mockTest: true } }),
  ]);

  const stats = [
    { title: "Total Questions", value: totalQuestions, desc: "in bank", icon: BarChart3 },
    { title: "Published Tests", value: publishedTests, desc: "published", icon: TestTube },
    { title: "Completed Attempts", value: completedAttempts, desc: "submitted", icon: Clock },
    { title: "Total Users", value: totalUsers, desc: "registered", icon: Users },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row gap-4 items-end">
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
          <p className="text-sm text-muted-foreground">Platform performance overview.</p>
        </div>
      </div>

      <div className="grid md:grid-cols-4 gap-4">
        {stats.map((s) => (
          <Card key={s.title} className="border border-gray-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{s.title}</CardTitle>
              <s.icon className="h-4 w-4 text-gray-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{s.value}</div>
              <p className="text-xs text-muted-foreground">{s.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Recent Attempts</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-3 text-sm">
              {recentAttempts.map((a) => (
                <div key={a.id} className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-gray-100 flex items-center justify-center text-xs font-medium">
                    {a.mockTest.title[0]}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <div className="font-medium truncate">{a.mockTest.title}</div>
                    <div className="text-xs text-gray-500">{new Date(a.startedAt).toLocaleDateString()}</div>
                  </div>
                  <div className="ml-auto text-right">
                    <div className="font-semibold">
                      {a.score ?? 0}/{a.maxScore ?? 0}
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {(a.percentage ?? 0).toFixed(0)}%
                    </Badge>
                  </div>
                </div>
              ))}
              {recentAttempts.length === 0 && <p className="text-gray-500 text-sm">No attempts yet</p>}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
