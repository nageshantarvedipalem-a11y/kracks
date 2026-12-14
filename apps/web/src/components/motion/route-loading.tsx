export function RouteLoading() {
  return (
    <div className="kracs-loader" role="status" aria-live="polite">
      <p className="text-2xl font-black tracking-tight text-[#0b1a45]">KRACS</p>
      <span className="kracs-loader-bar" />
      <span className="sr-only">Loading</span>
    </div>
  );
}
