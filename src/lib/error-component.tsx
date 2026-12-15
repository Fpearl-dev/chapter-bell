import type { ErrorComponentProps } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";

const FALLBACK_MESSAGE = "An unexpected error occurred. Try reloading the page.";

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return FALLBACK_MESSAGE;
}

export function AppErrorComponent({ error }: ErrorComponentProps) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center text-ink">
      <div className="glass flex max-w-md flex-col items-center gap-3 rounded-card px-6 py-8">
        <span className="text-bell" aria-hidden="true">
          <TriangleAlert className="size-10" strokeWidth={1.75} />
        </span>
        <h1 className="font-display text-2xl">Something went wrong</h1>
        <p className="max-w-md text-sm break-words text-muted">{errorMessage(error)}</p>
      </div>
    </main>
  );
}
