export default function Badge({
  tone = 'neutral',
  dot = false,
  className = '',
  children,
  ...props
}) {
  const tones = {
    neutral: 'bg-surface text-ink border border-line',
    brand: 'bg-brand-soft text-brand border border-brand/25',
    sand: 'bg-sand text-ink border border-sand',
    accent: 'bg-sand text-ink border border-sand',
    success: 'bg-success-soft text-success border border-success/25',
    danger: 'bg-danger-soft text-danger border border-danger/25',
  };

  const dotTones = {
    neutral: 'bg-muted',
    brand: 'bg-brand',
    sand: 'bg-ink',
    accent: 'bg-ink',
    success: 'bg-success',
    danger: 'bg-danger',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-none px-2.5 py-0.5 font-mono text-xs font-medium whitespace-nowrap ${tones[tone] ?? tones.neutral} ${className}`.trim()}
      {...props}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={`size-1.5 shrink-0 ${dotTones[tone] ?? dotTones.neutral}`}
        />
      )}
      {children}
    </span>
  );
}
