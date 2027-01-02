import {
  ref,
  get,
  query,
  orderByChild,
  equalTo,
} from 'firebase/database';
import { database } from '../config/firebase';
import { getLocationLandingDetails } from './locationService';
import { fetchApiJsonOrNull } from '../utils/apiResponse';
import { resolvePublicMediaUrl } from '../utils/mediaUrl';

const PUBLISHED_STATUSES = new Set(['published', 'approved', 'active']);

function isPublishedStatus(status) {
  if (!status) return false;
  return PUBLISHED_STATUSES.has(String(status).toLowerCase());
}

function isPublicVisibility(visibility) {
  return String(visibility || '').toLowerCase() === 'public';
}

function isWithinPublicationWindow(publishedAt, expiryAt, nowMs = Date.now()) {
  if (publishedAt) {
    const pubMs = Date.parse(publishedAt);
    if (Number.isNaN(pubMs) || pubMs > nowMs) {
      return false;
    }
  }
  if (expiryAt) {
    const expMs = Date.parse(expiryAt);
    if (!Number.isNaN(expMs) && expMs <= nowMs) {
      return false;
    }
  }
  return true;
}

/**
 * Formats legacy `homepage-data/{dKey}/{mKey}/{pKey}/data` key matching vms-ap.web.app.
 */
