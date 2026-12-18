import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

export function ScrollToTopButton({ scrollContainerRef = null, bottomOffsetClass = 'bottom-6' }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const target = scrollContainerRef?.current || window;

    const handleScroll = () => {
      const offset = scrollContainerRef?.current
        ? scrollContainerRef.current.scrollTop
        : window.scrollY || document.documentElement.scrollTop || 0;
      setVisible(offset > 220);
    };

    handleScroll();
    target.addEventListener('scroll', handleScroll, { passive: true });
    return () => target.removeEventListener('scroll', handleScroll);
  }, [scrollContainerRef]);

  const scrollToTop = () => {
    if (scrollContainerRef?.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Jump to top"
      title="Jump to top"
      className={`fixed right-5 ${bottomOffsetClass} z-40 flex h-11 w-11 items-center justify-center rounded-full border border-emerald-700/30 bg-[#166534] text-white shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#14532D] hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-[#F59E0B] focus:ring-offset-2 cursor-pointer`}
    >
      <ArrowUp className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}

export default ScrollToTopButton;
