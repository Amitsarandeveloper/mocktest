import prisma from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Wallet, Clock, TestTube } from "lucide-react";
import { cookies } from "next/headers";

export const instant = false;

export default async function StudentHistory() {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;
  let userId = "";
  if (token) {
    const session = await prisma.session.findUnique({ where: { token }, select: { userId: true } });
    if (session) userId = session.userId;
  }

  const attempts = userId
    ? await prisma.testAttempt.findMany({ where: { userId }, orderBy: { startedAt: "desc" }, include: { mockTest: true } })
    : [];

  return (
    <div className="space-y-6">
      <div className="flex-1">
        <h1 className="text-2xl font-bold text-gray-900">Test History</h1>
        <p className="text-sm text-muted-foreground">Your past mock test attempts.</p>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
        <div className="border-b border-gray-200 bg-gray-50 px-4 py-3">
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Attempts</h2>
        </div>
        <div className="divide-y divide-gray-100">
          {attempts.map((a: any) => (
            <div key={a.id} className="px-4 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-gray-100 flex items-center justify-center text-xs font-medium">{a.mockTest.title[0]}</div>
                <div className="flex flex-col min-w-0">
                  <div className="font-medium text-gray-900 truncate">{a.mockTest.title}</div>
                  <div className="text-xs text-gray-500">{new Date(a.startedAt).toLocaleString()}</div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-semibold text-gray-900">{a.score ?? 0}/{a.maxScore ?? 0}</div>
                <div className="text-xs text-gray-500">{a.percentage?.toFixed(0)}%</div>
              </div>
              <a href={`/student/results/${a.id}`} className="text-xs text-[#1e293b] hover:underline">View</a>
            </div>
          ))}
          {attempts.length === 0 && (
            <div className="px-4 py-12 text-center text-gray-500">
              <TestTube className="h-10 w-10 mb-2 opacity-50" />
              <p>No attempts yet.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
