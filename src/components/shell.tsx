"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/components/auth-provider";
import { Badge } from "@/components/ui/badge";
import {
  LogOut,
  LayoutDashboard,
  FileText,
  TestTube,
  BarChart3,
  Settings,
  Upload,
  Wallet,
  Globe,
  Menu,
  X,
  User as UserIcon,
  PlusCircle,
  Clock,
} from "lucide-react";

const ADMIN_NAV = [
  { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { name: "Question Bank", href: "/admin/questions", icon: FileText },
  { name: "Import File", href: "/admin/import", icon: Upload },
  { name: "Import History", href: "/admin/import-history", icon: Clock },
  { name: "Mock Tests", href: "/admin/mock-tests", icon: TestTube },
  { name: "Analytics", href: "/admin/analytics", icon: BarChart3 },
  { name: "Settings", href: "/admin/settings", icon: Settings },
  { name: "Profile", href: "/admin/profile", icon: UserIcon },
  { name: "Student View", href: "/student", icon: Globe },
];

const STUDENT_NAV = [
  { name: "Dashboard", href: "/student", icon: LayoutDashboard },
  { name: "Take Test", href: "/student/exams", icon: TestTube },
  { name: "Create Test", href: "/student/create-test", icon: PlusCircle },
  { name: "History", href: "/student/history", icon: Wallet },
  { name: "Profile", href: "/student/profile", icon: UserIcon },
];

const TITLES: Array<[string, string]> = [
  ["/admin/questions", "Question Bank"],
  ["/admin/import", "Import Questions"],
  ["/admin/import-history", "Import History"],
  ["/admin/mock-tests", "Mock Tests"],
  ["/admin/analytics", "Analytics"],
  ["/admin/settings", "Settings"],
  ["/admin/profile", "My Profile"],
  ["/student/exams", "Available Tests"],
  ["/student/create-test", "Create Mock Test"],
  ["/student/history", "Test History"],
  ["/student/results", "Test Results"],
  ["/student/profile", "My Profile"],
  ["/admin", "Admin Dashboard"],
  ["/student", "Student Dashboard"],
];

function titleFor(pathname: string) {
  return TITLES.find(([prefix]) => pathname === prefix || pathname.startsWith(prefix + "/"))?.[1] ?? "CUET PG Mock Test";
}

function isBareRoute(pathname: string) {
  return (
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/admin/login" ||
    pathname.startsWith("/student/exam/")
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout, isAdmin } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpenPath, setSidebarOpenPath] = useState<string | null>(null);
  const signingOutRef = useRef(false);
  const sidebarOpen = sidebarOpenPath === pathname;

  // Register the PWA service worker once, on the client only. In development a
  // service worker only causes stale chunks and cached RSC payloads, so any
  // registration left over from an earlier run is removed instead.
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => registrations.forEach((registration) => registration.unregister()))
        .catch(() => {});
      if (typeof caches !== "undefined") {
        caches
          .keys()
          .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
          .catch(() => {});
      }
      return;
    }

    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, []);

  const bare = isBareRoute(pathname);
  const protectedRoute = !bare && (pathname.startsWith("/admin") || pathname.startsWith("/student"));

  useEffect(() => {
    if (loading) return;
    if (user) {
      signingOutRef.current = false;
    }
    if (signingOutRef.current) return;
    if (protectedRoute && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (user?.role === "STUDENT" && pathname.startsWith("/admin")) {
      router.replace("/student");
    }
  }, [loading, protectedRoute, pathname, router, user]);

  if (bare) return <>{children}</>;

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-800 border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50 text-sm text-gray-500">
        Redirecting to sign in…
      </div>
    );
  }

  const viewingStudentAsAdmin = isAdmin && pathname.startsWith("/student");
  const items = viewingStudentAsAdmin
    ? [...STUDENT_NAV, { name: "Admin Panel", href: "/admin", icon: Settings }]
    : isAdmin
      ? ADMIN_NAV
      : STUDENT_NAV;

  return (
    <div className="min-h-screen bg-gray-50">
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-64 border-r border-gray-200 bg-white transition-transform duration-300 md:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-gray-200 px-4">
          <Link href={isAdmin ? "/admin" : "/student"} className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-[#1e293b] text-sm font-bold text-white">
              CUET
            </div>
            <span className="font-bold tracking-tight text-[#1e293b]">CUET PG</span>
          </Link>
          <button
            onClick={() => setSidebarOpenPath(null)}
            className="p-1 text-gray-400 hover:text-gray-900 md:hidden"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-4 space-y-1 px-3">
          {items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => setSidebarOpenPath(null)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active ? "bg-[#1e293b] text-white" : "text-gray-700 hover:bg-gray-100 hover:text-[#1e293b]"
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="absolute bottom-0 left-0 w-full border-t border-gray-200 bg-white p-4">
          <Link
            href={viewingStudentAsAdmin ? "/student/profile" : isAdmin ? "/admin/profile" : "/student/profile"}
            onClick={() => setSidebarOpenPath(null)}
            className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-gray-50 transition-colors"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 bg-gray-100 text-xs font-semibold text-gray-600">
              {(user.name || user.email)[0]?.toUpperCase() || "U"}
            </div>
            <div className="flex min-w-0 flex-col">
              <div className="truncate text-sm font-semibold">{user.name || user.email}</div>
              <Badge variant="outline" className="w-fit text-xs capitalize">
                {user.role}
              </Badge>
            </div>
          </Link>
          <button
            onClick={async () => {
              signingOutRef.current = true;
              await logout();
              router.replace("/login");
            }}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-red-100 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/40 md:hidden"
          onClick={() => setSidebarOpenPath(null)}
        />
      )}

      <div className="md:pl-64">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-gray-200 bg-white px-4 md:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpenPath(sidebarOpen ? null : pathname)}
              className="p-2 text-gray-600 hover:text-gray-900 md:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-lg font-semibold text-gray-900">{titleFor(pathname)}</h1>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-lg border border-gray-200 px-3 py-1.5 text-sm text-gray-600 sm:flex">
              <Globe className="h-4 w-4" />
              <span>EN / हिंदी</span>
            </div>
            <Badge variant="outline" className="text-xs">
              {isAdmin ? "Admin" : "Student"}
            </Badge>
          </div>
        </header>
        <main className="p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
