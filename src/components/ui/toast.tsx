"use client";

import * as React from "react";
import * as ToastPrimitive from "@radix-ui/react-toast";
import { ChevronRight, CircleCheck, CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

const ToastProvider = ToastPrimitive.Provider;

const ToastViewport = React.forwardRef<
  React.ElementRef<typeof ToastPrimitive.Viewport>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitive.Viewport>
>(({ className, ...props }, ref) => (
  <ToastPrimitive.Viewport
    ref={ref}
    className={cn(
      "fixed top-0 z-[100] flex max-h-[40vh] w-full flex-col-reverse p-4 sm:bottom-0 sm:right-0 sm:top-auto sm:flex-col md:max-w-[420px]",
      className
    )}
    {...props}
  />
));
ToastViewport.displayName = "ToastViewport";

const TOAST_TOGGLE_DURATION = 150;

const Toast = React.forwardRef<
  React.ElementRef<typeof ToastPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitive.Root>
>(({ className, ...props }, ref) => {
  return (
    <ToastPrimitive.Root
      ref={ref}
      className={cn(
        "relative flex items-center gap-4 overflow-hidden rounded-lg border bg-background p-6 text-foreground shadow-lg transition-all data-[swipe=cancel]:transition-none data-[swipe=move]:transition-none data-[swipe=end]:transition-none",
        className
      )}
      {...props}
    >
      <ToastPrimitive.Title />
      <ToastPrimitive.Description />
      <ToastPrimitive.Close className="absolute right-2 top-2 rounded-sm p-1 text-muted-foreground transition-colors hover:text-foreground focus:outline-none focus:ring-1 focus:ring-ring data-[state=open]:bg-accent" />
    </ToastPrimitive.Root>
  );
});
Toast.displayName = "Toast";

const ToastAction = React.forwardRef<
  React.ElementRef<typeof ToastPrimitive.Action>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitive.Action>
>(({ className, ...props }, ref) => (
  <ToastPrimitive.Action
    ref={ref}
    className={cn("inline-flex items-center gap-1 rounded-md bg-transparent px-2 py-1.5 text-sm font-medium transition-colors hover:text-accent focus:outline-none focus:ring-1 focus:ring-ring disabled:pointer-events-none", className)}
    {...props}
  />
));
ToastAction.displayName = "ToastAction";

export { ToastProvider, ToastViewport, Toast, ToastAction };
