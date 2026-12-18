import { useInView } from '../../hooks/useInView';

/**
 * Scroll-triggered entrance animation wrapper.
 * Transitions opacity and transform cleanly using GPU-friendly classes.
 */
export function Reveal({
  children,
  delay = 0,
  variant = 'up',
  className = '',
}) {
  const [ref, inView] = useInView();

  const hiddenClass =
    variant === 'scale'
      ? 'opacity-0 scale-[0.97] translate-y-3'
      : 'opacity-0 translate-y-5';

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out will-change-transform ${
        inView ? 'opacity-100 scale-100 translate-y-0' : hiddenClass
      } ${className}`}
    >
      {children}
    </div>
  );
}

export default Reveal;
