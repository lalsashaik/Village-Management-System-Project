import { Link } from 'react-router-dom';

const VARIANT_STYLES = {
  primary:
    'bg-[#166534] text-white hover:bg-[#15803D] shadow-sm shadow-[#166534]/20 border border-transparent',
  secondary:
    'bg-white text-[#166534] hover:bg-emerald-50 border border-[#166534]/30 shadow-xs',
  accent:
    'bg-[#F59E0B] text-[#14532D] hover:bg-[#D97706] hover:text-white shadow-sm shadow-[#F59E0B]/25 border border-transparent font-bold',
  ghost:
    'bg-transparent text-[#1E293B] hover:bg-slate-100 border border-transparent',
  'outline-light':
    'bg-transparent text-white hover:bg-white/10 border border-white/30',
};

const SIZE_STYLES = {
  sm: 'px-3.5 py-2 text-xs sm:text-sm rounded-lg gap-1.5',
  md: 'px-5 py-2.5 text-sm rounded-xl gap-2',
  lg: 'px-6 py-3.5 text-sm sm:text-base rounded-xl gap-2.5',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  to,
  href,
  type = 'button',
  className = '',
  leftIcon: LeftIcon,
  rightIcon: RightIcon,
  ...props
}) {
  const baseClasses =
    'inline-flex items-center justify-center font-semibold transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap';
  const combinedClasses = `${baseClasses} ${VARIANT_STYLES[variant] || VARIANT_STYLES.primary} ${
    SIZE_STYLES[size] || SIZE_STYLES.md
  } ${className}`.trim();

  const innerContent = (
    <>
      {LeftIcon && <LeftIcon className="h-4 w-4 shrink-0" aria-hidden="true" />}
      <span>{children}</span>
      {RightIcon && <RightIcon className="h-4 w-4 shrink-0" aria-hidden="true" />}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={combinedClasses} {...props}>
        {innerContent}
      </Link>
    );
  }

  if (href) {
    return (
      <a href={href} className={combinedClasses} {...props}>
        {innerContent}
      </a>
    );
  }

  return (
    <button type={type} className={combinedClasses} {...props}>
      {innerContent}
    </button>
  );
}

export default Button;
