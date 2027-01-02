import crypto from 'node:crypto';
import { getFirebaseAdmin } from '../config/firebaseAdmin.js';
import {
  normalizePopupPriority,
  selectWinningPopupBanner,
} from '../../src/config/popupPolicy.js';
import { serverConfig } from '../config/env.js';
import { authorizeEmployeeTarget, getRoleDefinition } from '../config/roles.js';
import { resolveFirebaseLocationHierarchy } from './rtdbLocationResolver.js';
import {
  deleteFileFromDrive,
  ensureModuleMediaFolder,
  uploadFileToDrive,
} from './googleDriveService.js';
import { appendAuditLog } from './fileManagementService.js';

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const VALID_PAGES = new Set([
  'homepage',
  'about',
  'services',
  'schemes',
  'grievances',
  'announcements',
  'news_events',
  'contact',
]);

function httpErr(status, msg) {
  const err = new Error(msg);
  err.statusCode = status;
  return err;
}

function cleanText(val, max = 500) {
  return String(val || '').trim().slice(0, max);
}

function toLegacySlug(str) {
  return String(str || '').trim().replace(/[.#$\s[\]]/g, '-');
}

function buildLegacyBasePath(districtId, mandalId, panchayatId) {
  if (!districtId || !mandalId || !panchayatId) return null;
  return `homepage-data/${toLegacySlug(districtId)}/${toLegacySlug(mandalId)}/${toLegacySlug(
    panchayatId
  )}/data`;
}

function getScopeBaseRtdbPath(scopeLevel, { districtId, mandalId, villageId }) {
  const sc = String(scopeLevel || 'village').toLowerCase();
  if (sc === 'state' || sc === 'higher_admin') {
    return 'vms/webManagement/state';
  }
  if (sc === 'district') {
    if (!districtId) throw httpErr(400, 'districtId is required for District scope.');
    return `vms/webManagement/districts/${districtId}`;
  }
  if (sc === 'mandal') {
    if (!districtId || !mandalId) {
      throw httpErr(400, 'districtId and mandalId are required for Mandal scope.');
    }
    return `vms/webManagement/mandals/${districtId}__${mandalId}`;
  }
  const vid = villageId;
  if (!districtId || !mandalId || !vid) {
    throw httpErr(400, 'districtId, mandalId, and villageId are required for Village scope.');
  }
  return `vms/webManagement/villages/${vid}`;
}

async function resolveAndAuthorizeScope(employee, rawScope = {}) {
  const roleDef = getRoleDefinition(employee?.role);
  if (!roleDef) throw httpErr(403, 'Invalid employee role.');
  if (!Array.isArray(roleDef.allowedModules) || !roleDef.allowedModules.includes('web_management')) {
    throw httpErr(
      403,
      `Role "${roleDef.label}" is not permitted to access Web Management. Only Verifier, Computer Operator, Mandal Manager, District Manager, and Super Admin can manage portal data.`
    );
  }

  const requestedScope = String(
    rawScope.scopeLevel || roleDef.scopeLevel || 'village'
  ).toLowerCase();
  const scopeLevel = requestedScope === 'panchayat' ? 'village' : requestedScope;

  const districtId = rawScope.districtId || employee.districtId || null;
  const mandalId = rawScope.mandalId || employee.mandalId || null;
  const villageId =
    rawScope.villageId || rawScope.panchayatId || employee.villageId || employee.panchayatId || null;

  const auth = authorizeEmployeeTarget(employee, {
    scopeLevel,
    districtId,
    mandalId,
    villageId,
  });
  if (!auth.allowed) {
    throw httpErr(403, auth.reason);
  }

  const hierarchy = await resolveFirebaseLocationHierarchy({
    scopeLevel,
    districtId,
    mandalId,
    villageId,
  });

  const basePath = getScopeBaseRtdbPath(scopeLevel, {
    districtId: hierarchy.districtId,
    mandalId: hierarchy.mandalId,
    villageId: hierarchy.villageId,
  });

  return { scopeLevel, hierarchy, basePath, roleDef };
}

function mapLegacyCarousel(legacySliderMap, districtId, mandalId, villageId) {
  if (!legacySliderMap || typeof legacySliderMap !== 'object') return [];
  return Object.entries(legacySliderMap)
    .filter(([, s]) => s && s.photoUrl)
    .map(([key, s], idx) => ({
      slideId: s.slideId || key,
      legacyKey: key,
      isLegacySlider: true,
      scopeLevel: 'village',
      districtId,
      mandalId,
      panchayatId: villageId,
      title: s.slideHeading || 'Village Highlight',
      titleTe: null,
      imageUrl: s.photoUrl,
      displayOrder: idx + 1,
      status: 'published',
      uploadedByName: s.operatorName || null,
      createdAt: s.lastUpdated || null,
    }));
}

/**
 * Employee Workspace Data Loader: retrieves editable Web Management state for a single authorized tier
 * (State, District, Mandal, or Village), including bridged legacy homepage-data where applicable.
 */
export async function getScopedWebManagementData(employee, query = {}) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw httpErr(503, error);

  const { scopeLevel, hierarchy, basePath } = await resolveAndAuthorizeScope(employee, query);

  const [scopeSnap, facilitiesSnap, contactsSnap, profileSnap, legacyGalSnap] = await Promise.all([
    db.ref(basePath).get(),
    scopeLevel === 'village'
      ? db.ref(`vms/panchayatFacilities/${hierarchy.villageId}`).get().catch(() => null)
      : Promise.resolve(null),
    scopeLevel === 'village'
      ? db.ref(`vms/publicContacts/${hierarchy.villageId}`).get().catch(() => null)
      : Promise.resolve(null),
    scopeLevel === 'village'
      ? db.ref(`vms/panchayatProfiles/${hierarchy.villageId}`).get().catch(() => null)
      : Promise.resolve(null),
    scopeLevel === 'village'
      ? db.ref(`vms/panchayatGallery/${hierarchy.villageId}`).get().catch(() => null)
      : Promise.resolve(null),
  ]);

  let legacyData = null;
  if (scopeLevel === 'village') {
    const legacyPath = buildLegacyBasePath(
      hierarchy.districtId,
      hierarchy.mandalId,
      hierarchy.villageId
    );
    if (legacyPath) {
      const legSnap = await db.ref(legacyPath).get().catch(() => null);
      if (legSnap?.exists()) legacyData = legSnap.val();
    }
  }

  const node = scopeSnap.exists() ? scopeSnap.val() : {};
  const homepage = node.homepage || {};

  const vmsCarousel = Object.values(homepage.carousel || {}).filter(Boolean);
  const legacyCarousel = mapLegacyCarousel(
    legacyData?.['slider-images'],
    hierarchy.districtId,
    hierarchy.mandalId,
    hierarchy.villageId
  );

  // Merge avoiding duplicates
  const seenSlideIds = new Set(vmsCarousel.map((c) => c.slideId));
  const carousel = [
    ...vmsCarousel,
    ...legacyCarousel.filter((c) => !seenSlideIds.has(c.slideId)),
  ].sort((a, b) => (Number(a.displayOrder) || 999) - (Number(b.displayOrder) || 999));

  const scrollingMessages = Object.values(homepage.scrollingMessages || {})
    .filter(Boolean)
    .sort((a, b) => Date.parse(b.updatedAt || b.createdAt || 0) - Date.parse(a.updatedAt || a.createdAt || 0));

  // If legacy Scrolling-message exists and wasn't hidden/converted
  const legTickerText = legacyData?.['Scrolling-message']?.messageStatement;
  if (legTickerText && !scrollingMessages.some((m) => m.legacyTicker === true)) {
    scrollingMessages.push({
      messageId: 'legacy_scrolling_message',
      legacyTicker: true,
      scopeLevel: 'village',
      message: legTickerText,
      messageTe: null,
      active: true,
      priority: 'normal',
      updatedAt: legacyData['Scrolling-message'].lastUpdated || null,
      uploadedByName: legacyData['Scrolling-message'].operatorName || null,
    });
  }

  const legContact = legacyData?.['contact-us'] || {};
  const profVal = profileSnap?.exists() ? profileSnap.val() : {};
  const ov = homepage.overview || {};
  const cleanAddr =
    ov.officeAddress ||
    profVal.address ||
    (legContact.physicalAddress && !/^update\s*soon/i.test(legContact.physicalAddress)
      ? legContact.physicalAddress
      : '');
  const extractedPin = String(cleanAddr || '').match(/\b([1-9]\d{5})\b/)?.[1] || '';

  const overview = {
    welcomeTitle: ov.welcomeTitle || profVal.welcomeTitle || '',
    welcomeTitleTe: ov.welcomeTitleTe || profVal.welcomeTitleTe || '',
    description: ov.description || profVal.description || '',
    descriptionTe: ov.descriptionTe || profVal.descriptionTe || '',
    panchayatType: ov.panchayatType || profVal.panchayatType || 'Gram Panchayat',
    secretariatCode: ov.secretariatCode || profVal.panchayatCode || legContact.secretariatCode || '',
    postalCode: ov.postalCode || profVal.postalCode || extractedPin,
    officeAddress: cleanAddr,
    operationHours:
      ov.operationHours ||
      profVal.operationHours ||
      (legContact.operationHours && !/^update\s*soon/i.test(legContact.operationHours)
        ? legContact.operationHours
        : ''),
    helpdeskPhone:
      ov.helpdeskPhone ||
      (legContact.helpdeskPhone && !/^update\s*soon/i.test(legContact.helpdeskPhone)
        ? legContact.helpdeskPhone
        : ''),
    supportEmail:
      ov.supportEmail ||
      (legContact.supportEmail && legContact.supportEmail !== 'email@gmail.com'
        ? legContact.supportEmail
        : ''),
    mapEmbedUrl:
      ov.mapEmbedUrl ||
      profVal.mapEmbedUrl ||
      (legContact.mapEmbedCode?.match(/src="([^"]+)"/)?.[1] || ''),
  };

  const pages = node.pages || {};
  const facilities = facilitiesSnap?.exists() ? Object.values(facilitiesSnap.val()).filter(Boolean) : [];
  const contacts = contactsSnap?.exists() ? Object.values(contactsSnap.val()).filter(Boolean) : [];

  // Dedicated Village Gallery (strictly excludes Homepage Image Carousel items)
  const rawGallery = [
    ...Object.values(node.gallery || {}),
    ...(legacyGalSnap?.exists() ? Object.values(legacyGalSnap.val()) : []),
  ].filter(Boolean);
  const seenGalIds = new Set();
  const villageGallery = [];
  rawGallery
    .sort((a, b) => (Number(a.displayOrder) || 999) - (Number(b.displayOrder) || 999))
    .forEach((img) => {
      const id = img.imageId || img.slideId;
      if (!img?.imageUrl || (id && seenGalIds.has(id)) || seenSlideIds.has(id)) return;
      if (id) seenGalIds.add(id);
      villageGallery.push({ ...img, imageId: id });
    });

  return {
    scopeLevel,
    hierarchy,
    basePath,
    carousel,
    villageGallery,
    scrollingMessages,
    overview,
    pages,
    siteAppearance: node.siteAppearance || { themeKey: 'classic' },
    popupBanner: node.popupBanner || null,
    facilities,
    contacts,
  };
}

const POPUP_BANNER_ROLES = new Set([
  'super_admin',
  'district_manager',
  'mandal_manager',
  'secretary',
  'verifier',
]);

async function resolvePopupScope(employee, rawScope = {}) {
  const roleDef = getRoleDefinition(employee?.role);
  if (!roleDef || !POPUP_BANNER_ROLES.has(employee?.role)) {
    throw httpErr(403, 'Popup / Overlay Banner is restricted to Super Admin through Verifier roles.');
  }
  const requestedScope = String(rawScope.scopeLevel || roleDef.scopeLevel || 'village').toLowerCase();
  const scopeLevel = requestedScope === 'panchayat' ? 'village' : requestedScope;
  const districtId = rawScope.districtId || employee.districtId || null;
  const mandalId = rawScope.mandalId || employee.mandalId || null;
  const villageId = rawScope.villageId || rawScope.panchayatId || employee.villageId || employee.panchayatId || null;

  const authCheck = authorizeEmployeeTarget(employee, { scopeLevel, districtId, mandalId, villageId });
  if (!authCheck.allowed) throw httpErr(403, authCheck.reason || 'Out of scope.');

  const hierarchy = await resolveFirebaseLocationHierarchy({
    scopeLevel,
    districtId,
    mandalId,
    villageId,
  });
  return {
    scopeLevel,
    hierarchy,
    basePath: getScopeBaseRtdbPath(scopeLevel, hierarchy),
  };
}

export async function getWebPopupBanner({ employee, query = {} }) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw httpErr(503, error);
  const { basePath } = await resolvePopupScope(employee, query);
  const snap = await db.ref(`${basePath}/popupBanner`).get().catch(() => null);
  return snap?.exists() ? snap.val() : null;
}

