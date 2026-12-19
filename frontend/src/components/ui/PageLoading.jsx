import TopProgress from './TopProgress.jsx';

export default function PageLoading() {
  return (
    <main role="status" aria-label="Memuat halaman" className="mx-auto max-w-6xl space-y-5 px-4 pt-8 lg:px-10 lg:pt-12">
      <TopProgress active />
      <div className="flex items-center gap-3 text-[0.875rem] text-ink-2">
        <span aria-hidden="true" className="size-5 animate-spin rounded-full border-[2.5px] border-ink border-r-transparent" />
        Memuat halaman…
      </div>
      <div className="h-10 w-48 animate-pulse rounded-lg bg-sunken" />
      <div className="h-12 animate-pulse rounded-lg bg-sunken" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-xl bg-sunken" />
        ))}
      </div>
    </main>
  );
}
