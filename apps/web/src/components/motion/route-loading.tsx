export function RouteLoading() {
  return (
    <div className="kracs-loader" role="status" aria-live="polite">
      <p className="text-2xl font-black tracking-tight text-[#1a1a1a]">KRACS</p>
      <span className="kracs-loader-bar" />
      <span className="sr-only">Loading</span>
    </div>
  );
}