export async function saveWebPopupBanner({ employee, body = {}, file = null }) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw httpErr(503, error);

  const { scopeLevel, hierarchy, basePath } = await resolvePopupScope(employee, body);
  const prevSnap = await db.ref(`${basePath}/popupBanner`).get().catch(() => null);
  const prev = prevSnap?.exists() ? prevSnap.val() : {};

  const title = cleanText(body.title, 180);
  const message = cleanText(body.message, 2500);
  const published = body.published === true || String(body.published).toLowerCase() === 'true';
  const removeImage = body.removeImage === true || String(body.removeImage).toLowerCase() === 'true';
  const priorityMode = normalizePopupPriority(body.priorityMode);
  const rawExpiresAt = String(body.expiresAt || '').trim();
  const parsedExpiresMs = rawExpiresAt ? Date.parse(rawExpiresAt) : NaN;

  if (!rawExpiresAt || Number.isNaN(parsedExpiresMs)) {
    throw httpErr(400, 'Mandatory Expiry Date & Time is required for Popup / Overlay Banners.');
  }
  if (published && parsedExpiresMs <= Date.now()) {
    throw httpErr(400, 'Expiry Date & Time must be in the future when publishing a Popup Banner.');
  }
  const expiresAt = new Date(parsedExpiresMs).toISOString();

  let imageUrl = removeImage ? '' : cleanText(body.imageUrl, 600) || prev.imageUrl || '';
  let driveFileId = removeImage ? null : prev.driveFileId || null;

  if (file) {
    if (!ALLOWED_IMAGE_MIME.has(file.mimetype)) {
      throw httpErr(400, 'Only JPG, PNG, WEBP, or GIF image files are allowed for popup banners.');
    }
    const { drive, folderId } = await ensureModuleMediaFolder({
      moduleFolderName: 'PopupBanners',
      scopeLevel,
      districtName: hierarchy.districtName,
      mandalName: hierarchy.mandalName,
      villageName: hierarchy.villageName,
    });
    const uploaded = await uploadFileToDrive({
      drive,
      folderId,
      fileName: `popup_${Date.now()}_${file.originalname.replace(/\s+/g, '_')}`,
      mimeType: file.mimetype,
      buffer: file.buffer,
      description: `Mana Ooru Popup Banner (${title || scopeLevel})`,
      appProperties: { visibility: 'public', module: 'popup_banner' },
    });
    driveFileId = uploaded.id;
    imageUrl = `/api/drive/public/media/${encodeURIComponent(uploaded.id)}`;
  }

  if (published && !title && !message && !imageUrl) {
    throw httpErr(400, 'Provide a title, message text, or banner photo before publishing.');
  }

  const record = {
    bannerId: prev.bannerId || `POP_${Date.now()}_${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    scopeLevel,
    districtId: hierarchy.districtId || null,
    mandalId: hierarchy.mandalId || null,
    villageId: hierarchy.villageId || null,
    priorityMode,
    expiresAt,
    title,
    message,
    imageUrl,
    driveFileId,
    published,
    updatedByUid: employee.uid,
    updatedByName: employee.displayName || employee.email,
    updatedAt: new Date().toISOString(),
  };

  await db.ref(`${basePath}/popupBanner`).set(record);
  return record;
}

export async function deleteWebPopupBanner({ employee, query = {} }) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw httpErr(503, error);
  const { basePath } = await resolvePopupScope(employee, query);
  const snap = await db.ref(`${basePath}/popupBanner`).get().catch(() => null);
  const prev = snap?.exists() ? snap.val() : null;
  if (prev?.driveFileId) {
    await deleteFileFromDrive(prev.driveFileId).catch(() => null);
  }
  await db.ref(`${basePath}/popupBanner`).remove();
  return { removed: true };
}

const ALLOWED_FESTIVAL_THEMES = new Set([
  'classic',
  'sankranthi',
  'ugadi',
  'maha_shivaratri',
  'holi',
  'sri_rama_navami',
  'hanuman_jayanti',
  'raksha_bandhan',
  'krishna_janmashtami',
  'vinayaka_chavithi',
  'vijayadashami',
  'deepavali',
  'ramzan',
  'bakrid',
  'christmas',
  'good_friday',
  'new_year',
  'republic_day',
  'independence_day',
  'gandhi_jayanti',
  'international_yoga_day',
  'ap_formation_day',
]);

export async function saveWebSiteAppearance({ employee, body = {} }) {
  if (employee?.role !== 'super_admin') {
    throw httpErr(403, 'Only Super Admin can configure festival themes and site appearance.');
  }
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw httpErr(503, error);

  const { basePath } = await resolveAndAuthorizeScope(employee, body);
  const themeKey = String(body.themeKey || 'classic').trim().toLowerCase();
  if (!ALLOWED_FESTIVAL_THEMES.has(themeKey)) {
    throw httpErr(400, `Unsupported theme "${themeKey}".`);
  }

  const record = {
    themeKey,
    customGreetingEn: cleanText(body.customGreetingEn, 220),
    customGreetingTe: cleanText(body.customGreetingTe, 220),
    updatedByUid: employee.uid,
    updatedByEmployeeId: employee.employeeId || null,
    updatedByName: employee.displayName || employee.email,
    updatedAt: new Date().toISOString(),
  };

  await db.ref(`${basePath}/siteAppearance`).set(record);
  return record;
}

/**
 * Adds a Carousel Slide (multipart upload to Google Drive + metadata in `vms/webManagement`).
 */
export async function addWebCarouselSlide({ employee, body = {}, file = null }) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw httpErr(503, error);

  const { scopeLevel, hierarchy, basePath } = await resolveAndAuthorizeScope(employee, body);

  const title = cleanText(body.title, 140);
  const titleTe = cleanText(body.titleTe, 140);
  const displayOrder = Math.max(1, Math.min(999, Number(body.displayOrder || 10)));
  const existingGalleryImageId = cleanText(body.existingGalleryImageId, 120);
  let imageUrl = cleanText(body.imageUrl, 500);
  let driveFileId = null;
  let sourceKind = 'carousel';
  let resolvedTitle = title;
  let resolvedTitleTe = titleTe;

  if (file) {
    if (!ALLOWED_IMAGE_MIME.has(String(file.mimetype || '').toLowerCase())) {
      throw httpErr(400, 'Carousel images must be JPG, PNG, WebP, or GIF.');
    }
    if (file.size > 10 * 1024 * 1024) {
      throw httpErr(400, 'Image exceeds 10 MB upload limit.');
    }

    const folderInfo = await ensureModuleMediaFolder(
      { ...hierarchy, scopeLevel },
      'WebManagement',
      'Carousel'
    );

    const safeFileName = `carousel_${scopeLevel}_${Date.now()}_${file.originalname.replace(/\s+/g, '_')}`;
    const driveRes = await uploadFileToDrive({
      drive: folderInfo.drive,
      folderId: folderInfo.targetFolderId,
      fileName: safeFileName,
      mimeType: file.mimetype,
      buffer: file.buffer,
      description: `VMS-AP Web Management Carousel (${scopeLevel}) by ${employee.displayName}`,
      appProperties: { visibility: 'public', module: 'carousel', scopeLevel },
    });

    driveFileId = driveRes.id;
    const prefix = serverConfig.publicApiBaseUrl || '';
    imageUrl = `${prefix}/api/drive/public/media/${encodeURIComponent(driveRes.id)}`;
  } else if (existingGalleryImageId && hierarchy.villageId) {
    const galSnap = await db
      .ref(`vms/webManagement/villages/${hierarchy.villageId}/gallery/${existingGalleryImageId}`)
      .get();
    if (!galSnap.exists() || !galSnap.val()?.imageUrl) {
      throw httpErr(404, 'Selected Village Gallery image could not be found.');
    }
    const galItem = galSnap.val();
    imageUrl = galItem.imageUrl;
    driveFileId = galItem.driveFileId || null;
    resolvedTitle = resolvedTitle || galItem.title || 'Village Highlight';
    resolvedTitleTe = resolvedTitleTe || galItem.titleTe || null;
    sourceKind = 'carousel_from_gallery';
  }

  if (!imageUrl) {
    throw httpErr(400, 'Please select a Village Gallery photo, upload an image file, or supply an image URL.');
  }

  const slideId = `SL_${Date.now()}_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const nowIso = new Date().toISOString();

  const slideRecord = {
    slideId,
    scopeLevel,
    sourceKind,
    sourceGalleryImageId: existingGalleryImageId || null,
    districtId: hierarchy.districtId || null,
    mandalId: hierarchy.mandalId || null,
    panchayatId: scopeLevel === 'village' ? hierarchy.villageId : null,
    title: resolvedTitle || 'Portal Highlight',
    titleTe: resolvedTitleTe || null,
    imageUrl,
    driveFileId,
    displayOrder,
    status: 'published',
    uploadedByUid: employee.uid,
    uploadedByEmployeeId: employee.employeeId || null,
    uploadedByName: employee.displayName || employee.email,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // Carousel-only path (NOT written into Village Gallery or `driveFiles`)
  await db.ref(`${basePath}/homepage/carousel/${slideId}`).set(slideRecord);

  return slideRecord;
}

/**
 * Removes a carousel slide (supports both `vms/webManagement/.../carousel/{id}` and legacy `homepage-data/.../slider-images/{id}`).
 */
export async function removeWebCarouselSlide({ employee, slideId, query = {} }) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw httpErr(503, error);

  const { scopeLevel, hierarchy, basePath } = await resolveAndAuthorizeScope(employee, query);

  const slideRef = db.ref(`${basePath}/homepage/carousel/${slideId}`);
  const snap = await slideRef.get();

  if (snap.exists()) {
    const slide = snap.val();
    await slideRef.remove();
    // Preserve Drive file if this carousel slide reused an existing Village Gallery photo
    if (slide?.driveFileId && !slide?.sourceGalleryImageId && slide?.sourceKind !== 'carousel_from_gallery') {
      let referencedByGallery = false;
      if (hierarchy.villageId) {
        const galSnap = await db.ref(`vms/webManagement/villages/${hierarchy.villageId}/gallery`).get();
        if (galSnap.exists()) {
          referencedByGallery = Object.values(galSnap.val() || {}).some(
            (g) => g?.driveFileId === slide.driveFileId
          );
        }
      }
      if (!referencedByGallery) {
        await deleteFileFromDrive(slide.driveFileId).catch(() => null);
      }
    }
  } else if (scopeLevel === 'village') {
    const legacyPath = buildLegacyBasePath(
      hierarchy.districtId,
      hierarchy.mandalId,
      hierarchy.villageId
    );
    if (legacyPath) {
      await db.ref(`${legacyPath}/slider-images/${slideId}`).remove();
    }
  } else {
    throw httpErr(404, `Carousel slide "${slideId}" not found.`);
  }

  return { removed: true, slideId };
}

