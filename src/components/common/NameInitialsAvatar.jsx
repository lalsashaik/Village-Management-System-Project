import { useEffect, useState } from 'react';
import { getDriveFallbackThumbnailUrl, resolvePublicMediaUrl } from '../../utils/mediaUrl';

const HONORIFIC_RE =
  /^(hon'?ble|hon\.?|sri|shri|smt\.?|kum\.?|kumari|dr\.?|prof\.?|mr\.?|mrs\.?|ms\.?|miss|late|o\/o)$/i;

const TRAILING_CREDENTIAL_RE =
  /^(i\.?a\.?s\.?|i\.?p\.?s\.?|i\.?f\.?s\.?|i\.?r\.?s\.?|ph\.?d\.?|jr\.?|sr\.?|fac|m\.?l\.?a\.?|m\.?p\.?|m\.?p\.?d\.?o\.?|d\.?p\.?o\.?|m\.?r\.?o\.?)$/i;

const FEMALE_PALETTES = [
  'bg-gradient-to-br from-rose-600 to-pink-700 text-white',
  'bg-gradient-to-br from-purple-600 to-fuchsia-700 text-white',
  'bg-gradient-to-br from-pink-600 to-rose-700 text-white',
  'bg-gradient-to-br from-violet-600 to-indigo-700 text-white',
];

const MALE_PALETTES = [
  'bg-gradient-to-br from-[#166534] to-[#0F4C3A] text-white',
  'bg-gradient-to-br from-sky-700 to-indigo-800 text-white',
  'bg-gradient-to-br from-teal-700 to-emerald-800 text-white',
  'bg-gradient-to-br from-amber-700 to-orange-800 text-white',
];

const NEUTRAL_PALETTES = [
  'bg-gradient-to-br from-[#166534] to-[#15803D] text-white',
  'bg-gradient-to-br from-indigo-700 to-blue-800 text-white',
  'bg-gradient-to-br from-teal-700 to-cyan-800 text-white',
  'bg-gradient-to-br from-rose-600 to-pink-700 text-white',
  'bg-gradient-to-br from-amber-700 to-yellow-800 text-white',
];

function firstAlphaChar(token) {
  const clean = String(token || '').replace(/[^a-zA-Z0-9\u0C00-\u0C7F]/g, '');
  return clean ? clean[0].toUpperCase() : '';
}

/**
 * Computes 2-letter initials using the first letter of the first name
 * and the first letter of the last name, stripping honorific prefixes,
 * parenthetical tags, and trailing service credentials (e.g. IAS, IPS).
 */
export function getNameInitials(rawName = '') {
  const cleanedRaw = String(rawName || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/,/g, ' ')
    .trim();

  const tokens = cleanedRaw
    .split(/[\s_]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  while (tokens.length > 1 && HONORIFIC_RE.test(tokens[0])) {
    tokens.shift();
  }
  while (tokens.length > 1 && TRAILING_CREDENTIAL_RE.test(tokens[tokens.length - 1])) {
    tokens.pop();
  }

  const alphaTokens = tokens.filter((t) => firstAlphaChar(t));
  if (alphaTokens.length === 0) return 'AP';
  if (alphaTokens.length === 1) {
    const clean = alphaTokens[0].replace(/[^a-zA-Z0-9\u0C00-\u0C7F]/g, '');
    return clean.slice(0, 2).toUpperCase();
  }

  const firstRaw = alphaTokens[0];
  const firstAlphaLen = firstRaw.replace(/[^a-zA-Z]/g, '').length;
  const useSecondAsFirst =
    firstRaw.includes('.') && firstAlphaLen <= 3 && alphaTokens.length >= 3;

  const firstToken = useSecondAsFirst ? alphaTokens[1] : firstRaw;
  const lastToken = alphaTokens[alphaTokens.length - 1];
  return `${firstAlphaChar(firstToken)}${firstAlphaChar(lastToken)}`;
}

function pickAvatarPalette(name = '', gender = '') {
  const g = String(gender || '').trim().toLowerCase();
  const list =
    g === 'female' ? FEMALE_PALETTES : g === 'male' ? MALE_PALETTES : NEUTRAL_PALETTES;
  const str = String(name || 'Mana Ooru');
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return list[hash % list.length];
}

/**
 * Universal person avatar: shows the uploaded photo when valid,
 * or falls back cleanly to crisp First+Last Initials with a gender-appropriate palette.
 */
export function NameInitialsAvatar({
  name = '',
  gender = '',
  photoUrl = null,
  driveFileId = null,
  className = 'h-12 w-12 rounded-2xl',
  textClassName = 'text-sm',
  imgClassName = 'h-full w-full object-cover object-top',
  ringClassName = '',
  alt = '',
}) {
  const primarySrc = resolvePublicMediaUrl(photoUrl, driveFileId);
  const [srcFailed, setSrcFailed] = useState(false);

  useEffect(() => {
    setSrcFailed(false);
  }, [primarySrc]);

  const initials = getNameInitials(name);
  const paletteClass = pickAvatarPalette(name, gender);

  if (primarySrc && !srcFailed) {
    return (
      <div className={`shrink-0 overflow-hidden bg-slate-50 ${className} ${ringClassName}`}>
        <img
          src={primarySrc}
          alt={alt || name || 'Profile photo'}
          onError={(e) => {
            const thumb = getDriveFallbackThumbnailUrl(photoUrl, driveFileId);
            if (thumb && !e.currentTarget.dataset.thumbTried) {
              e.currentTarget.dataset.thumbTried = '1';
              e.currentTarget.src = thumb;
              return;
            }
            setSrcFailed(true);
          }}
          className={imgClassName}
        />
      </div>
    );
  }

  return (
    <div
      title={name || undefined}
      aria-label={alt || name || initials}
      className={`flex shrink-0 items-center justify-center overflow-hidden font-extrabold tracking-tight select-none ${paletteClass} ${className} ${ringClassName}`}
    >
      <span className={textClassName}>{initials}</span>
    </div>
  );
}

export default NameInitialsAvatar;
