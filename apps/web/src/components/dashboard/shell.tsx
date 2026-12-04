import Link from "next/link";

export function Shell({ title, links, children }: { title: string; links: Array<{ href: string; label: string }>; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 md:grid-cols-[200px_1fr]">
        <aside>
          <Link href="/" className="font-display text-2xl">KRACS</Link>
          <p className="mt-1 text-xs uppercase tracking-[0.16em] text-[var(--muted-foreground)]">{title}</p>
          <nav className="mt-6 flex flex-col gap-2 text-sm">
            {links.map((link) => (
              <Link key={link.href} href={link.href} className="rounded-full px-3 py-2 hover:bg-muted">{link.label}</Link>
            ))}
          </nav>
        </aside>
        <div>{children}</div>
      </div>
    </div>
  );
}
