export function RouteError() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">Reload the page to try again.</p>
      <button
        type="button"
        onClick={() => location.reload()}
        className="mt-4 rounded border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
      >
        Reload
      </button>
    </main>
  );
}
