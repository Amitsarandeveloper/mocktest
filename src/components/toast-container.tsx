"use client";

import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from "lucide-react";

export function ToastContainer() {
  const { toasts, dismiss } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed top-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0 pointer-events-none"
    >
      {toasts.map((t) => {
        const style =
          t.type === "success"
            ? "border-green-200 bg-green-50 text-green-900"
            : t.type === "error"
              ? "border-red-200 bg-red-50 text-red-900"
              : t.type === "warning"
                ? "border-amber-200 bg-amber-50 text-amber-900"
                : "border-gray-200 bg-white text-gray-900";

        const Icon =
          t.type === "success"
            ? CheckCircle2
            : t.type === "error"
              ? AlertCircle
              : t.type === "warning"
                ? AlertTriangle
                : Info;

        return (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-lg border p-4 shadow-lg ${style}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1">
              {t.title && <div className="text-sm font-semibold">{t.title}</div>}
              {t.description && <div className="mt-0.5 text-xs opacity-90">{t.description}</div>}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="rounded p-0.5 opacity-60 hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