function buildLegacyHomepageDataPath(districtId, mandalId, panchayatId) {
  const sanitizeKey = (val) => String(val || '').replace(/[.#$\s[\]]/g, '-');
  return `homepage-data/${sanitizeKey(districtId)}/${sanitizeKey(mandalId)}/${sanitizeKey(
    panchayatId
  )}/data`;
}

/**
 * Fetches legacy `homepage-data` node if present for this Panchayat on `vms-ap`.
 */
async function fetchLegacyHomepagePackage(districtId, mandalId, panchayatId) {
  if (!districtId || !mandalId || !panchayatId) return null;
  try {
    const path = buildLegacyHomepageDataPath(districtId, mandalId, panchayatId);
    const snap = await get(ref(database, path));
    return snap.exists() ? snap.val() : null;
  } catch {
    return null;
  }
}

/**
 * Converts Firebase errors into citizen-friendly messages without exposing raw internals.
 */
export function toFriendlyPortalError(err) {
  const code = String(err?.code || err?.message || '').toLowerCase();
  if (code.includes('permission_denied') || code.includes('permission denied')) {
    return 'Public information for this Panchayat is currently restricted or awaiting publication.';
  }
  if (code.includes('network') || code.includes('offline') || code.includes('unavailable')) {
    return 'Unable to connect to the server. Please check your internet connection and try again.';
  }
  return 'Unable to load Panchayat information right now. Please try again.';
}

/**
 * Validates District -> Mandal -> Panchayat hierarchy and loads location context.
 */
export async function getPanchayatLocationContext(districtId, mandalId, panchayatId) {
  return getLocationLandingDetails(districtId, mandalId, panchayatId);
}

/**
 * Pure filter helper for Panchayat gallery items (exported for testability).
 */
export function filterAndSortGalleryItems(rawItems, panchayatId) {
  if (!rawItems || typeof rawItems !== 'object') return [];
  return Object.entries(rawItems)
    .map(([key, item]) => ({
      imageId: item?.imageId || key,
      ...item,
    }))
    .filter(
      (item) =>
        item &&
        item.imageUrl &&
        isPublishedStatus(item.status) &&
        (item.scopeLevel === 'state' ||
          item.scopeLevel === 'higher_admin' ||
          item.scopeLevel === 'district' ||
          !item.panchayatId ||
          item.panchayatId === panchayatId)
    )
    .sort((a, b) => (Number(a.displayOrder) || 999) - (Number(b.displayOrder) || 999));
}

/**
 * Pure filter helper for public Panchayat notifications (exported for testability).
 */
export function filterPublishedNotifications(
  rawItems,
  { panchayatId, mandalId, districtId },
  nowMs = Date.now()
) {
  if (!rawItems || typeof rawItems !== 'object') return [];

  return Object.entries(rawItems)
    .map(([key, item]) => ({
      notificationId: item?.notificationId || key,
      ...item,
    }))
    .filter((item) => {
      if (!item) return false;
      if (!isPublishedStatus(item.status)) return false;
      if (!isPublicVisibility(item.visibility)) return false;
      if (!isWithinPublicationWindow(item.publishedAt, item.expiryAt, nowMs)) return false;

      // Must match exact Panchayat OR explicitly scoped parent location
      if (item.panchayatId) {
        return item.panchayatId === panchayatId;
      }
      if (item.mandalId && item.scopeLevel === 'mandal') {
        return item.mandalId === mandalId;
      }
      if (item.districtId && item.scopeLevel === 'district') {
        return item.districtId === districtId;
      }
      return false;
    })
    .sort((a, b) => {
      const timeA = Date.parse(a.publishedAt || 0) || 0;
      const timeB = Date.parse(b.publishedAt || 0) || 0;
      return timeB - timeA;
    });
}

/**
 * Pure filter helper for public contacts (never exposes private employee fields).
 */
export function filterPublicContacts(rawItems) {
  if (!rawItems || typeof rawItems !== 'object') return [];

  return Object.entries(rawItems)
    .map(([key, item]) => ({
      contactId: item?.contactId || key,
      name: item?.name || '',
      designation: item?.designation || '',
      phone: item?.phone || '',
      email: item?.email || '',
      category: item?.category || 'Office',
      visibility: item?.visibility,
      status: item?.status,
    }))
    .filter(
      (item) =>
        isPublishedStatus(item.status) &&
        isPublicVisibility(item.visibility) &&
        (item.name || item.phone || item.email)
    );
}

/**
 * Pure filter helper for public facilities.
 */
export function filterPublicFacilities(rawItems) {
  if (!rawItems || typeof rawItems !== 'object') return [];
  return Object.entries(rawItems)
    .map(([key, item]) => ({
      facilityId: item?.facilityId || key,
      name: item?.name || '',
      category: item?.category || 'General',
      description: item?.description || '',
      address: item?.address || '',
      status: item?.status,
      visibility: item?.visibility,
    }))
    .filter(
      (item) =>
        item.name &&
        isPublishedStatus(item.status) &&
        isPublicVisibility(item.visibility)
    );
}

/**
 * Fetches published Panchayat profile from `vms/panchayatProfiles/{panchayatId}`,
 * merging safe public metadata from `homepage-data` if present on `vms-ap`.
 */
export async function getPanchayatProfile(panchayatId, locationContext = {}) {
  const { districtId, mandalId, panchayat, mappedVillages } = locationContext;

  let vmsProfile = null;
  try {
    const snap = await get(ref(database, `vms/panchayatProfiles/${panchayatId}`));
    if (snap.exists()) {
      const val = snap.val();
      if (isPublishedStatus(val?.status)) {
        vmsProfile = val;
      }
    }
  } catch {
    // Gracefully fall back to location metadata + legacy homepage-data if `vms/` rules are pending
  }

  const legacyPkg = await fetchLegacyHomepagePackage(districtId, mandalId, panchayatId);
  const legacyContact = legacyPkg?.['contact-us'] || null;
  const legacyTicker = legacyPkg?.['Scrolling-message'] || null;

  const isPlaceholderValue = (str) => {
    const s = String(str || '').trim().toLowerCase();
    return !s || s === 'update soon' || s === 'email@gmail.com' || s.startsWith('update soon');
  };

  const rawMapUrl = legacyContact?.mapEmbedCode
    ? legacyContact.mapEmbedCode.match(/src="([^"]+)"/)?.[1] || null
    : null;
  const safeMapEmbedUrl =
    rawMapUrl && rawMapUrl.startsWith('https://www.google.com/maps/embed')
      ? rawMapUrl
      : null;

  const rawAddress =
    vmsProfile?.address ||
    (!isPlaceholderValue(legacyContact?.physicalAddress)
      ? legacyContact.physicalAddress
      : null);

  const extractedPinMatch = String(rawAddress || '').match(/\b([1-9]\d{5})\b/);
  const postalCode =
    vmsProfile?.postalCode ||
    vmsProfile?.pinCode ||
    legacyContact?.postalCode ||
    legacyContact?.pinCode ||
    (extractedPinMatch ? extractedPinMatch[1] : null);

  return {
    panchayatId,
    name: vmsProfile?.name || panchayat?.panchayatName || '',
    nameTe: vmsProfile?.nameTe || panchayat?.panchayatNameTe || null,
    panchayatCode:
      vmsProfile?.panchayatCode ||
      panchayat?.panchayatCode ||
      legacyContact?.secretariatCode ||
      null,
    postalCode,
    panchayatType: vmsProfile?.panchayatType || 'Gram Panchayat',
    welcomeTitle: vmsProfile?.welcomeTitle || null,
    description: vmsProfile?.description || null,
    coverImage: vmsProfile?.coverImage || null,
    address: rawAddress,
    operationHours:
      vmsProfile?.operationHours ||
      (!isPlaceholderValue(legacyContact?.operationHours)
        ? legacyContact.operationHours
        : null),
    helpdeskPhone:
      vmsProfile?.helpdeskPhone ||
      (!isPlaceholderValue(legacyContact?.helpdeskPhone)
        ? legacyContact.helpdeskPhone
        : null),
    supportEmail:
      vmsProfile?.supportEmail ||
      (!isPlaceholderValue(legacyContact?.supportEmail)
        ? legacyContact.supportEmail
        : null),
    tickerMessage:
      vmsProfile?.tickerMessage || legacyTicker?.messageStatement || null,
    mapEmbedUrl: vmsProfile?.mapEmbedUrl || safeMapEmbedUrl || null,
    associatedVillagesCount:
      Array.isArray(mappedVillages) && mappedVillages.length > 0
        ? mappedVillages.length
        : null,
    updatedAt: vmsProfile?.updatedAt || legacyContact?.lastUpdated || null,
    hasExtendedProfile: Boolean(vmsProfile || legacyContact || legacyTicker),
  };
}

/**
 * Fetches approved/published carousel images for the selected Panchayat.
 */
export async function getPanchayatGallery(panchayatId, locationContext = {}) {
  const { districtId, mandalId } = locationContext;
  const collected = [];
  const seenKeys = new Set();

  const pushUnique = (item) => {
    if (!item || !item.imageUrl) return;
    const dedupeKey = item.driveFileId || item.imageId;
    if (dedupeKey && seenKeys.has(dedupeKey)) return;
    if (dedupeKey) seenKeys.add(dedupeKey);
    collected.push(item);
  };

  try {
    const galleryQuery = query(
      ref(database, `vms/panchayatGallery/${panchayatId}`),
      orderByChild('status'),
      equalTo('published')
    );
    const snap = await get(galleryQuery);
    if (snap.exists()) {
      filterAndSortGalleryItems(snap.val(), panchayatId).forEach(pushUnique);
    }
  } catch {
    // Check approved, public driveFiles, or legacy `homepage-data` slider-images
  }

  try {
    const approvedQuery = query(
      ref(database, `vms/panchayatGallery/${panchayatId}`),
      orderByChild('status'),
      equalTo('approved')
    );
    const snap = await get(approvedQuery);
    if (snap.exists()) {
      filterAndSortGalleryItems(snap.val(), panchayatId).forEach(pushUnique);
    }
  } catch {
    // Continue to public Drive images & legacy fallback
  }

  if (collected.length > 0) {
    return collected.sort(
      (a, b) => (Number(a.displayOrder) || 999) - (Number(b.displayOrder) || 999)
    );
  }

  const legacyPkg = await fetchLegacyHomepagePackage(districtId, mandalId, panchayatId);
  const legacySlider = legacyPkg?.['slider-images'];
  if (legacySlider && typeof legacySlider === 'object') {
    return Object.entries(legacySlider)
      .map(([key, slide], idx) => ({
        imageId: slide?.slideId || key,
        panchayatId,
        scopeLevel: 'village',
        title: slide?.slideHeading || 'Panchayat Photo',
        description: null,
        imageUrl: slide?.photoUrl || '',
        driveFileId: null,
        category: 'Community',
        displayOrder: idx + 1,
        status: 'published',
        publishedAt: slide?.lastUpdated || null,
      }))
      .filter((item) => Boolean(item.imageUrl));
  }

  return [];
}

/**
 * Fetches published, public, non-expired notifications belonging to the selected Panchayat.
 */
export async function getPublishedNotifications(panchayatId, locationContext = {}) {
  const { mandalId, districtId } = locationContext;

  try {
    const notifQuery = query(
      ref(database, 'vms/notifications'),
      orderByChild('visibility'),
      equalTo('public')
    );
    const snap = await get(notifQuery);
    if (snap.exists()) {
      return filterPublishedNotifications(snap.val(), {
        panchayatId,
        mandalId,
        districtId,
      });
    }
  } catch {
    // Fall back to safe public API endpoint if RTDB rules restrict `vms/notifications`
  }

  const qs = new URLSearchParams();
  if (districtId) qs.set('districtId', districtId);
  if (mandalId) qs.set('mandalId', mandalId);
  if (panchayatId) qs.set('panchayatId', panchayatId);
  const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
  const json = await fetchApiJsonOrNull(`${apiBase}/api/public/announcements?${qs.toString()}`);
  if (json) {
    return Array.isArray(json.items) ? json.items : [];
  }

  return [];
}

/**
 * Fetches approved, public contacts for the selected Panchayat.
 * Explicitly excludes private operator/employee contact fields.
 */
export async function getPublicContacts(panchayatId, locationContext = {}) {
  const { districtId, mandalId } = locationContext;
  const contacts = [];

  try {
    const contactsQuery = query(
      ref(database, `vms/publicContacts/${panchayatId}`),
      orderByChild('visibility'),
      equalTo('public')
    );
    const snap = await get(contactsQuery);
    if (snap.exists()) {
      contacts.push(...filterPublicContacts(snap.val()));
    }
  } catch {
    // Fall back to sanitized office contact fields from legacy `homepage-data` if present
  }

  if (contacts.length === 0) {
    const legacyPkg = await fetchLegacyHomepagePackage(districtId, mandalId, panchayatId);
    const c = legacyPkg?.['contact-us'];
    if (c) {
      const cleanPhone =
        c.helpdeskPhone && !/^update\s*soon/i.test(c.helpdeskPhone)
          ? c.helpdeskPhone
          : '';
      const cleanEmail =
        c.supportEmail && c.supportEmail !== 'email@gmail.com'
          ? c.supportEmail
          : '';
      const cleanAddress =
        c.physicalAddress && !/^update\s*soon/i.test(c.physicalAddress)
          ? c.physicalAddress
          : '';

      if (cleanAddress || cleanPhone || cleanEmail || c.secretariatCode) {
        contacts.push({
          contactId: 'panchayat-office-public',
          name: 'Gram Secretariat / Panchayat Office',
          designation: c.secretariatCode
            ? `Secretariat Code: ${c.secretariatCode}`
            : 'Public Helpdesk',
          phone: cleanPhone,
          email: cleanEmail,
          address: cleanAddress,
          hours: c.operationHours || '',
          category: 'Panchayat Office',
        });
      }
    }
  }

  return contacts;
}

/**
 * Fetches approved, public facilities for the selected Panchayat.
 */
export async function getPanchayatFacilities(panchayatId) {
  try {
    const facilitiesQuery = query(
      ref(database, `vms/panchayatFacilities/${panchayatId}`),
      orderByChild('visibility'),
      equalTo('public')
    );
    const snap = await get(facilitiesQuery);
    if (snap.exists()) {
      return filterPublicFacilities(snap.val());
    }
  } catch {
    // Pending rules or no facilities published yet
  }

  return [];
}

async function fetchWebManagementCascade({ districtId, mandalId, panchayatId }) {
  const empty = { carousel: [], villageGallery: [], tickerMessages: [], overview: {}, pages: {} };
  const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
  const qs = new URLSearchParams();
  if (districtId) qs.set('districtId', districtId);
  if (mandalId) qs.set('mandalId', mandalId);
  if (panchayatId) qs.set('panchayatId', panchayatId);
  const apiJson = await fetchApiJsonOrNull(`${apiBase}/api/public/web-management?${qs.toString()}`);
  if (apiJson) {
    return apiJson;
  }

  try {
    const [st, dt, md, vl] = await Promise.all([
      get(ref(database, 'vms/webManagement/state')).catch(() => null),
      districtId ? get(ref(database, `vms/webManagement/districts/${districtId}`)).catch(() => null) : null,
      districtId && mandalId
        ? get(ref(database, `vms/webManagement/mandals/${districtId}__${mandalId}`)).catch(() => null)
        : null,
      panchayatId ? get(ref(database, `vms/webManagement/villages/${panchayatId}`)).catch(() => null) : null,
    ]);
    const pick = (snap) => (snap?.exists() ? snap.val() : {});
    const sNode = pick(st);
    const dNode = pick(dt);
    const mNode = pick(md);
    const vNode = pick(vl);

    const slidesOf = (n, lvl) =>
      Object.values(n?.homepage?.carousel || {})
        .filter((s) => s && (s.imageUrl || s.driveFileId) && s.status !== 'archived')
        .map((s) => ({
          ...s,
          imageId: s.slideId || s.imageId,
          imageUrl: resolvePublicMediaUrl(s.imageUrl, s.driveFileId),
          scopeLevel: s.scopeLevel || lvl,
        }));

    const villageGallery = Object.values(vNode?.gallery || {})
      .filter((g) => g && (g.imageUrl || g.driveFileId) && g.status !== 'archived' && g.sourceKind !== 'carousel')
      .map((g) => ({
        ...g,
        imageId: g.imageId || g.slideId,
        imageUrl: resolvePublicMediaUrl(g.imageUrl, g.driveFileId),
        scopeLevel: 'village',
      }));

    const tickersOf = (n, lvl) =>
      Object.values(n?.homepage?.scrollingMessages || {})
        .filter((m) => m && m.message && m.active !== false)
        .map((m) => ({ ...m, scopeLevel: m.scopeLevel || lvl }));

    return {
      carousel: [
        ...slidesOf(vNode, 'village'),
        ...slidesOf(mNode, 'mandal'),
        ...slidesOf(dNode, 'district'),
        ...slidesOf(sNode, 'state'),
      ],
      villageGallery,
      tickerMessages: [
        ...tickersOf(vNode, 'village'),
        ...tickersOf(mNode, 'mandal'),
        ...tickersOf(dNode, 'district'),
        ...tickersOf(sNode, 'state'),
      ],
      overview: {
        ...(dNode?.homepage?.overview || {}),
        ...(mNode?.homepage?.overview || {}),
        ...(vNode?.homepage?.overview || {}),
      },
      pages: {
        ...(sNode?.pages || {}),
        ...(dNode?.pages || {}),
        ...(mNode?.pages || {}),
        ...(vNode?.pages || {}),
      },
      siteAppearance:
        vNode?.siteAppearance ||
        mNode?.siteAppearance ||
        dNode?.siteAppearance ||
        sNode?.siteAppearance || { themeKey: 'classic' },
    };
  } catch {
    return empty;
  }
}

/**
 * Fetches complete Panchayat homepage data package in parallel.
 */
export async function getPanchayatHomepagePackage(districtId, mandalId, panchayatId) {
  const locationContext = await getPanchayatLocationContext(
    districtId,
    mandalId,
    panchayatId
  );

  if (!locationContext.isValid) {
    return {
      isValid: false,
      error: locationContext.error,
    };
  }

  const contextArgs = {
    districtId: locationContext.district.districtId,
    mandalId: locationContext.mandal.mandalId,
    panchayat: locationContext.panchayat,
    mappedVillages: locationContext.mappedVillages,
  };

  const fetchPublicNewsEventsSafe = async () => {
    const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
    const qs = new URLSearchParams();
    if (contextArgs.districtId) qs.set('districtId', contextArgs.districtId);
    if (contextArgs.mandalId) qs.set('mandalId', contextArgs.mandalId);
    if (panchayatId) qs.set('panchayatId', panchayatId);
    const apiJson = await fetchApiJsonOrNull(`${apiBase}/api/public/news-events?${qs.toString()}`);
    if (apiJson && Array.isArray(apiJson.items)) {
      return apiJson.items;
    }

    try {
      const q = query(
        ref(database, 'vms/newsEvents'),
        orderByChild('visibility'),
        equalTo('public')
      );
      const snap = await get(q);
      if (!snap.exists()) return [];
      return Object.entries(snap.val() || {})
        .map(([k, item]) => ({ recordId: item?.recordId || k, ...item }))
        .filter((item) => {
          if (!item || !isPublishedStatus(item.status) || !isPublicVisibility(item.visibility)) {
            return false;
          }
          const mVil = item.panchayatId === panchayatId || item.villageId === panchayatId;
          const mMnd = item.mandalId === contextArgs.mandalId && item.scopeLevel === 'mandal';
          const mDist = item.districtId === contextArgs.districtId && item.scopeLevel === 'district';
          const mState = item.scopeLevel === 'state' || item.scopeLevel === 'higher_admin';
          return mVil || mMnd || mDist || mState;
        })
        .sort(
          (a, b) =>
            Date.parse(b.publishedAt || b.createdAt || 0) -
            Date.parse(a.publishedAt || a.createdAt || 0)
        );
    } catch {
      return [];
    }
  };

  const [profile, gallery, notifications, newsEvents, contacts, facilities, webCascade] =
    await Promise.all([
      getPanchayatProfile(panchayatId, contextArgs),
      getPanchayatGallery(panchayatId, contextArgs),
      getPublishedNotifications(panchayatId, contextArgs),
      fetchPublicNewsEventsSafe(),
      getPublicContacts(panchayatId, contextArgs),
      getPanchayatFacilities(panchayatId),
      fetchWebManagementCascade({
        districtId: contextArgs.districtId,
        mandalId: contextArgs.mandalId,
        panchayatId,
      }),
    ]);

  const ov = webCascade?.overview || {};
  const aboutOffice = webCascade?.aboutPanchayatProfile?.officeDetails || {};
  const aboutBasic = webCascade?.aboutPanchayatProfile?.basicInfo || {};
  const mergedProfile = {
    ...profile,
    welcomeTitle: ov.welcomeTitle || profile.welcomeTitle,
    welcomeTitleTe: ov.welcomeTitleTe || profile.welcomeTitleTe,
    description: ov.description || profile.description,
    descriptionTe: ov.descriptionTe || profile.descriptionTe,
    panchayatType: ov.panchayatType || profile.panchayatType,
    panchayatCode: ov.secretariatCode || profile.panchayatCode,
    postalCode: ov.postalCode || profile.postalCode,
    address: ov.officeAddress || profile.address,
    operationHours: ov.operationHours || profile.operationHours,
    helpdeskPhone:
      ov.helpdeskPhone || aboutOffice.phoneNumber || profile.helpdeskPhone || null,
    supportEmail:
      ov.supportEmail || aboutOffice.emailId || profile.supportEmail || null,
    mapEmbedUrl: ov.mapEmbedUrl || profile.mapEmbedUrl,
    tickerMessages: Array.isArray(webCascade?.tickerMessages) ? webCascade.tickerMessages : [],
  };

  // Merge Web Management Carousel (strictly excludes unlinked Village Gallery photos)
  const wmSlides = Array.isArray(webCascade?.carousel) ? webCascade.carousel : [];
  const seenCarouselIds = new Set();
  const mergedCarousel = [];
  [...wmSlides, ...gallery].forEach((s) => {
    if (!s?.imageUrl) return;
    const key = s.driveFileId || s.slideId || s.imageId;
    if (key && seenCarouselIds.has(key)) return;
    if (key) seenCarouselIds.add(key);
    mergedCarousel.push({
      ...s,
      imageId: s.imageId || s.slideId || key,
      imageUrl: resolvePublicMediaUrl(s.imageUrl, s.driveFileId),
    });
  });

  // Dedicated Village Gallery (strictly excludes Carousel-only uploads while preserving photos added to Carousel from Gallery)
  const carouselOnlyKeys = new Set(
    wmSlides
      .filter(
        (s) =>
          s &&
          s.sourceKind !== 'village_gallery' &&
          s.sourceKind !== 'carousel_from_gallery' &&
          !s.sourceGalleryImageId
      )
      .map((s) => s.driveFileId || s.slideId || s.imageId)
      .filter(Boolean)
  );
  const villageGallery = (Array.isArray(webCascade?.villageGallery) ? webCascade.villageGallery : [])
    .filter((img) => {
      if (!img?.imageUrl && !img?.driveFileId) return false;
      const k = img.driveFileId || img.imageId;
      return !carouselOnlyKeys.has(k);
    })
    .map((img) => ({
      ...img,
      imageUrl: resolvePublicMediaUrl(img.imageUrl, img.driveFileId),
    }));

  return {
    isValid: true,
    locationContext,
    profile: mergedProfile,
    gallery: mergedCarousel,
    villageGallery,
    notifications,
    newsEvents,
    aboutHighlights: aboutBasic.highlights || webCascade?.pages?.about?.highlights || '',
    contacts,
    facilities,
    webPages: webCascade?.pages || {},
    siteAppearance: webCascade?.siteAppearance || { themeKey: 'classic' },
  };
}

let cachedHeaderOfficials = null;

/**
 * Fetches Chief Minister and Deputy Chief Minister / Minister PR&RD portrait data
 * from live `vms-ap` Firebase RTDB (`admin-data/cheif-roles`), with transparent
 * fallback to `/api/public/header-officials` if client RTDB rules restrict `admin-data`.
 */
export async function getHeaderOfficials() {
  if (cachedHeaderOfficials) {
    return cachedHeaderOfficials;
  }

  try {
    const [cmSnap, minSnap] = await Promise.all([
      get(ref(database, 'admin-data/cheif-roles/chief_minister')),
      get(ref(database, 'admin-data/cheif-roles/minister_pr_rd')),
    ]);

    const extract = (snap, fallbackRole) => {
      if (!snap.exists()) return null;
      const raw = snap.val();
      const d = raw?.details || raw;
      if (!d) return null;
      return {
        fullName: d.fullName || '',
        designationTitle: d.designationTitle || fallbackRole,
        roleLabel: fallbackRole,
        photoUrl: resolvePublicMediaUrl(d.photoUrl || null, d.driveFileId),
      };
    };

    const chiefMinister = extract(cmSnap, 'Chief Minister');
    const deputyChiefMinister = extract(minSnap, 'Deputy Chief Minister');

    if (chiefMinister || deputyChiefMinister) {
      cachedHeaderOfficials = { chiefMinister, deputyChiefMinister };
      return cachedHeaderOfficials;
    }
  } catch {
    // Fall back to safe public backend endpoint if `admin-data` rules deny direct client read
  }

  const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
  const json = await fetchApiJsonOrNull(`${apiBase}/api/public/header-officials`);
  if (json) {
    cachedHeaderOfficials = {
      chiefMinister: json.chiefMinister || null,
      deputyChiefMinister: json.deputyChiefMinister || null,
    };
    return cachedHeaderOfficials;
  }

  return { chiefMinister: null, deputyChiefMinister: null };
}
