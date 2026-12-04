"use client";

import { useParams, usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Value of a dynamic route segment such as /p/[slug].
 *
 * The static build (FTP hosting) generates each dynamic page once, as "_", and the web server serves that
 * shell for every value. So the real value is read from the address bar after mount; in `next dev` the
 * router params are used. `position` is the segment index in the URL path (/p/<slug> → 1).
 */
export function useRouteParam(name: string, position: number): string | null {
  const params = useParams<Record<string, string>>();
  const pathname = usePathname();
  const [value, setValue] = useState<string | null>(null);
  useEffect(() => {
    const parts = window.location.pathname.split("/").filter(Boolean);
    const fromUrl = parts[position] ? decodeURIComponent(parts[position]) : null;
    const fromRouter = params?.[name] && params[name] !== "_" ? params[name] : null;
    setValue(fromUrl && fromUrl !== "_" ? fromUrl : fromRouter);
  }, [params, pathname, name, position]);
  return value;
}
