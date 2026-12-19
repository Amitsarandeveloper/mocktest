import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import Shell from "@/components/shell";
import { AuthProvider } from "@/components/auth-provider";
import { ToastContainer } from "@/components/toast-container";

export const metadata: Metadata = {
  title: "CUET PG Mock Test",
  description: "CUET PG Mass Communication Bilingual Mock Test Platform with CBT interface, timer, negative marking, and offline PWA support.",
  openGraph: {
    title: "CUET PG Mass Communication Mock Test",
    description: "Bilingual mock test platform for CUET PG Mass Communication.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full" data-scroll-behavior="smooth">
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#1e293b" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="CUET PG Mock" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body className="h-full">
        <AuthProvider>
          <Suspense
            fallback={
              <div className="flex min-h-screen items-center justify-center bg-gray-50">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-800 border-t-transparent" />
              </div>
            }
          >
            <Shell>{children}</Shell>
          </Suspense>
          <ToastContainer />
        </AuthProvider>
      </body>
    </html>
  );
}
