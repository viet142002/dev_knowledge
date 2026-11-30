export function PlaceholderPage({ title, message }: { title: string; message: string }) {
  return (
    <>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">{message}</p>
    </>
  );
}
