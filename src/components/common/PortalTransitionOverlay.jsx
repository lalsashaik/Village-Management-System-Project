import apLogo from '../../assets/images/aplogo.png';

/**
 * Minimal clean circular loader around aplogo.png when entering a Village Portal.
 */
export function PortalTransitionOverlay({ visible }) {
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-white/85 backdrop-blur-md"
    >
      <div className="relative flex h-28 w-28 items-center justify-center">
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-spin rounded-full border-4 border-emerald-100 border-t-[#166534]"
        />
        <img
          src={apLogo}
          alt="Mana Ooru Loading"
          className="h-16 w-16 object-contain"
        />
      </div>
    </div>
  );
}

export default PortalTransitionOverlay;
