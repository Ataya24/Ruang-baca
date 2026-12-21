export default function Section({
  id,
  surface = false,
  tone,
  compact = false,
  className = '',
  ariaLabelledby,
  children,
}) {
  const resolvedTone = tone ?? (surface ? 'surface' : 'paper');
  const backgrounds = {
    paper: 'bg-paper',
    surface: 'bg-surface border-y border-line',
    white: 'bg-white border-y border-line',
    dark: 'bg-ink text-white',
  };

  const spacing = compact ? 'py-12 md:py-16' : 'py-14 md:py-20';

  return (
    <section
      id={id}
      aria-labelledby={ariaLabelledby}
      className={`scroll-mt-14 ${spacing} ${backgrounds[resolvedTone] ?? backgrounds.paper} ${className}`.trim()}
    >
      <div className="mx-auto max-w-[1312px] px-4 sm:px-6 lg:px-8">{children}</div>
    </section>
  );
}
