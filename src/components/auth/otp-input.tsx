"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Six digit boxes; typing advances, Backspace goes back, pasting fills all. Submits as one `name` field. */
export function OtpInput({ name = "otp", invalid, describedBy }: { name?: string; invalid?: boolean; describedBy?: string }) {
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  const setAt = (i: number, v: string) => setDigits((d) => d.map((x, j) => (j === i ? v : x)));

  function onPaste(e: React.ClipboardEvent) {
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!text) return;
    e.preventDefault();
    setDigits(Array.from({ length: 6 }, (_, i) => text[i] ?? ""));
    refs.current[Math.min(text.length, 5)]?.focus();
  }

  return (
    <div className="flex gap-2" onPaste={onPaste}>
      <input type="hidden" name={name} value={digits.join("")} />
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={1}
          aria-label={`Digit ${i + 1}`}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={cn(
            "size-12 rounded-control border border-hairline-strong bg-surface text-center font-mono text-xl text-fg transition-colors focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
            invalid && "border-rejected",
          )}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(-1);
            setAt(i, v);
            if (v) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !digits[i]) refs.current[i - 1]?.focus();
          }}
        />
      ))}
    </div>
  );
}
