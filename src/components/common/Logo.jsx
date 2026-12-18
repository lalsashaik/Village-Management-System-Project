import { Link } from 'react-router-dom';
import apLogo from '../../assets/images/aplogo.png';
import { appConfig } from '../../config/appConfig';

export function Logo({
  variant = 'light',
  asLink = true,
  showTagline = false,
  compactOnMobile = false,
  onClick,
}) {
  const isDarkBg = variant === 'dark';

  const content = (
    <div className="inline-flex items-center gap-2.5 sm:gap-3 select-none">
      <div
        className={`flex shrink-0 items-center justify-center rounded-full ${
          isDarkBg ? 'bg-white/95 p-1 shadow-sm' : ''
        }`}
      >
        <img
          src={apLogo}
          alt="Mana Ooru – Andhra Pradesh Logo"
          className={`object-contain ${
            compactOnMobile ? 'h-10 w-10 sm:h-11 sm:w-11' : 'h-12 w-12'
          }`}
        />
      </div>

      <div className="flex flex-col leading-tight">
        <span
          className={`font-extrabold tracking-tight ${
            compactOnMobile ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'
          } ${isDarkBg ? 'text-white' : 'text-[#166534]'}`}
        >
          {appConfig.brand.title}
        </span>
        <span
          className={`font-semibold tracking-wide ${
            compactOnMobile ? 'text-[11px] sm:text-xs' : 'text-xs'
          } ${isDarkBg ? 'text-emerald-100/90' : 'text-[#64748B]'}`}
        >
          {appConfig.brand.subtitle}
        </span>
        {showTagline && (
          <span
            className={`mt-0.5 text-[11px] font-semibold ${
              isDarkBg ? 'text-[#FCD34D]' : 'text-[#14532D]'
            }`}
          >
            {appConfig.brand.tagline}
          </span>
        )}
      </div>
    </div>
  );

  if (!asLink) {
    return content;
  }

  return (
    <Link
      to="/public"
      onClick={onClick}
      className="inline-flex items-center rounded-lg focus-visible:outline-2 focus-visible:outline-[#F59E0B]"
      aria-label="Mana Ooru – Andhra Pradesh Home"
    >
      {content}
    </Link>
  );
}

export default Logo;
