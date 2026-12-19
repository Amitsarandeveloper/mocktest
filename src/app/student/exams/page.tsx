import Link from "next/link";
import prisma from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TestTube, Clock, PlusCircle } from "lucide-react";
import { cookies } from "next/headers";

export const instant = false;

export default async function StudentExams() {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;
  let userId = "";
  if (token) {
    const session = await prisma.session.findUnique({ where: { token }, select: { userId: true } });
    if (session) userId = session.userId;
  }

  const [tests, attempts] = await Promise.all([
    prisma.mockTest.findMany({ where: { isPublished: true }, orderBy: { createdAt: "desc" } }),
    userId ? prisma.testAttempt.findMany({ where: { userId }, orderBy: { startedAt: "desc" } }) : [],
  ]);

  const attemptedIds = new Set(attempts.map((a: any) => a.mockTestId));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">Available Tests</h1>
          <p className="text-sm text-muted-foreground">Select a mock test to begin or create your own custom test.</p>
        </div>
        <Link href="/student/create-test">
          <Button className="bg-[#1e293b] text-white hover:bg-[#334155]">
            <PlusCircle className="h-4 w-4 mr-2" /> Create Mock Test
          </Button>
        </Link>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {tests.map((t: any) => {
          const attempt = attempts.find((a: any) => a.mockTestId === t.id);
          return (
            <Card key={t.id} className="border border-gray-200 hover:shadow-md transition">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{t.title}</CardTitle>
                <Badge variant="outline" className="text-xs">{t.totalQuestions} Q</Badge>
              </CardHeader>
              <CardContent className="pt-0 space-y-2">
                <div className="text-sm text-gray-600">
                  <Clock className="h-3 w-3 mr-1" /> {t.durationMin} min
                </div>
                <div className="text-xs text-gray-500">Max marks: {t.maxMarks}</div>
                {attempt && (
                  <div className="text-xs text-gray-500">Last attempt: {attempt.score ?? 0}/{attempt.maxScore ?? 0}</div>
                )}
                <div className="mt-4 flex gap-2">
                  <a href={`/student/exam/${t.id}`} className="flex-1 py-2 rounded-lg border border-[#1e293b] text-[#1e293b] text-center text-sm font-semibold hover:bg-[#1e293b] hover:text-white transition">
                    {attempt ? "Resume / Retake" : "Start Test"}
                  </a>
                </div>
              </CardContent>
            </Card>
          );
        })}
        {tests.length === 0 && (
          <div className="col-span-full flex flex-col items-center justify-center py-16 text-gray-500">
            <TestTube className="h-10 w-10 mb-2 opacity-50" />
            <p>No tests available.</p>
          </div>
        )}
      </div>
    </div>
  );
}
