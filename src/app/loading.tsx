import { Skeleton } from "@/components/ui/skeleton";

export default function GlobalLoading() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-12 sm:px-6 lg:px-8">
      <Skeleton className="h-10 w-72" />
      <Skeleton className="h-44 w-full rounded-xl" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Skeleton className="aspect-[3/4.2] w-full rounded-xl" />
        <Skeleton className="aspect-[3/4.2] w-full rounded-xl" />
        <Skeleton className="aspect-[3/4.2] w-full rounded-xl" />
        <Skeleton className="aspect-[3/4.2] w-full rounded-xl" />
      </div>
    </div>
  );
}
