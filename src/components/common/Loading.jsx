import apLogo from '../../assets/images/aplogo.png';

export function Loading({ label = 'Loading...', fullScreen = false }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={`flex flex-col items-center justify-center gap-4 ${
        fullScreen ? 'min-h-[65vh]' : 'py-16'
      }`}
    >
      <div className="relative flex h-28 w-28 items-center justify-center">
        {/* Soft Saffron Ambient Halo */}
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-amber-300/20 blur-md vms-animate-halo"
        />
        {/* Outer Spinning Emerald Ring */}
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-spin rounded-full border-4 border-emerald-100 border-t-[#166534] border-r-[#F59E0B]"
        />
        {/* Inner Counter-Rotating Ring */}
        <div
          aria-hidden="true"
          className="absolute inset-2.5 rounded-full border-2 border-dashed border-[#166534]/35 vms-animate-spin-slow"
        />
        {/* Center Official AP Logo */}
        <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-white p-1.5 shadow-sm">
          <img
            src={apLogo}
            alt="Mana Ooru Loading"
            className="h-full w-full object-contain"
          />
        </div>
      </div>

      {fullScreen && label && (
        <div className="text-center">
          <p className="font-telugu text-sm font-bold text-[#14532D]">మన ఊరు</p>
          <p className="mt-0.5 text-xs font-semibold text-[#64748B]">{label}</p>
        </div>
      )}
    </div>
  );
}

export default Loading;
