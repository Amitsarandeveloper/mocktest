import Link from "next/link";
import React from "react";
import { Button } from "@/components/ui/button";
import { DemoLoginButton } from "@/components/demo-login-button";
import { TestTube, Users, ShieldCheck, Globe, Languages, Monitor, Wallet } from "lucide-react";

export default function Home() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <nav className="border-b border-gray-200 bg-white sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded bg-[#1e293b] flex items-center justify-center text-white font-bold text-sm">CUET</div>
              <span className="font-bold text-[#1e293b] tracking-tight">CUET PG Mock Test</span>
            </div>
            <div className="flex items-center gap-4">
              <Link href="/login" className="text-sm font-medium text-gray-600 hover:text-[#1e293b]">Sign in</Link>
              <Link href="/admin/login" className="text-sm font-medium text-gray-600 hover:text-[#1e293b]">Admin</Link>
              <DemoLoginButton />
            </div>
          </div>
        </div>
      </nav>

      <div className="bg-[#1e293b] px-6 py-16 md:py-24">
        <div className="max-w-5xl mx-auto text-center">
          <h1 className="text-4xl md:text-6xl font-bold text-white tracking-tight mb-6">
            CUET PG Mass Communication<br />
            <span className="text-[#38bdf8]">Bilingual Mock Test Platform</span>
          </h1>
          <p className="text-gray-200 text-lg mb-10 max-w-2xl mx-auto">
            Prepare for CUET PG Mass Communication with bilingual (English + Hindi) mock tests,
            professional CBT interface, timer, negative marking, and offline PWA support.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/login">
              <Button className="w-full sm:w-auto bg-white text-[#1e293b] px-8 py-3 text-lg hover:bg-gray-100">Start Practicing</Button>
            </Link>
            <Link href="/admin/login">
              <Button variant="outline" className="w-full sm:w-auto bg-transparent border-gray-400 text-white px-8 py-3 text-lg hover:bg-white/10">Admin Panel</Button>
            </Link>
          </div>
          <div className="mt-10 flex justify-center">
            <div className="flex gap-2">
              {[TestTube, Users, ShieldCheck, Monitor, Languages, Wallet].map((Icon, i) => (
                <div key={i} className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center border border-white/20 backdrop-blur">
                  <Icon className="h-6 w-6 text-[#38bdf8]" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto py-16 px-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-10 text-center">Key Features</h2>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { title: "Bilingual Questions", desc: "English + Hindi side by side. Switch languages without losing answers.", icon: Languages },
            { title: "DOCX Table Importer", desc: "Imports your exact 8-row MCQ table format with answer status detection.", icon: FileIcon },
            { title: "CBT Exam Interface", desc: "Professional computer-based test with timer, palette, review, and auto-save.", icon: Monitor },
            { title: "Negative Marking", desc: "Question-level or test-level marking policy with server-side scoring.", icon: Wallet },
            { title: "Offline PWA", desc: "Installable app with service worker and IndexedDB for offline attempts.", icon: ShieldCheck },
            { title: "Google Drive Sync", desc: "Auto-import question banks from Google Drive with OAuth.", icon: Globe },
          ].map((f, i) => (
            <div key={i} className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-md transition">
              <div className="h-10 w-10 rounded bg-[#1e293b]/10 flex items-center justify-center text-[#1e293b] mb-4">{React.createElement(f.icon)}</div>
              <h3 className="font-semibold text-gray-900 mb-2">{f.title}</h3>
              <p className="text-sm text-gray-600 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function FileIcon() {
  return (
    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  );
}
