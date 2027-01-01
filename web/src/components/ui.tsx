/* Small component kit in the shadcn/ui style (Tailwind + class-variance-authority), themed for Formidable. */
import { forwardRef, useEffect, useRef, type ButtonHTMLAttributes, type HTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Link } from 'react-router-dom';
import { ChevronLeft, Loader2, type LucideIcon } from 'lucide-react';

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-2xl font-bold transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 select-none',
  {
    variants: {
      variant: {
        primary: 'bg-lime text-bg hover:brightness-110',
        secondary: 'bg-surface-2 text-ink hover:bg-line',
        outline: 'border border-line text-ink hover:bg-surface-2',
        ghost: 'text-muted hover:text-ink hover:bg-surface-2',
        link: 'text-lime hover:bg-surface-2',
        danger: 'bg-danger text-bg hover:brightness-110',
        warning: 'bg-orange text-bg hover:brightness-110',
      },
      size: { sm: 'h-11 px-3 text-sm', md: 'h-12 px-4 text-base', lg: 'min-h-14 px-6 text-lg', icon: 'h-11 w-11' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, loading, children, disabled, ...props }, ref) => (
  <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || loading} {...props}>
    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
    {children}
  </button>
));
Button.displayName = 'Button';

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-[18px] bg-surface p-4', className)} {...props} />;
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'h-[52px] w-full rounded-xl border border-[#6b7280] bg-surface px-3.5 text-[17px] text-ink outline-none transition focus:border-lime focus:ring-2 focus:ring-lime/25',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export function Label({ children }: { children: ReactNode }) {
  return <span className="mb-1.5 block text-[15px] font-semibold">{children}</span>;
}

/** Pill-style single choice (segmented control). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  className?: string;
}) {
  return (
    <div className={cn('grid gap-1 rounded-[14px] bg-surface p-1', className)} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'min-h-11 rounded-[10px] px-3 text-base font-semibold transition',
            o.value === value ? 'bg-selected text-ink' : 'text-muted hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ProgressBar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-surface-2', className)}>
      <div className="h-full rounded-full bg-lime transition-[width] duration-300" style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` }} />
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn('relative h-7 w-12 rounded-full transition', checked ? 'bg-lime' : 'bg-muted')}
    >
      <span className={cn('absolute top-1 h-5 w-5 rounded-full bg-bg transition-all', checked ? 'left-6' : 'left-1')} />
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('h-6 w-6 animate-spin text-lime', className)} />;
}

export function PageHeader({ title, subtitle, right, back }: { title: ReactNode; subtitle?: ReactNode; right?: ReactNode; back?: { to?: string; label: string; onClick?: () => void } }) {
  const backStyle = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-surface-2';
  return (
    <header className="pt-safe flex items-center gap-3">
      {back &&
        (back.to ? (
          <Link to={back.to} aria-label={back.label} className={backStyle}>
            <ChevronLeft className="h-6 w-6" />
          </Link>
        ) : (
          <button type="button" onClick={back.onClick} aria-label={back.label} className={backStyle}>
            <ChevronLeft className="h-6 w-6" />
          </button>
        ))}
      <div className="min-w-0 flex-1">
        <h1 className="text-[28px] font-bold leading-[1.15] tracking-tight">{title}</h1>
        {subtitle && <div className="mt-0.5 text-[15px] text-muted">{subtitle}</div>}
      </div>
      {right}
    </header>
  );
}

export function EmptyState({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <div className="mb-1 text-muted">{icon}</div>
      <p className="font-semibold">{title}</p>
      {children && <div className="text-sm text-muted">{children}</div>}
    </div>
  );
}

/** Bottom sheet style confirmation dialog. */
export function ConfirmDialog({
  open,
  title,
  body,
  icon,
  confirmLabel,
  cancelLabel = 'Cancel',
  confirmVariant = 'danger',
  onConfirm,
  onCancel,
  loading,
}: {
  open: boolean;
  title: string;
  body: ReactNode;
  icon?: ReactNode;
  /** Left out: only the cancel button is shown. */
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: ButtonProps['variant'];
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) box.current?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center" onClick={onCancel}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-md outline-none rounded-[18px] bg-surface p-5" onClick={(e) => e.stopPropagation()}>
        {icon}
        <h2 className="text-lg font-bold">{title}</h2>
        <div className="mt-2 text-sm text-muted">{body}</div>
        <div className={cn('mt-5 grid gap-2', confirmLabel && 'grid-cols-2')}>
          <Button variant="secondary" onClick={onCancel}>
            {cancelLabel}
          </Button>
          {confirmLabel && (
            <Button variant={confirmVariant} onClick={onConfirm} loading={loading}>
              {confirmLabel}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Card holding a list of rows with thin lines between them. */
export function RowCard({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('divide-y divide-line rounded-[18px] bg-surface px-3.5 py-0.5', className)} {...props} />;
}

/** Titled part of a screen. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2.5 text-[17px] font-bold leading-snug">{title}</h2>
      {children}
    </section>
  );
}

/** The mistake to work on next, or good news in green. */
export function FixCard({ label, title, icon, good, children }: { label: string; title: string; icon: ReactNode; good?: boolean; children: ReactNode }) {
  return (
    <Card className="flex gap-3.5">
      <span className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px]', good ? 'bg-lime-soft text-lime' : 'bg-orange-soft text-orange')}>{icon}</span>
      <div className="min-w-0 flex-1">
        <h2 className={cn('text-sm font-semibold', good ? 'text-lime' : 'text-orange')}>{label}</h2>
        <p className="mt-0.5 text-xl font-bold leading-tight">{title}</p>
        <p className="mt-1.5 text-[15px] text-muted">{children}</p>
      </div>
    </Card>
  );
}

/** One number in a summary card. */
export function Stat({ label, value, note, icon: Icon }: { label: string; value: ReactNode; note?: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="flex items-center gap-1.5 text-sm font-medium text-muted">
        {/* Narrower phones have no room for it beside the label. */}
        {Icon && <Icon aria-hidden="true" className="h-5 w-5 shrink-0 text-lime max-[359px]:hidden" />}
        {label}
      </p>
      <p className="mt-0.5 text-[28px] font-bold leading-tight tracking-tight">{value}</p>
      {note && <p className="mt-0.5 text-sm text-muted">{note}</p>}
    </div>
  );
}

/** Form score in a soft green, orange or red label. */
export function ScorePill({ score, children }: { score: number; children?: ReactNode }) {
  return (
    <span className={cn('shrink-0 whitespace-nowrap rounded-[10px] px-2.5 py-1 text-sm font-bold tabular-nums', scoreText(score), score >= 75 ? 'bg-lime-soft' : score >= 50 ? 'bg-orange-soft' : 'bg-danger-soft')}>
      {children ?? Math.round(score)}
    </span>
  );
}

/** Text colour for a 0-100 form score. */
export const scoreText = (score: number) => (score >= 75 ? 'text-lime' : score >= 50 ? 'text-orange' : 'text-danger');
