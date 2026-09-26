"use client";

/**
 * Toast Provider menggunakan Sonner
 */

import { Toaster as SonnerToaster } from "sonner";

export function Toaster() {
  return (
    <SonnerToaster
      position="top-right"
      toastOptions={{
        classNames: {
          toast: "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-muted-foreground",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
          success: "group-[.toaster]:bg-green-50 dark:group-[.toaster]:bg-green-950 group-[.toaster]:border-green-200 dark:group-[.toaster]:border-green-800 group-[.toast]:text-green-900 dark:group-[.toast]:text-green-100",
          error: "group-[.toaster]:bg-red-50 dark:group-[.toaster]:bg-red-950 group-[.toaster]:border-red-200 dark:group-[.toaster]:border-red-800 group-[.toast]:text-red-900 dark:group-[.toast]:text-red-100",
          warning: "group-[.toaster]:bg-yellow-50 dark:group-[.toaster]:bg-yellow-950 group-[.toaster]:border-yellow-200 dark:group-[.toaster]:border-yellow-800 group-[.toast]:text-yellow-900 dark:group-[.toast]:text-yellow-100",
          info: "group-[.toaster]:bg-blue-50 dark:group-[.toaster]:bg-blue-950 group-[.toaster]:border-blue-200 dark:group-[.toaster]:border-blue-800 group-[.toast]:text-blue-900 dark:group-[.toast]:text-blue-100",
        },
      }}
    />
  );
}
