"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

type Checker = { check: (pw: string) => { score: number } };
let checker: Promise<Checker> | null = null;

// zxcvbn and its dictionaries are large, so they load only once someone types a password.
function getChecker() {
  checker ??= Promise.all([import("@zxcvbn-ts/core"), import("@zxcvbn-ts/language-common")]).then(
    ([core, common]) => new core.ZxcvbnFactory({ dictionary: { ...common.dictionary }, graphs: common.adjacencyGraphs }),
  );
  return checker;
}

const LABELS = ["Very weak", "Weak", "Fair", "Strong", "Very strong"];

/** Strength hint only. The server enforces length and the breach check. */
export function PasswordMeter({ password }: { password: string }) {
  const [score, setScore] = useState<number | null>(null);

  useEffect(() => {
    if (!password) return;
    let alive = true;
    getChecker().then((c) => alive && setScore(c.check(password.slice(0, 128)).score));
    return () => {
      alive = false;
    };
  }, [password]);

  if (!password || score === null) return <p className="text-xs text-fg-3">At least 10 characters. A short phrase works well</p>;
  const good = score >= 3;
  return (
    <div className="flex items-center gap-3" aria-live="polite">
      <div className="flex flex-1 gap-1" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={cn("h-1 flex-1 rounded-full", i < score ? (good ? "bg-approved" : "bg-pending") : "bg-raised")} />
        ))}
      </div>
      <span className={cn("text-xs", good ? "text-approved" : "text-pending")}>{LABELS[score]}</span>
    </div>
  );
}
