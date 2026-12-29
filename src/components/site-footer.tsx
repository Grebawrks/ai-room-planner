export function SiteFooter() {
  return (
    <footer className="border-border-subtle border-t">
      <div className="text-muted-foreground mx-auto flex w-full max-w-6xl flex-col gap-1 px-5 py-6 text-xs sm:flex-row sm:items-center sm:justify-between">
        <p>AI Room Planner &middot; rule-based layout engine</p>
        <p>
          All measurements in centimetres. Plans are a starting point, not a building
          specification.
        </p>
      </div>
    </footer>
  );
}
