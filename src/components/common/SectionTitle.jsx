export function SectionTitle({
  eyebrow,
  title,
  description,
  align = 'center',
  className = '',
}) {
  const isCentered = align === 'center';

  return (
    <div
      className={`${
        isCentered ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl text-left'
      } ${className}`.trim()}
    >
      {eyebrow && (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#166534]/20 bg-emerald-50 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[#166534]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" aria-hidden="true" />
          {eyebrow}
        </span>
      )}
      <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-[#1E293B] sm:text-3xl lg:text-4xl">
        {title}
      </h2>
      {description && (
        <p className="mt-3 text-base leading-relaxed text-[#64748B] sm:text-lg">
          {description}
        </p>
      )}
    </div>
  );
}

export default SectionTitle;
