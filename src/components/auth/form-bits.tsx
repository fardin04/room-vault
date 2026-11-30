"use client";

import { useFormStatus } from "react-dom";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SubmitButton({ children, className, disabled }: { children: React.ReactNode; className?: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" loading={pending} disabled={disabled} className={className}>
      {children}
    </Button>
  );
}

export function FormMessage({ error, message }: { error?: string; message?: string }) {
  if (error) {
    return (
      <p role="alert" className="flex items-start gap-2 rounded-control border border-rejected/30 bg-rejected/5 px-3 py-2 text-[13px] text-rejected">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
        {error}
      </p>
    );
  }
  if (message) {
    return (
      <p role="status" className="flex items-start gap-2 rounded-control border border-approved/30 bg-approved/5 px-3 py-2 text-[13px] text-approved">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
        {message}
      </p>
    );
  }
  return null;
}

/** Common aria wiring for an input with an inline error. */
export const errProps = (id: string, error?: string) =>
  error ? { "aria-invalid": true as const, "aria-describedby": `${id}-error` } : {};
