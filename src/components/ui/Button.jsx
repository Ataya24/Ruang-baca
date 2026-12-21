import { Link } from 'react-router';

export default function Button({
  variant = 'primary',
  size = 'md',
  align = 'between',
  to,
  href,
  className = '',
  children,
  ...props
}) {
  const justify = align === 'center' ? 'justify-center' : 'justify-between';
  const base =
    `inline-flex items-center ${justify} gap-3 rounded-none font-normal transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed`;

  const variants = {
    primary:
      'bg-brand text-white hover:bg-brand-hover active:bg-brand-active disabled:hover:bg-brand',
    secondary:
      'bg-ink text-white hover:bg-[#3A3F3B] active:bg-[#1F2220] disabled:hover:bg-ink',
    tertiary:
      'border border-brand bg-transparent text-brand hover:bg-brand hover:text-white active:bg-brand-hover disabled:hover:bg-transparent disabled:hover:text-brand',
    ghost:
      'bg-transparent text-brand hover:bg-brand-soft active:bg-sand-soft disabled:hover:bg-transparent',
  };

  const sizes = {
    sm: 'min-h-11 px-4 text-sm',
    md: 'min-h-12 px-4 text-sm',
  };

  const resolvedVariant = variants[variant] ?? variants.primary;
  const classes = `${base} ${resolvedVariant} ${sizes[size]} ${className}`.trim();

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  if (href) {
    return (
      <a href={href} className={classes} {...props}>
        {children}
      </a>
    );
  }

  return (
    <button type={props.type ?? 'button'} className={classes} {...props}>
      {children}
    </button>
  );
}
