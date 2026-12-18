import { useState } from 'react';
import { Megaphone, X, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ANNOUNCEMENT_SAMPLES } from '../../data/navigationData';
import { appConfig } from '../../config/appConfig';

export function AnnouncementBar() {
  const [isVisible, setIsVisible] = useState(true);
  const activeAnnouncement = ANNOUNCEMENT_SAMPLES[0];

  if (!isVisible || !activeAnnouncement) {
    return null;
  }

  return (
    <div
      id="announcement-banner"
      role="region"
      aria-label="Public announcements"
      className="relative border-b border-emerald-900/60 bg-[#14532D] text-white"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 text-xs sm:px-6 lg:px-8 sm:text-sm">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F59E0B] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#14532D]">
            <Megaphone className="h-3 w-3" aria-hidden="true" />
            {activeAnnouncement.badge}
          </span>
          <span className="hidden shrink-0 rounded border border-emerald-500/40 bg-emerald-900/60 px-2 py-0.5 text-[11px] font-semibold text-emerald-100 sm:inline-block">
            {appConfig.region.stateName}
          </span>
          <p className="truncate font-medium text-emerald-50" title={activeAnnouncement.text}>
            {activeAnnouncement.text}
          </p>
          <Link
            to={activeAnnouncement.to}
            className="hidden shrink-0 items-center gap-1 font-semibold text-[#FCD34D] underline-offset-4 hover:underline md:inline-flex"
          >
            {activeAnnouncement.linkLabel}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setIsVisible(false)}
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-emerald-200 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          aria-label="Dismiss announcement banner"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export default AnnouncementBar;
