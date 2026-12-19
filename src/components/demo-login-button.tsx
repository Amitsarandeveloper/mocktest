"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

export function DemoLoginButton() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  async function handleDemoLogin() {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/demo-login", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Demo login failed");
      }
      window.location.assign(data.redirectTo || "/student");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Demo login failed";
      toast({ title: "Demo login failed", description: message, type: "error" });
      setLoading(false);
    }
  }

  return (
    <Button
      onClick={handleDemoLogin}
      disabled={loading}
      className="bg-[#1e293b] text-white hover:bg-[#334155]"
    >
      {loading ? "Signing in..." : "Try Demo"}
    </Button>
  );
}
