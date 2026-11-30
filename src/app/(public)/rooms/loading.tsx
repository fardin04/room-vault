import { Skeleton } from "@/components/ui/misc";

export default function Loading() {
  return (
    <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-4 py-10 lg:px-8" aria-busy="true" aria-label="Loading rooms">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-14 w-full" />
      <div className="flex flex-col gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    </div>
  );
}
