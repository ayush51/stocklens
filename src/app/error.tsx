"use client";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="text-muted-foreground text-sm">The page couldn&apos;t load. Try again in a moment.</p>
      <button type="button" onClick={reset} className="text-sm font-medium underline">
        Try again
      </button>
    </main>
  );
}
