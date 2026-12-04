"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { friendlyError } from "./errors";
import { cacheRead, cacheWrite } from "./cache2";

/**
 * Load data on mount / when deps change. `fn` may change every render; it is read through a ref.
 * With `cacheKey` the last result is kept in localStorage: it shows instantly on the next visit
 * (or page reload) while a fresh copy loads quietly in the background — fewer blank screens and
 * fewer waits on the server. Don't pass a key for anything a role must not keep on the device.
 */
export function useLoad<T>(fn: () => Promise<T>, deps: any[] = [], cacheKey?: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef(fn); ref.current = fn;
  const keyRef = useRef(cacheKey); keyRef.current = cacheKey;
  const seq = useRef(0);
  const reload = useCallback(async () => {
    const my = ++seq.current;
    setError(null);
    const k = keyRef.current ? `ui:${keyRef.current}` : null;
    const seen = k ? (cacheRead(k) as T | undefined) : undefined;
    if (seen !== undefined) { setData(seen); setLoading(false); } else setLoading(true);
    try {
      const d = await ref.current();
      if (my === seq.current) { setData(d); if (k) cacheWrite(k, d); }
    } catch (e) { if (my === seq.current) setError(friendlyError(e)); }
    finally { if (my === seq.current) setLoading(false); }
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { reload(); }, deps);
  return { data, loading, error, reload, setData };
}
