export function ComingSoon({ title }: { title: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-black/10 py-24 text-center">
      <h1 className="text-2xl font-semibold tracking-heading text-dark">{title}</h1>
      <p className="text-secondary mt-2">Coming soon.</p>
    </div>
  );
}