/**
 * Village Photo Gallery CRUD:
 * Gallery images appear BOTH in the Village Gallery AND automatically inside the Homepage Image Carousel.
 * (Reverse never happens: Homepage Carousel slides never appear inside Village Gallery.)
 */
export async function addVillageGalleryImage({ employee, body = {}, file = null }) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw httpErr(503, error);

  const { hierarchy } = await resolveAndAuthorizeScope(employee, {
    ...body,
    scopeLevel: 'village',
  });
  if (!hierarchy.villageId) {
    throw httpErr(400, 'Please select a valid Village / Gram Panchayat for Village Gallery.');
  }

  const title = cleanText(body.title, 140);
  const titleTe = cleanText(body.titleTe, 140);
  const description = cleanText(body.description, 400);
  const category = cleanText(body.category || 'Village Life', 80);
  const displayOrder = Math.max(1, Math.min(999, Number(body.displayOrder || 10)));
  let imageUrl = cleanText(body.imageUrl, 500);
  let driveFileId = null;

  if (file) {
    if (!ALLOWED_IMAGE_MIME.has(String(file.mimetype || '').toLowerCase())) {
      throw httpErr(400, 'Gallery images must be JPG, PNG, WebP, or GIF.');
    }
    if (file.size > 10 * 1024 * 1024) {
      throw httpErr(400, 'Image exceeds 10 MB upload limit.');
    }

    const folderInfo = await ensureModuleMediaFolder(
      { ...hierarchy, scopeLevel: 'village' },
      'WebManagement',
      'Gallery'
    );
    const safeFileName = `gallery_${hierarchy.villageId}_${Date.now()}_${file.originalname.replace(/\s+/g, '_')}`;
    const driveRes = await uploadFileToDrive({
      drive: folderInfo.drive,
      folderId: folderInfo.targetFolderId,
      fileName: safeFileName,
      mimeType: file.mimetype,
      buffer: file.buffer,
      description: `VMS-AP Village Gallery (${hierarchy.villageName}) by ${employee.displayName}`,
      appProperties: { visibility: 'public', module: 'village_gallery', scopeLevel: 'village' },
    });

    driveFileId = driveRes.id;
    const prefix = serverConfig.publicApiBaseUrl || '';
    imageUrl = `${prefix}/api/drive/public/media/${encodeURIComponent(driveRes.id)}`;
  }

  if (!imageUrl) {
    throw httpErr(400, 'Please upload an image file or supply a valid image URL.');
  }

  const imageId = `VG_${Date.now()}_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const nowIso = new Date().toISOString();

  const galleryRecord = {
    imageId,
    scopeLevel: 'village',
    sourceKind: 'village_gallery',
    districtId: hierarchy.districtId,
    mandalId: hierarchy.mandalId,
    panchayatId: hierarchy.villageId,
    title: title || 'Village Photo',
    titleTe: titleTe || null,
    description: description || null,
    category,
    imageUrl,
    driveFileId,
    displayOrder,
    status: 'published',
    uploadedByUid: employee.uid,
    uploadedByEmployeeId: employee.employeeId || null,
    uploadedByName: employee.displayName || employee.email,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await db.ref(`vms/webManagement/villages/${hierarchy.villageId}/gallery/${imageId}`).set(galleryRecord);
  return galleryRecord;
}

export async function removeVillageGalleryImage({ employee, imageId, query = {} }) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw httpErr(503, error);

  const { hierarchy } = await resolveAndAuthorizeScope(employee, {
    ...query,
    scopeLevel: 'village',
  });

  const webGalRef = db.ref(`vms/webManagement/villages/${hierarchy.villageId}/gallery/${imageId}`);
  const legacyGalRef = db.ref(`vms/panchayatGallery/${hierarchy.villageId}/${imageId}`);

  const [webSnap, legSnap] = await Promise.all([webGalRef.get(), legacyGalRef.get()]);
  const target = webSnap.exists() ? webSnap.val() : legSnap.exists() ? legSnap.val() : null;

  await Promise.all([webGalRef.remove(), legacyGalRef.remove()]);

  if (target?.driveFileId) {
    const carSnap = await db.ref(`vms/webManagement/villages/${hierarchy.villageId}/homepage/carousel`).get();
    const stillUsedInCarousel =
      carSnap.exists() &&
      Object.values(carSnap.val() || {}).some((c) => c?.driveFileId === target.driveFileId);
    if (!stillUsedInCarousel) {
      await deleteFileFromDrive(target.driveFileId).catch(() => null);
    }
  }

  return { removed: true, imageId };
}

/**
 * Adds or updates a Horizontal Scrolling Ribbon message at the authorized scope level.
 */
export async function saveWebScrollingMessage({ employee, body = {} }) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw httpErr(503, error);

  const { scopeLevel, hierarchy, basePath } = await resolveAndAuthorizeScope(employee, body);
  const message = cleanText(body.message, 450);
  const messageTe = cleanText(body.messageTe, 450);
  const active = body.active !== false;
  const priority = ['high', 'normal'].includes(String(body.priority).toLowerCase())
    ? String(body.priority).toLowerCase()
    : 'normal';

  if (message.length < 3) {
    throw httpErr(400, 'Scrolling message text must be at least 3 characters.');
  }

  const messageId =
    cleanText(body.messageId, 80) ||
    `MSG_${Date.now()}_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const nowIso = new Date().toISOString();

  // If editing the bridged legacy Scrolling-message, update legacy path directly too
  if (messageId === 'legacy_scrolling_message' && scopeLevel === 'village') {
    const legacyPath = buildLegacyBasePath(
      hierarchy.districtId,
      hierarchy.mandalId,
      hierarchy.villageId
    );
    if (legacyPath) {
      await db.ref(`${legacyPath}/Scrolling-message`).update({
        messageStatement: message,
        lastUpdated: nowIso,
        operatorEmail: employee.email,
        operatorName: employee.displayName || employee.email,
      });
    }
    return {
      messageId,
      scopeLevel: 'village',
      message,
      messageTe: messageTe || null,
      active: true,
      priority,
      updatedAt: nowIso,
    };
  }

  const record = {
    messageId,
    scopeLevel,
    districtId: hierarchy.districtId || null,
    mandalId: hierarchy.mandalId || null,
    panchayatId: scopeLevel === 'village' ? hierarchy.villageId : null,
    message,
    messageTe: messageTe || null,
    active,
    priority,
    uploadedByUid: employee.uid,
    uploadedByEmployeeId: employee.employeeId || null,
    uploadedByName: employee.displayName || employee.email,
    updatedAt: nowIso,
  };

  await db.ref(`${basePath}/homepage/scrollingMessages/${messageId}`).set(record);
  return record;
}

