export default function Loading() {
  return (
    <main
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 py-12"
      aria-busy="true"
    >
      <div className="bg-surface-muted h-9 w-56 animate-pulse rounded-lg" />
      <div className="bg-surface-muted h-4 w-80 animate-pulse rounded" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div
            key={index}
            className="border-border-subtle bg-surface h-48 animate-pulse rounded-xl border"
          />
        ))}
      </div>
      <span className="sr-only">Loading rooms…</span>
    </main>
  );
}
