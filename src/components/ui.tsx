import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import { InboxIcon } from "@/components/icons";
import { cn } from "@/lib/cn";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-border/70 pb-5">
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow mb-2">{eyebrow}</p> : null}
        <h1 className="text-2xl font-semibold leading-tight tracking-tight sm:text-[1.75rem]">{title}</h1>
        {description ? <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** 패널 — 제목이 있는 정보 그룹. 카드 남용 대신 얇은 헤더 라인으로 구분한다. */
export function Panel({
  title,
  aside,
  className,
  bodyClassName,
  children,
}: {
  title?: ReactNode;
  aside?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("card overflow-hidden", className)}>
      {title ? (
        <header className="flex items-center justify-between gap-3 border-b border-border/70 px-4 py-2.5">
          <h2 className="eyebrow">{title}</h2>
          {aside ? <div className="flex items-center gap-2">{aside}</div> : null}
        </header>
      ) : null}
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

type Tone = "win" | "loss" | "draw" | "open" | "neutral" | "accent";

const TONE_CLASS: Record<Tone, string> = {
  win: "bg-win-soft/70 text-win border-win/25",
  loss: "bg-loss-soft/70 text-loss border-loss/25",
  draw: "bg-surface-2 text-draw border-border",
  open: "bg-open-soft/70 text-open border-open/25",
  neutral: "bg-surface-2 text-muted border-border",
  accent: "bg-accent-soft/80 text-accent border-accent/25",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-5 tracking-tight",
        TONE_CLASS[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** 진행중 상태 표시 — 점 하나가 천천히 깜빡여 "살아있는 포지션"임을 알린다. */
export function OpenBadge({ count, className }: { count?: number; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border border-open/25 bg-open-soft/60 px-1.5 py-0.5 text-[11px] font-medium leading-5 text-open",
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-open" />
      {count == null ? "Open" : `Open ${count}`}
    </span>
  );
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const BUTTON_CLASS: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-[#04120f] shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] hover:bg-[color-mix(in_oklab,var(--accent)_88%,white)]",
  secondary:
    "border border-border bg-surface-2 text-foreground hover:border-border-strong hover:bg-surface-3",
  ghost: "text-muted hover:bg-surface-2 hover:text-foreground",
  danger: "border border-loss/35 bg-loss-soft/35 text-loss hover:bg-loss-soft/60",
};

const BUTTON_BASE =
  "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition-[background-color,border-color,color,transform,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] active:translate-y-px disabled:pointer-events-none disabled:opacity-45";

export function Button({
  variant = "primary",
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant }) {
  // 폼 내부에서 의도치 않게 submit 되지 않도록 기본 타입을 button 으로 둔다.
  return <button {...props} type={type} className={cn(BUTTON_BASE, BUTTON_CLASS[variant], className)} />;
}

export function LinkButton({
  variant = "secondary",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: ButtonVariant }) {
  return <Link {...props} className={cn(BUTTON_BASE, BUTTON_CLASS[variant], className)} />;
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="card grid place-items-center gap-3 px-6 py-16 text-center">
      <span className="grid size-11 place-items-center rounded-xl border border-border bg-surface-2 text-muted">
        {icon ?? <InboxIcon className="size-5" />}
      </span>
      <div className="space-y-1">
        <p className="text-sm font-medium">{title}</p>
        {description ? <p className="mx-auto max-w-sm text-sm leading-relaxed text-muted">{description}</p> : null}
      </div>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  required,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center gap-1 text-xs font-medium text-muted-strong">
        {label}
        {required ? <span className="text-loss">*</span> : null}
      </span>
      {children}
      {error ? <span className="mt-1.5 block text-xs text-loss">{error}</span> : null}
      {!error && hint ? <span className="mt-1.5 block text-xs text-muted/70">{hint}</span> : null}
    </label>
  );
}

/** 로딩 골격 — 실제 레이아웃과 같은 크기로 두어 컨텐츠 진입 시 점프를 없앤다. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} />;
}