export async function deleteWebScrollingMessage({ employee, messageId, query = {} }) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw httpErr(503, error);

  const { scopeLevel, hierarchy, basePath } = await resolveAndAuthorizeScope(employee, query);

  if (messageId === 'legacy_scrolling_message' && scopeLevel === 'village') {
    const legacyPath = buildLegacyBasePath(
      hierarchy.districtId,
      hierarchy.mandalId,
      hierarchy.villageId
    );
    if (legacyPath) {
      await db.ref(`${legacyPath}/Scrolling-message`).remove();
    }
    return { removed: true, messageId };
  }

  await db.ref(`${basePath}/homepage/scrollingMessages/${messageId}`).remove();
  return { removed: true, messageId };
}

/**
 * Updates Homepage Overview / Welcome / Secretariat Code / Postal Code / Address at authorized scope.
 */
export async function saveWebHomepageOverview({ employee, body = {} }) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw httpErr(503, error);

  const { scopeLevel, hierarchy, basePath } = await resolveAndAuthorizeScope(employee, body);
  const nowIso = new Date().toISOString();

  const overview = {
    welcomeTitle: cleanText(body.welcomeTitle, 200),
    welcomeTitleTe: cleanText(body.welcomeTitleTe, 200),
    description: cleanText(body.description, 1000),
    descriptionTe: cleanText(body.descriptionTe, 1000),
    panchayatType: cleanText(body.panchayatType || 'Gram Panchayat', 80),
    secretariatCode: cleanText(body.secretariatCode, 40),
    postalCode: cleanText(body.postalCode, 12),
    officeAddress: cleanText(body.officeAddress, 500),
    operationHours: cleanText(body.operationHours, 140),
    helpdeskPhone: cleanText(body.helpdeskPhone, 60),
    supportEmail: cleanText(body.supportEmail, 140),
    mapEmbedUrl: cleanText(body.mapEmbedUrl, 700),
    updatedByUid: employee.uid,
    updatedByEmployeeId: employee.employeeId || null,
    updatedByName: employee.displayName || employee.email,
    updatedAt: nowIso,
  };

  await db.ref(`${basePath}/homepage/overview`).set(overview);

  // Mirror to `vms/panchayatProfiles/{villageId}` at village level for seamless compatibility
  if (scopeLevel === 'village' && hierarchy.villageId) {
    await db.ref(`vms/panchayatProfiles/${hierarchy.villageId}`).update({
      panchayatId: hierarchy.villageId,
      name: hierarchy.villageName,
      welcomeTitle: overview.welcomeTitle || null,
      welcomeTitleTe: overview.welcomeTitleTe || null,
      description: overview.description || null,
      descriptionTe: overview.descriptionTe || null,
      panchayatType: overview.panchayatType || 'Gram Panchayat',
      panchayatCode: overview.secretariatCode || null,
      postalCode: overview.postalCode || null,
      address: overview.officeAddress || null,
      operationHours: overview.operationHours || null,
      mapEmbedUrl: overview.mapEmbedUrl || null,
      status: 'published',
      updatedAt: nowIso,
    });
  }

  return overview;
}

