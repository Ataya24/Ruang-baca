export default function Chip({
  active = false,
  className = '',
  children,
  ...props
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`inline-flex min-h-11 items-center justify-center rounded-none px-4 text-sm font-normal transition-colors duration-150 ${
        active
          ? 'border border-brand bg-brand text-white'
          : 'border border-line bg-white text-ink hover:border-ink hover:bg-surface active:bg-sand-soft'
      } ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );
}
