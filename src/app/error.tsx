"use client";
import { useEffect } from "react";

/** A screen crashed: never leave a blank white page. Retry once on its own, then show a button. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
    let first = false; try { first = !sessionStorage.getItem("rs_err_retry"); if (first) sessionStorage.setItem("rs_err_retry", "1"); } catch { /* ignore */ }
    const t = setTimeout(() => { if (first) reset(); }, 400);
    const clear = setTimeout(() => { try { sessionStorage.removeItem("rs_err_retry"); } catch { /* ignore */ } }, 10000);
    return () => { clearTimeout(t); clearTimeout(clear); };
  }, [error, reset]);
  return (
    <div className="grid min-h-screen place-items-center bg-surface p-6 text-center">
      <div><p className="text-lg font-semibold">Something went wrong on this screen.</p>
        <div className="mt-4 flex justify-center gap-3">
          <button onClick={reset} className="h-11 rounded-xl bg-black px-6 text-sm font-bold text-white">Try again</button>
          <button onClick={() => { location.href = "/floor/"; }} className="h-11 rounded-xl border border-gray-300 bg-white px-6 text-sm font-bold">Back to tables</button>
        </div></div>
    </div>
  );
}
