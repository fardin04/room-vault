"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-[28px] font-medium leading-8">Something went wrong</h1>
      <p className="text-sm text-fg-2">Try again. If it keeps happening, tell the RoomVault team the reference below</p>
      {error.digest ? <p className="font-mono text-xs text-fg-3">Ref {error.digest}</p> : null}
      <Button variant="secondary" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
