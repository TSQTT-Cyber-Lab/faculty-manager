import type { LucideIcon } from "lucide-react";

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-slate-600">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

const TONES = {
  navy: "bg-navy-50 text-navy-700",
  gold: "bg-gold-50 text-gold-800",
  red: "bg-red-50 text-brand-red",
  green: "bg-emerald-50 text-emerald-700",
} as const;

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "navy",
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon: LucideIcon;
  tone?: keyof typeof TONES;
}) {
  return (
    <div className="card flex items-start gap-4 p-5">
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${TONES[tone]}`}>
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <p className="mt-0.5 text-3xl font-bold tabular-nums text-navy-900">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
      </div>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">{children}</p>;
}

export function Notice({ kind, children }: { kind: "error" | "success"; children: React.ReactNode }) {
  const style = kind === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800";
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`rounded-xl border p-3.5 text-sm ${style}`}>
      {children}
    </div>
  );
}

export const signed = (value: number) => (value > 0 ? `+${value}` : String(value));
