"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/hooks/use-toast";
import { User, Shield, Mail, Calendar, Award, Bookmark, CheckCircle2, KeyRound } from "lucide-react";

interface ProfileData {
  user: {
    id: string;
    email: string;
    name: string | null;
    role: "ADMIN" | "STUDENT";
    createdAt: string;
    hasPassword: boolean;
  };
  stats: {
    totalAttempts: number;
    completedAttempts: number;
    avgPercentage: number;
    bestPercentage: number;
    bookmarks: number;
  };
}

export default function ProfileClient() {
  const { refreshUser } = useAuth();
  const { toast } = useToast();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [savingName, setSavingName] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/profile")
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Failed to load profile");
        return data as ProfileData;
      })
      .then((data) => {
        if (!active) return;
        setProfile(data);
        setName(data.user.name || "");
      })
      .catch((err: unknown) => {
        if (!active) return;
        const message = err instanceof Error ? err.message : "Failed to load profile";
        toast({ title: "Error", description: message, type: "error" });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  async function saveProfileName(e: React.FormEvent) {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) {
      return toast({ title: "Name required", description: "Please enter a display name.", type: "error" });
    }
    setSavingName(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clean }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Update failed");
      setProfile((prev) => (prev ? { ...prev, user: { ...prev.user, name: data.user.name } } : prev));
      await refreshUser();
      toast({ title: "Profile updated", description: "Your display name has been saved.", type: "success" });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update profile";
      toast({ title: "Update failed", description: message, type: "error" });
    } finally {
      setSavingName(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      return toast({
        title: "Invalid password",
        description: "New password must be at least 8 characters.",
        type: "error",
      });
    }
    if (newPassword !== confirmPassword) {
      return toast({
        title: "Passwords do not match",
        description: "Confirm password must match the new password.",
        type: "error",
      });
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Password update failed");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setProfile((prev) => (prev ? { ...prev, user: { ...prev.user, hasPassword: true } } : prev));
      toast({ title: "Password updated", description: "Your new password is active.", type: "success" });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update password";
      toast({ title: "Password update failed", description: message, type: "error" });
    } finally {
      setSavingPassword(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-800 border-t-transparent" />
      </div>
    );
  }

  if (!profile) {
    return (
      <Card className="border border-gray-200">
        <CardContent className="py-10 text-center text-sm text-gray-500">
          Unable to load your profile.
        </CardContent>
      </Card>
    );
  }

  const initial = (profile.user.name || profile.user.email)[0]?.toUpperCase() || "U";

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">User Profile</h1>
        <p className="text-sm text-muted-foreground">View your account details, exam stats, and security settings.</p>
      </div>

      <Card className="border border-gray-200">
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#1e293b] text-xl font-bold text-white">
              {initial}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold text-gray-900 truncate">
                  {profile.user.name || profile.user.email.split("@")[0]}
                </h2>
                <Badge variant="outline" className="text-xs">
                  <Shield className="h-3 w-3 mr-1" /> {profile.user.role}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600">
                <span className="flex items-center gap-1.5">
                  <Mail className="h-4 w-4 text-gray-400" /> {profile.user.email}
                </span>
                <span className="flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-gray-400" /> Joined{" "}
                  {new Date(profile.user.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border border-gray-200">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-xs font-medium text-gray-500 uppercase">Tests Taken</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{profile.stats.totalAttempts}</div>
            <p className="text-xs text-muted-foreground">{profile.stats.completedAttempts} submitted</p>
          </CardContent>
        </Card>
        <Card className="border border-gray-200">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-xs font-medium text-gray-500 uppercase">Average Score</CardTitle>
            <User className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{profile.stats.avgPercentage.toFixed(0)}%</div>
            <p className="text-xs text-muted-foreground">across completed</p>
          </CardContent>
        </Card>
        <Card className="border border-gray-200">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-xs font-medium text-gray-500 uppercase">Best Score</CardTitle>
            <Award className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{profile.stats.bestPercentage.toFixed(0)}%</div>
            <p className="text-xs text-muted-foreground">personal best</p>
          </CardContent>
        </Card>
        <Card className="border border-gray-200">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-xs font-medium text-gray-500 uppercase">Bookmarks</CardTitle>
            <Bookmark className="h-4 w-4 text-purple-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{profile.stats.bookmarks}</div>
            <p className="text-xs text-muted-foreground">saved questions</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Card className="border border-gray-200">
          <CardHeader>
            <CardTitle className="text-base">Profile Information</CardTitle>
            <CardDescription>Update how your name appears in the portal.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveProfileName} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="profile-email">Email</Label>
                <Input id="profile-email" value={profile.user.email} disabled className="bg-gray-50" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-name">Display Name</Label>
                <Input
                  id="profile-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  maxLength={80}
                />
              </div>
              <Button type="submit" disabled={savingName} className="bg-[#1e293b] text-white hover:bg-[#334155]">
                {savingName ? "Saving..." : "Save Profile"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="border border-gray-200">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <KeyRound className="h-4 w-4" /> Change Password
            </CardTitle>
            <CardDescription>Update your account password (minimum 8 characters).</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={changePassword} className="space-y-4">
              {profile.user.hasPassword && (
                <div className="space-y-2">
                  <Label htmlFor="current-password">Current Password</Label>
                  <Input
                    id="current-password"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                  />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="new-password">New Password</Label>
                <Input
                  id="new-password"
                  type="password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirm New Password</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" variant="outline" disabled={savingPassword}>
                {savingPassword ? "Updating..." : "Update Password"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
