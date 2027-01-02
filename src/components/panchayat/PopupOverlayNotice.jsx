import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Megaphone, X } from 'lucide-react';
import { isPopupBannerActive } from '../../config/popupPolicy';
import { getDriveFallbackThumbnailUrl, resolvePublicMediaUrl } from '../../utils/mediaUrl';

const DISMISS_STORAGE_KEY = 'vms_dismissed_popup_banners';

function getBannerDismissToken(banner) {
  if (!banner) return '';
  return `${banner.bannerId || banner.scopeLevel || 'popup'}::${banner.updatedAt || banner.title || ''}`;
}

function isDismissedInSession(token) {
  if (!token || typeof window === 'undefined') return false;
  try {
    const raw = window.sessionStorage.getItem(DISMISS_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) && list.includes(token);
  } catch {
    return false;
  }
}

function markDismissedInSession(token) {
  if (!token || typeof window === 'undefined') return;
  try {
    const raw = window.sessionStorage.getItem(DISMISS_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const next = Array.isArray(list) ? Array.from(new Set([...list, token])).slice(-20) : [token];
    window.sessionStorage.setItem(DISMISS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Full-screen adaptive overlay modal for published Festival Wishes / Government Ads.
 * Only renders when `banner.published === true` and contains text or photo content.
 */
export function PopupOverlayNotice({ banner }) {
  const token = getBannerDismissToken(banner);
  const [closedToken, setClosedToken] = useState('');

  useEffect(() => {
    setClosedToken('');
  }, [token]);

  if (!isPopupBannerActive(banner)) return null;

  const title = String(banner.title || '').trim();
  const message = String(banner.message || '').trim();
  const imageSrc = banner.imageUrl
    ? resolvePublicMediaUrl(banner.imageUrl, banner.driveFileId)
    : banner.driveFileId
      ? resolvePublicMediaUrl('', banner.driveFileId)
      : '';

  if (!title && !message && !imageSrc) return null;
  if (closedToken === token || isDismissedInSession(token)) return null;

  const handleClose = () => {
    markDismissedInSession(token);
    setClosedToken(token);
  };

  const hasText = Boolean(title || message);
  const hasImage = Boolean(imageSrc);

  const content = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Official Announcement'}
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/65 p-3 sm:p-5 vms-animate-scale-in"
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative overflow-hidden rounded-3xl border border-white/25 bg-white shadow-2xl ${
          hasImage ? 'w-auto max-w-[min(92vw,44rem)]' : 'w-full max-w-lg'
        }`}
      >
        {/* Top-Right Close Cross Button */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close message"
          className="absolute right-3 top-3 z-20 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white/95 text-[#1E293B] shadow-md transition-transform hover:scale-105 hover:bg-red-50 hover:text-red-700"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        {/* Adaptive Image Section (fits portrait, square, or landscape cleanly within viewport) */}
        {hasImage && (
          <div className="relative bg-slate-900/5 p-2 sm:p-3">
            <img
              src={imageSrc}
              alt={title || 'Mana Ooru Official Banner'}
              onError={(e) => {
                const fb = getDriveFallbackThumbnailUrl(banner.imageUrl, banner.driveFileId);
                if (fb && !e.currentTarget.dataset.fbTried) {
                  e.currentTarget.dataset.fbTried = '1';
                  e.currentTarget.src = fb;
                  return;
                }
                e.currentTarget.style.display = 'none';
              }}
              className={`mx-auto block w-auto max-w-full rounded-2xl object-contain ${
                hasText ? 'max-h-[58vh]' : 'max-h-[82vh]'
              }`}
            />
          </div>
        )}

        {/* Adaptive Text Section */}
        {hasText && (
          <div className={`${hasImage ? 'px-5 pb-5 pt-3' : 'p-6 sm:p-7'} space-y-2.5`}>
            <div className="flex items-center gap-2 pr-9">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#166534] border border-emerald-200">
                <Megaphone className="h-3 w-3" aria-hidden="true" />
                {banner.scopeLevel === 'village'
                  ? 'Gram Panchayat Notice'
                  : banner.scopeLevel === 'mandal'
                    ? 'Mandal Official Notice'
                    : banner.scopeLevel === 'district'
                      ? 'District Official Notice'
                      : 'Government of Andhra Pradesh'}
              </span>
            </div>

            {title && (
              <h2 className="pr-8 text-lg font-extrabold leading-snug text-[#0F172A] sm:text-xl">
                {title}
              </h2>
            )}

            {message && (
              <p className="whitespace-pre-line text-sm leading-relaxed text-[#475569]">
                {message}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}

export default PopupOverlayNotice;
