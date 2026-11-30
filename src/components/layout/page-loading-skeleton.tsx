import { Skeleton } from "@/components/ui/skeleton";

export function PageLoadingSkeleton({ kind = "content" }: { kind?: "content" | "dashboard" | "catalog" | "designer" }) {
  return (
    <div aria-busy="true" aria-label="Loading page content" className="mx-auto w-full max-w-[1440px] space-y-8 px-4 py-8 sm:px-6 lg:px-10">
      <div className="space-y-3">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      {kind === "dashboard" ? <>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)}</div>
        <Skeleton className="h-80" />
        <Skeleton className="h-64" />
      </> : kind === "catalog" ? <>
        <div className="flex gap-3"><Skeleton className="h-10 w-40" /><Skeleton className="h-10 w-32" /><Skeleton className="h-10 flex-1" /></div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="space-y-3"><Skeleton className="aspect-[4/3]" /><Skeleton className="h-5 w-2/3" /><Skeleton className="h-4 w-1/2" /></div>)}</div>
      </> : kind === "designer" ? <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]"><Skeleton className="aspect-[7/5]" /><Skeleton className="h-[36rem]" /></div> : <>
        <Skeleton className="h-32" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-56" />)}</div>
      </>}
    </div>
  );
}
