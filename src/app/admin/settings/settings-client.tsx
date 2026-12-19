"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ShieldCheck, Globe, Languages, Clock, Bell } from "lucide-react";

export default function SettingsPage() {
  const [autoPublish, setAutoPublish] = useState(false);
  const [emailNotif, setEmailNotif] = useState(true);
  const [offlineMode, setOfflineMode] = useState(true);

  return (
    <div className="space-y-6">
      <div className="flex-1">
        <h1 className="text-2xl font-bold text-gray-900">Application Settings</h1>
        <p className="text-sm text-muted-foreground">Configure platform behavior and policies.</p>
      </div>

      <Card className="border border-gray-200">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Marking Policy</CardTitle>
        </CardHeader>
        <CardContent className="pt-0 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Use question-level marks from imported files</p>
              <p className="text-xs text-gray-500">Respect positive/negative marks extracted from each DOCX question block.</p>
            </div>
            <Switch checked={autoPublish} onCheckedChange={setAutoPublish} />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Default negative marking</p>
              <p className="text-xs text-gray-500">Applied when question-level marks are unavailable.</p>
            </div>
            <Input type="number" defaultValue="0" className="w-20" />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Default language</p>
              <p className="text-xs text-gray-500">Student-facing question language.</p>
            </div>
            <select className="h-10 w-40 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <option>Both (English + Hindi)</option>
              <option>English only</option>
              <option>Hindi only</option>
            </select>
          </div>
        </CardContent>
      </Card>

      <Card className="border border-gray-200">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Offline & PWA</CardTitle>
        </CardHeader>
        <CardContent className="pt-0 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" />
              <div>
                <p className="font-medium">Enable offline examinations</p>
                <p className="text-xs text-gray-500">Allow students to download and attempt tests without internet.</p>
              </div>
            </div>
            <Switch checked={offlineMode} onCheckedChange={setOfflineMode} />
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4" />
              <div>
                <p className="font-medium">Google Drive sync</p>
                <p className="text-xs text-gray-500">Auto-import from connected Drive folder.</p>
              </div>
            </div>
            <Switch checked={false} onCheckedChange={() => {}} disabled />
          </div>
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Languages className="h-4 w-4" />
              <CardTitle className="text-sm font-medium">Bilingual Support</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <p className="text-sm text-gray-600">All questions support English and Hindi. Students can toggle languages during an exam without losing selected answers.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4" />
              <CardTitle className="text-sm font-medium">Timer Configuration</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <p className="text-sm text-gray-600">Countdown timer persisted for refresh recovery. Server-authoritative timing online; local deadline offline with auto-submit.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