/**
 * Updates Page-Wise Website Settings/Content (`about`, `services`, `schemes`, `grievances`, `announcements`, `news_events`, `contact`).
 */
export async function saveWebPageSection({ employee, pageKey, body = {} }) {
  const cleanPage = cleanText(pageKey, 40).toLowerCase();
  if (!VALID_PAGES.has(cleanPage)) {
    throw httpErr(400, `Unsupported page section "${pageKey}".`);
  }

  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw httpErr(503, error);

  const { scopeLevel, hierarchy, basePath } = await resolveAndAuthorizeScope(employee, body);
  const nowIso = new Date().toISOString();

  const record = {
    pageKey: cleanPage,
    scopeLevel,
    title: cleanText(body.title, 200),
    titleTe: cleanText(body.titleTe, 200),
    subtitle: cleanText(body.subtitle, 300),
    subtitleTe: cleanText(body.subtitleTe, 300),
    content: cleanText(body.content, 3000),
    contentTe: cleanText(body.contentTe, 3000),
    highlights: cleanText(body.highlights, 1200),
    helpline: cleanText(body.helpline, 140),
    email: cleanText(body.email, 140),
    officeHours: cleanText(body.officeHours, 160),
    updatedByUid: employee.uid,
    updatedByEmployeeId: employee.employeeId || null,
    updatedByName: employee.displayName || employee.email,
    updatedAt: nowIso,
  };

  await db.ref(`${basePath}/pages/${cleanPage}`).set(record);
  return record;
}

