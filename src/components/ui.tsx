"use client";
import { ReactNode, useEffect } from "react";
import { X, Loader2, Inbox } from "lucide-react";
import { useToasts } from "@/store/toast";

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

export function Button({ variant = "primary", size = "md", loading, className, children, ...p }:
  { variant?: "primary" | "ghost" | "danger" | "soft"; size?: "sm" | "md"; loading?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const v = { primary: "bg-primary text-white hover:bg-primary-container", soft: "bg-surface-container text-ink hover:bg-surface-high", ghost: "bg-card text-ink border border-line/60 hover:bg-surface-low", danger: "bg-error text-white hover:opacity-90" }[variant];
  return (
    <button {...p} disabled={p.disabled || loading}
      className={cx("inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed no-print", size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2.5 text-sm", v, className)}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}{children}
    </button>
  );
}

export const Card = ({ className, children }: { className?: string; children: ReactNode }) =>
  <div className={cx("rounded-2xl bg-card shadow-card border border-gray-100", className)}>{children}</div>;

export function PageHeader({ crumb, title, sub, actions }: { crumb?: string; title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 no-print">
      <div className="min-w-0" data-guide="page-title">
        {crumb && <p className="label !text-brand-700 mb-1">{crumb}</p>}
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {sub && <p className="mt-1 max-w-2xl text-sm text-ink-variant">{sub}</p>}
      </div>
      {actions && <div data-guide="page-actions" className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const TONES: Record<string, string> = {
  green: "bg-primary-soft text-brand-700", red: "bg-error-soft text-error-ink", amber: "bg-amber-soft text-amber-ink",
  gray: "bg-surface-container text-ink-variant", blue: "bg-blue-100 text-blue-800",
};
export const Badge = ({ tone = "gray", children }: { tone?: keyof typeof TONES; children: ReactNode }) =>
  <span className={cx("inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap", TONES[tone])}>{children}</span>;

export const STATUS_TONE: Record<string, keyof typeof TONES> = {
  DRAFT: "gray", PENDING_APPROVAL: "amber", PENDING: "amber", APPROVED: "green", PARTIALLY_RECEIVED: "blue", RECEIVED: "green",
  CANCELLED: "gray", REJECTED: "red", APPLIED: "green", PREVIEW: "gray", ACTIVE: "green", QUARANTINE: "amber", DAMAGED: "red", DEPLETED: "gray",
  PROCESSING: "amber", FAILED: "red", CLOSED_SHORT: "gray", COUNTING: "blue", SUBMITTED: "amber", COMPLETED: "green", VERIFIED: "blue", AWAITING_VERIFICATION: "amber",
};
export const StatusBadge = ({ s }: { s: string }) => <Badge tone={STATUS_TONE[s] ?? "gray"}>{s.replace(/_/g, " ")}</Badge>;

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4 no-print" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cx("flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-card shadow-xl sm:rounded-2xl", wide ? "sm:max-w-3xl" : "sm:max-w-lg")}>
        <div className="flex items-center justify-between border-b border-line/40 px-5 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 hover:bg-surface-container"><X className="h-5 w-5" /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line/40 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

const fieldBase = "w-full rounded-xl border border-gray-200 bg-card px-3.5 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100 disabled:bg-surface-low";
export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label mb-1 block">{label}</span>{children}
      {hint && !error && <span className="mt-1 block text-xs text-outline">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-error">{error}</span>}
    </label>
  );
}
export const Input = (p: React.InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx(fieldBase, p.className)} />;
export const Select = (p: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx(fieldBase, p.className)} />;
export const Textarea = (p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={cx(fieldBase, p.className)} />;

export function Table({ head, children, empty }: { head: (string | { t: string; right?: boolean })[]; children: ReactNode; empty?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="bg-surface-low text-left">{head.map((h, i) => {
          const t = typeof h === "string" ? h : h.t; const r = typeof h !== "string" && h.right;
          return <th key={i} className={cx("label px-4 py-3 whitespace-nowrap", r && "text-right")}>{t}</th>;
        })}</tr></thead>
        <tbody className="divide-y divide-line/30">{children}</tbody>
      </table>
      {empty && <Empty text="Nothing here yet" />}
    </div>
  );
}
export const Td = ({ right, className, children, ...p }: { right?: boolean } & React.TdHTMLAttributes<HTMLTableCellElement>) =>
  <td {...p} className={cx("px-4 py-3 align-top", right && "text-right num", className)}>{children}</td>;

export const Empty = ({ text }: { text: string }) =>
  <div className="flex flex-col items-center gap-2 py-12 text-outline"><Inbox className="h-8 w-8" /><p className="text-sm">{text}</p></div>;
export const Spinner = () => <div className="flex justify-center py-12 text-primary"><Loader2 className="h-6 w-6 animate-spin" /></div>;
export const ErrorBox = ({ text, retry }: { text: string; retry?: () => void }) =>
  <div className="rounded-lg bg-error-soft p-4 text-sm text-error-ink">{text}{retry && <button onClick={retry} className="ml-3 font-semibold underline">Retry</button>}</div>;

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: string; tone?: "red" | "green" }) {
  return (
    <Card className="p-5">
      <p className="label">{label}</p>
      <p className={cx("mt-2 text-2xl font-bold num", tone === "red" && "text-error", tone === "green" && "text-primary")}>{value}</p>
      {sub && <p className="mt-1 text-xs text-ink-variant">{sub}</p>}
    </Card>
  );
}

export function Toaster() {
  const { items, drop } = useToasts();
  return (
    <div className="fixed right-4 top-4 z-[60] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2 no-print" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} onClick={() => drop(t.id)} className={cx("cursor-pointer rounded-lg px-4 py-3 text-sm font-medium shadow-lg", t.kind === "ok" ? "bg-primary text-white" : t.kind === "err" ? "bg-error text-white" : "bg-inverse text-white")} style={t.kind === "info" ? { background: "#1f2937" } : undefined}>{t.text}</div>
      ))}
    </div>
  );
}
