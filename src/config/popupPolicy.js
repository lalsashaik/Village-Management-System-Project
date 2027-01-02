/**
 * Shared priority & expiry policy for Popup / Overlay Banners across both
 * browser real-time listeners and Express API cascades.
 */

export const POPUP_PRIORITY_MODES = {
  optional: {
    key: 'optional',
    label: 'Optional (Standard Notice)',
    shortLabel: 'Optional',
    description:
      'Displays when active, but yields if a lower administrative tier (District / Mandal / Village) publishes a Compulsory banner.',
  },
  compulsory: {
    key: 'compulsory',
    label: 'Compulsory (Priority Override)',
    shortLabel: 'Compulsory',
    description:
      'Overrides Optional popups at any level. Among multiple Compulsory banners, higher tiers win (State > District > Mandal > Village).',
  },
};

export function normalizePopupPriority(raw) {
  return String(raw || '').trim().toLowerCase() === 'compulsory' ? 'compulsory' : 'optional';
}

export function isPopupBannerActive(banner, nowMs = Date.now()) {
  if (!banner || banner.published !== true) return false;
  const hasContent = Boolean(
    String(banner.title || '').trim() ||
      String(banner.message || '').trim() ||
      String(banner.imageUrl || '').trim() ||
      String(banner.driveFileId || '').trim()
  );
  if (!hasContent) return false;

  if (!banner.expiresAt) return false;
  const expMs = Date.parse(banner.expiresAt);
  if (Number.isNaN(expMs) || expMs <= nowMs) return false;

  return true;
}

/**
 * Selects the single winning popup banner for a location in strict priority order:
 * 1. First active `compulsory` banner checking highest -> lowest level (State -> District -> Mandal -> Village).
 * 2. Otherwise, first active `optional` banner checking highest -> lowest level (State -> District -> Mandal -> Village).
 */
export function selectWinningPopupBanner(
  { state = null, district = null, mandal = null, village = null } = {},
  { includeLocalScopes = true, nowMs = Date.now() } = {}
) {
  const orderedChain = includeLocalScopes
    ? [state, district, mandal, village]
    : [state];

  const active = orderedChain.filter((b) => isPopupBannerActive(b, nowMs));
  if (active.length === 0) return null;

  const compulsoryWinner = active.find(
    (b) => normalizePopupPriority(b.priorityMode) === 'compulsory'
  );
  if (compulsoryWinner) return compulsoryWinner;

  return active[0];
}
