export function ProductCardSkeleton() {
  return (
    <div className="animate-pulse overflow-hidden rounded-lg border border-white/10 bg-[#190740]">
      <div className="aspect-[3/4] w-full bg-[#2c0f69]" />
      <div className="space-y-2.5 p-3.5">
        <div className="h-3 w-16 rounded bg-white/10" />
        <div className="h-4 w-4/5 rounded bg-white/15" />
        <div className="h-3 w-20 rounded bg-white/10" />
        <div className="flex items-end justify-between pt-2">
          <div className="h-6 w-20 rounded bg-white/15" />
          <div className="h-4 w-12 rounded bg-white/10" />
        </div>
      </div>
    </div>
  );
}

export function BlockGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {Array.from({ length: count }).map((_, idx) => (
        <ProductCardSkeleton key={idx} />
      ))}
    </div>
  );
}
