/* Small component kit in the shadcn/ui style (Tailwind + class-variance-authority), themed for Formidable. */
import { forwardRef, useEffect, type ButtonHTMLAttributes, type HTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Link } from 'react-router-dom';
import { ChevronLeft, Loader2 } from 'lucide-react';

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-[14px] font-semibold transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 select-none',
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
      size: { sm: 'h-11 px-3 text-sm', md: 'h-12 px-4 text-base', lg: 'h-14 px-6 text-lg', icon: 'h-11 w-11' },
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
  return <div className={cn('rounded-[14px] bg-surface-2 p-[18px]', className)} {...props} />;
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
    <div className={cn('grid gap-1 rounded-[14px] bg-surface-2 p-1', className)} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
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
      className={cn('relative h-7 w-12 rounded-full transition', checked ? 'bg-lime' : 'bg-line')}
    >
      <span className={cn('absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-6' : 'left-1')} />
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('h-6 w-6 animate-spin text-lime', className)} />;
}

export function PageHeader({ title, subtitle, right, back }: { title: ReactNode; subtitle?: ReactNode; right?: ReactNode; back?: { to: string; label: string } }) {
  return (
    <header className={back ? 'pt-safe' : 'pt-7'}>
      {back && (
        <Link to={back.to} aria-label={back.label} className="-ml-2.5 mb-1 flex h-11 w-11 items-center justify-center">
          <ChevronLeft className="h-6 w-6" />
        </Link>
      )}
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[32px] font-bold leading-[1.15] tracking-tight">{title}</h1>
        {right}
      </div>
      {subtitle && <p className="mt-1.5 text-muted">{subtitle}</p>}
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
  confirmLabel,
  onConfirm,
  onCancel,
  loading,
}: {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center" onClick={onCancel}>
      <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-[14px] bg-surface p-5" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold">{title}</h2>
        <div className="mt-2 text-sm text-muted">{body}</div>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Text colour for a 0-100 form score. */
export const scoreText = (score: number) => (score >= 75 ? 'text-lime' : score >= 50 ? 'text-orange' : 'text-danger');
