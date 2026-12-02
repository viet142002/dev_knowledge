export function RouteError() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="mt-2 text-muted">Reload the page to try again.</p>
      <button
        type="button"
        onClick={() => location.reload()}
        className="mt-4 rounded-md border border-control px-3 py-2 text-sm hover:bg-surface"
      >
        Reload
      </button>
    </main>
  );
}