/**
 * Add or remove Village Facilities / Public Contacts from Web Management.
 */
export async function saveWebFacilityOrContact({ employee, kind, body = {} }) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw httpErr(503, error);

  const { scopeLevel, hierarchy } = await resolveAndAuthorizeScope(employee, {
    ...body,
    scopeLevel: 'village',
  });
  if (scopeLevel !== 'village' || !hierarchy.villageId) {
    throw httpErr(400, 'Facilities and Village Contacts apply at Village / Gram Panchayat scope.');
  }

  const nowIso = new Date().toISOString();
  if (kind === 'facility') {
    const facilityId =
      cleanText(body.facilityId, 80) ||
      `fac_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    const name = cleanText(body.name, 160);
    if (!name) throw httpErr(400, 'Facility name is required.');
    const rec = {
      facilityId,
      panchayatId: hierarchy.villageId,
      name,
      category: cleanText(body.category || 'Infrastructure', 80),
      description: cleanText(body.description, 500),
      address: cleanText(body.address, 300),
      visibility: 'public',
      status: 'published',
      updatedAt: nowIso,
      updatedByEmployeeId: employee.employeeId || null,
    };
    await db.ref(`vms/panchayatFacilities/${hierarchy.villageId}/${facilityId}`).set(rec);
    return rec;
  }

  const contactId =
    cleanText(body.contactId, 80) ||
    `cnt_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
  const name = cleanText(body.name, 160);
  if (!name) throw httpErr(400, 'Contact name is required.');
  const rec = {
    contactId,
    panchayatId: hierarchy.villageId,
    name,
    designation: cleanText(body.designation, 140),
    phone: cleanText(body.phone, 40),
    email: cleanText(body.email, 140),
    address: cleanText(body.address, 400),
    hours: cleanText(body.hours, 120),
    category: cleanText(body.category || 'Office', 60),
    visibility: 'public',
    status: 'published',
    updatedAt: nowIso,
    updatedByEmployeeId: employee.employeeId || null,
  };
  await db.ref(`vms/publicContacts/${hierarchy.villageId}/${contactId}`).set(rec);
  return rec;
}

