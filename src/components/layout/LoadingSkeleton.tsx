export const LoadingSkeleton = () => (
  <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
    {[0, 1, 2, 3].map((i) => (
      <div key={i} className="h-24 animate-pulse rounded-xl border border-border bg-card" />
    ))}
  </div>
);
