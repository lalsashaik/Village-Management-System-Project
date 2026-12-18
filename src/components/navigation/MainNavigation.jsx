import { NavLink, useLocation } from 'react-router-dom';
import { PUBLIC_NAV_LINKS } from '../../data/navigationData';

export function MainNavigation({ onItemClick, orientation = 'horizontal' }) {
  const location = useLocation();
  const isMobile = orientation === 'vertical';

  return (
    <nav
      aria-label={isMobile ? 'Mobile public navigation' : 'Primary public navigation'}
      className={isMobile ? 'flex flex-col space-y-1' : 'flex items-center gap-1'}
    >
      {PUBLIC_NAV_LINKS.map((item) => {
        const isHomeAlias =
          item.to === '/public' &&
          (location.pathname === '/public' || location.pathname === '/public/home');

        return (
          <NavLink
            key={item.id}
            to={item.to}
            end={item.to === '/public'}
            onClick={() => onItemClick?.()}
            className={({ isActive }) => {
              const active = isActive || isHomeAlias;
              if (isMobile) {
                return `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-emerald-50 text-[#166534] ring-1 ring-[#166534]/20'
                    : 'text-[#1E293B] hover:bg-emerald-50/70 hover:text-[#166534]'
                }`;
              }

              return `relative rounded-lg px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-emerald-50 text-[#166534] ring-1 ring-[#166534]/20'
                  : 'text-[#1E293B] hover:bg-slate-100 hover:text-[#166534]'
              }`;
            }}
          >
            {({ isActive }) => {
              const active = isActive || isHomeAlias;
              return (
                <>
                  <span>{item.label}</span>
                  {isMobile && active && (
                    <span
                      className="h-2 w-2 rounded-full bg-[#F59E0B]"
                      aria-hidden="true"
                    />
                  )}
                </>
              );
            }}
          </NavLink>
        );
      })}
    </nav>
  );
}

export default MainNavigation;