export async function removeWebFacilityOrContact({ employee, kind, itemId, query = {} }) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw httpErr(503, error);

  const { hierarchy } = await resolveAndAuthorizeScope(employee, {
    ...query,
    scopeLevel: 'village',
  });
  const path =
    kind === 'facility'
      ? `vms/panchayatFacilities/${hierarchy.villageId}/${itemId}`
      : `vms/publicContacts/${hierarchy.villageId}/${itemId}`;
  await db.ref(path).remove();
  return { removed: true, itemId };
}

/**
 * Public Cascade Endpoint / Service:
 * Aggregates State + District + Mandal + Village Web Management data cleanly for any Village Portal.
 * Carousel & Scrolling Messages merge in priority order: Village -> Mandal -> District -> State.
 */
export async function getPublicWebPortalCascade({ districtId, mandalId, panchayatId } = {}) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw httpErr(503, error);

  const [stateSnap, distSnap, mandalSnap, vilSnap, legacyGalSnap] = await Promise.all([
    db.ref('vms/webManagement/state').get().catch(() => null),
    districtId ? db.ref(`vms/webManagement/districts/${districtId}`).get().catch(() => null) : null,
    districtId && mandalId
      ? db.ref(`vms/webManagement/mandals/${districtId}__${mandalId}`).get().catch(() => null)
      : null,
    panchayatId ? db.ref(`vms/webManagement/villages/${panchayatId}`).get().catch(() => null) : null,
    panchayatId ? db.ref(`vms/panchayatGallery/${panchayatId}`).get().catch(() => null) : null,
  ]);

  const stateNode = stateSnap?.exists() ? stateSnap.val() : {};
  const distNode = distSnap?.exists() ? distSnap.val() : {};
  const mandalNode = mandalSnap?.exists() ? mandalSnap.val() : {};
  const vilNode = vilSnap?.exists() ? vilSnap.val() : {};

  const collectSlides = (node, level) =>
    Object.values(node?.homepage?.carousel || {})
      .filter((s) => s && s.imageUrl && s.status !== 'archived')
      .sort((a, b) => (Number(a.displayOrder) || 999) - (Number(b.displayOrder) || 999))
      .map((s) => ({
        ...s,
        imageId: s.slideId || s.imageId,
        scopeLevel: s.scopeLevel || level,
      }));

  // Village Photo Gallery ONLY (never contains Homepage Image Carousel slides)
  const seenGalleryIds = new Set();
  const villageGallery = [];
  [
    ...Object.values(vilNode?.gallery || {}),
    ...(legacyGalSnap?.exists() ? Object.values(legacyGalSnap.val()) : []),
  ]
    .filter((g) => g && g.imageUrl && g.status !== 'archived' && g.sourceKind !== 'carousel')
    .sort((a, b) => (Number(a.displayOrder) || 999) - (Number(b.displayOrder) || 999))
    .forEach((g) => {
      const id = g.imageId || g.slideId;
      if (id && seenGalleryIds.has(id)) return;
      if (id) seenGalleryIds.add(id);
      villageGallery.push({
        ...g,
        imageId: id,
        scopeLevel: 'village',
        sourceKind: 'village_gallery',
      });
    });

  // Homepage Image Carousel displays ONLY slides explicitly added to `homepage/carousel`
  // (including Village Gallery photos when explicitly added via Homepage Configuration -> Image Carousel)
  const seenCarouselIds = new Set();
  const carousel = [];
  [
    ...collectSlides(vilNode, 'village'),
    ...collectSlides(mandalNode, 'mandal'),
    ...collectSlides(distNode, 'district'),
    ...collectSlides(stateNode, 'state'),
  ].forEach((item) => {
    const k = item.driveFileId || item.imageId;
    if (k && seenCarouselIds.has(k)) return;
    if (k) seenCarouselIds.add(k);
    carousel.push(item);
  });

  const collectTickers = (node, level) =>
    Object.values(node?.homepage?.scrollingMessages || {})
      .filter((m) => m && m.message && m.active !== false)
      .sort((a, b) => (a.priority === 'high' ? -1 : 1) - (b.priority === 'high' ? -1 : 1))
      .map((m) => ({ ...m, scopeLevel: m.scopeLevel || level }));

  const tickerMessages = [
    ...collectTickers(vilNode, 'village'),
    ...collectTickers(mandalNode, 'mandal'),
    ...collectTickers(distNode, 'district'),
    ...collectTickers(stateNode, 'state'),
  ];

  const overview = {
    ...(distNode?.homepage?.overview || {}),
    ...(mandalNode?.homepage?.overview || {}),
    ...(vilNode?.homepage?.overview || {}),
  };

  // Merge page-wise overrides cleanly per pageKey
  const pageKeys = new Set([
    ...Object.keys(stateNode?.pages || {}),
    ...Object.keys(distNode?.pages || {}),
    ...Object.keys(mandalNode?.pages || {}),
    ...Object.keys(vilNode?.pages || {}),
  ]);
  const pages = {};
  pageKeys.forEach((pk) => {
    pages[pk] = {
      ...(stateNode?.pages?.[pk] || {}),
      ...(distNode?.pages?.[pk] || {}),
      ...(mandalNode?.pages?.[pk] || {}),
      ...(vilNode?.pages?.[pk] || {}),
    };
  });

  const siteAppearance =
    vilNode?.siteAppearance ||
    mandalNode?.siteAppearance ||
    distNode?.siteAppearance ||
    stateNode?.siteAppearance ||
    { themeKey: 'classic' };

  const popupBanner = selectWinningPopupBanner(
    {
      state: stateNode?.popupBanner || null,
      district: distNode?.popupBanner || null,
      mandal: mandalNode?.popupBanner || null,
      village: vilNode?.popupBanner || null,
    },
    { includeLocalScopes: Boolean(panchayatId) }
  );

  return {
    carousel,
    villageGallery,
    tickerMessages,
    overview,
    pages,
    siteAppearance,
    popupBanner,
    aboutPanchayatProfile: vilNode?.aboutPanchayatProfile || null,
  };
}
