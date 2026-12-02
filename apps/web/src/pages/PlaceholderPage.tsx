export function PlaceholderPage({ title, message }: { title: string; message: string }) {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-muted">{message}</p>
    </>
  );
}
