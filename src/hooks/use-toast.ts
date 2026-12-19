"use client";

import { useCallback, useSyncExternalStore, type ReactElement } from "react";

type ToastType = "default" | "success" | "error" | "warning" | "info";

export interface CustomToastProps {
  id?: string;
  title?: string;
  description?: string;
  action?: ReactElement;
  type?: ToastType;
  duration?: number;
}

interface ToastItem extends CustomToastProps {
  id: string;
}

let count = 0;
function genId() {
  return (++count).toString();
}

let memoryToasts: ToastItem[] = [];
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return memoryToasts;
}

const EMPTY_TOASTS: ToastItem[] = [];
function getServerSnapshot() {
  return EMPTY_TOASTS;
}

export function dismissToast(id: string) {
  memoryToasts = memoryToasts.filter((t) => t.id !== id);
  notify();
}

export function pushToast(props: CustomToastProps) {
  const id = props.id || genId();
  const exists = memoryToasts.some((t) => t.id === id);
  memoryToasts = exists
    ? memoryToasts.map((t) => (t.id === id ? { ...t, ...props, id } : t))
    : [...memoryToasts, { ...props, id }];
  notify();

  const duration = props.duration ?? 4500;
  if (duration > 0 && typeof window !== "undefined") {
    window.setTimeout(() => {
      dismissToast(id);
    }, duration);
  }

  return {
    id,
    dismiss: () => dismissToast(id),
  };
}

export function useToast() {
  const toasts = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const toast = useCallback((props: CustomToastProps) => pushToast(props), []);

  return { toasts, toast, dismiss: dismissToast };
}

const toastApi = { useToast };
export default toastApi;
