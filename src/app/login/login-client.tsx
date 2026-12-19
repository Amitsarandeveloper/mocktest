"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/components/auth-provider";

export default function LoginPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [form, setForm] = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const safeNextPath = (value: string | null) => {
    if (!value) return null;
    try {
      const url = new URL(value, window.location.origin);
      if (url.origin !== window.location.origin) return null;
      if (url.pathname === "/login" || url.pathname === "/admin/login") return null;
      return `${url.pathname}${url.search}${url.hash}`;
    } catch {
      return null;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const user =
        mode === "login"
          ? await login(form.email, form.password)
          : await register(form.email, form.password);
      const fallback = user.role === "ADMIN" ? "/admin" : "/student";
      const requested = safeNextPath(new URLSearchParams(window.location.search).get("next"));
      let target = requested ?? fallback;
      if (user.role === "STUDENT" && target.startsWith("/admin")) target = "/student";
      if (user.role === "ADMIN" && target.startsWith("/student")) target = "/admin";
      // A full navigation guarantees the server-rendered shell and AuthProvider
      // pick up the new session cookie.
      window.location.assign(target);
    } catch (err: any) {
      setError(err.message || "Failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100 px-4">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="text-center">
          <CardTitle>{mode === "login" ? "Sign In" : "Create Account"}</CardTitle>
          <CardDescription>CUET PG Mass Communication Mock Test Platform</CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="mb-4 rounded border border-red-100 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
            </div>
            {mode === "register" && (
              <p className="text-xs text-gray-500">
                The first account created becomes the administrator. All later accounts are students.
              </p>
            )}
            <Button
              type="submit"
              className="w-full bg-[#1e293b] text-white hover:bg-[#334155]"
              disabled={loading}
            >
              {loading ? "Processing..." : mode === "login" ? "Sign in" : "Create account"}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="flex justify-center gap-4 text-sm">
          {mode === "login" ? (
            <span>
              Don&apos;t have an account?{" "}
              <button
                onClick={() => setMode("register")}
                className="font-semibold text-[#1e293b] underline underline-offset-4 hover:text-[#334155]"
              >
                Create account
              </button>
            </span>
          ) : (
            <span>
              Already have an account?{" "}
              <button
                onClick={() => setMode("login")}
                className="font-semibold text-[#1e293b] underline underline-offset-4 hover:text-[#334155]"
              >
                Sign in
              </button>
            </span>
          )}
        </CardFooter>
      </Card>
      <div className="absolute bottom-6 flex justify-center text-sm text-gray-500">
        <Link href="/" className="hover:text-gray-700">
          ← Back to home
        </Link>
      </div>
    </div>
  );
}
