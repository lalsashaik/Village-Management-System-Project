import crypto from 'node:crypto';
import { getFirebaseAdmin } from '../config/firebaseAdmin.js';
import { normalizeRoleKey } from '../config/roles.js';
import { resolveFirebaseLocationHierarchy } from './rtdbLocationResolver.js';
import {
  ensureHierarchyFolders,
  findDuplicateInDriveFolder,
  getAuthorizedDriveClient,
  replaceFileInDrive,
  streamFileFromDrive,
  uploadFileToDrive,
} from './googleDriveService.js';
import {
  generateAdApplicationAckPdfBuffer,
  generateAdCashReceiptPdfBuffer,
  generateAdPermissionSlipPdfBuffer,
  generateAdRegisterPdfBuffer,
} from './advertisementPdfService.js';
import { translateFieldsToTelugu, translateSingleText } from './translationService.js';
import { notifyPanchayatEmployeesByRole } from './mailService.js';

export const AD_STATUSES = {
  PENDING_VERIFIER: 'pending_verifier',
  VERIFIED_PENDING_SECRETARY: 'verified_pending_secretary',
  PERMISSION_ISSUED: 'permission_issued',
  REJECTED: 'rejected',
};

const VALID_AD_TYPES = new Set(['commercial', 'personal', 'social_service']);
const VALID_MATERIALS = new Set(['cloth', 'biodegradable', 'other']);
const VALID_APPLICANT_CATEGORIES = new Set(['individual', 'organization']);
const VALID_REMOVAL_STATUSES = new Set([
  'active',
  'removed_on_time',
  'removed_late',
  'removed_by_panchayat',
]);

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function sanitizeText(val, maxLen = 500) {
  return String(val || '')
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function normalizeMobile(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

function normalizeGeoKey(val) {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/[.#$\s[\]/_-]+/g, '');
}

function codeFromName(name, fallback = 'XX') {
  const words = String(name || '')
    .trim()
    .replace(/[^A-Za-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  const single = words[0] || fallback;
  return single.slice(0, 2).toUpperCase().padEnd(2, 'X');
}

function getFinancialYearLabel(date = new Date()) {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const startYear = month >= 4 ? year : year - 1;
  const endYearShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endYearShort}`;
}

async function generateStructuredAdRefNumber(db, { districtName, mandalName, villageName }) {
  const now = new Date();
  const dd = codeFromName(districtName, 'AP');
  const mm = codeFromName(mandalName, 'MN');
  const vv = codeFromName(villageName, 'VL');
  const yy = String(now.getFullYear()).slice(-2);
  const mo = String(now.getMonth() + 1).padStart(2, '0');
  const dy = String(now.getDate()).padStart(2, '0');
  const base = `AD${dd}${mm}${vv}${yy}${mo}${dy}`;

  const counterRef = db.ref(`certificateManagement/referenceCounters/${base}`);
  const tx = await counterRef.transaction((curr) => (Number(curr) || 0) + 1);
  const serial = String(tx.snapshot.val() || 1).padStart(2, '0');
  return `${base}${serial}`;
}

async function generatePermissionNumber(db, panchayatId) {
  const fy = getFinancialYearLabel(new Date());
  const safeKey = `${String(panchayatId || 'gp').replace(/[^A-Za-z0-9_-]/g, '_')}_${fy}`;
  const counterRef = db.ref(`advertisementPermissions/permissionCounters/${safeKey}`);
  const tx = await counterRef.transaction((curr) => (Number(curr) || 0) + 1);
  const serial = String(tx.snapshot.val() || 1).padStart(3, '0');
  return {
    permissionNumber: `GP/ADV/${fy}/${serial}`,
    financialYear: fy.replace('-', ' - 20'),
  };
}

async function generateAutoReceiptNumber(db, villageName) {
  const now = new Date();
  const vv = codeFromName(villageName, 'GP');
  const yy = String(now.getFullYear()).slice(-2);
  const mo = String(now.getMonth() + 1).padStart(2, '0');
  const dy = String(now.getDate()).padStart(2, '0');
  const key = `RCPT_${vv}_${yy}${mo}${dy}`;
  const counterRef = db.ref(`advertisementPermissions/receiptCounters/${key}`);
  const tx = await counterRef.transaction((curr) => (Number(curr) || 0) + 1);
  const serial = String(tx.snapshot.val() || 1).padStart(3, '0');
  return `RCPT/${vv}/${yy}${mo}${dy}/${serial}`;
}

function requireDb() {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) {
    throw createHttpError(503, `Firebase Realtime Database unavailable: ${error}`);
  }
  return db;
}

/**
 * Enriches an advertisement record's `panchayatDetails` directly from Firebase RTDB
 * (`locations/`, `geography_metadata/`, and `vms/panchayatProfiles/`) so PDFs and
 * Employee/Public views always match the live database Telugu names shown in PanchayatHeader.
 */
async function enrichAppWithDbLocationTe(app, hierarchyCache = new Map()) {
  if (!app?.panchayatDetails) return app;
  const p = app.panchayatDetails;
  const dId = p.districtId || p.districtName;
  const mId = p.mandalId || p.mandalName;
  const vId = p.panchayatId || p.villageId || p.panchayatName;
  if (!dId || !mId || !vId) return app;

  const cacheKey = `${dId}::${mId}::${vId}`;
  let hierarchy = hierarchyCache.get(cacheKey);
  if (!hierarchy) {
    try {
      hierarchy = await resolveFirebaseLocationHierarchy({
        scopeLevel: 'village',
        districtId: dId,
        mandalId: mId,
        villageId: vId,
      });
      hierarchyCache.set(cacheKey, hierarchy);
    } catch {
      return app;
    }
  }

  return {
    ...app,
    panchayatDetails: {
      ...p,
      districtName: hierarchy.districtName || p.districtName,
      districtNameTe: hierarchy.districtNameTe || p.districtNameTe || hierarchy.districtName,
      mandalName: hierarchy.mandalName || p.mandalName,
      mandalNameTe: hierarchy.mandalNameTe || p.mandalNameTe || hierarchy.mandalName,
      panchayatName: hierarchy.villageName || p.panchayatName,
      panchayatNameTe: hierarchy.villageNameTe || p.panchayatNameTe || hierarchy.villageName,
    },
  };
}

function assertAdPanchayatAccess(employee, app) {
  if (!employee?.roleDef || employee.status !== 'active') {
    throw createHttpError(403, 'Active employee session required.');
  }
  const roleKey = normalizeRoleKey(employee.role);
  if (!['computer_operator', 'verifier', 'secretary', 'super_admin'].includes(roleKey)) {
    throw createHttpError(
      403,
      'Access restricted: Advertisement Display Permission operations require Computer Operator, Verifier, Secretary, or Super Admin.'
    );
  }
  if (roleKey === 'super_admin') return roleKey;

  const p = app.panchayatDetails || {};
  const empVillage = employee.villageId || employee.panchayatId;
  if (
    normalizeGeoKey(p.districtId) !== normalizeGeoKey(employee.districtId) ||
    normalizeGeoKey(p.mandalId) !== normalizeGeoKey(employee.mandalId) ||
    normalizeGeoKey(p.panchayatId) !== normalizeGeoKey(empVillage)
  ) {
    throw createHttpError(
      403,
      `Jurisdiction restriction: Your access is limited to ${empVillage || 'your assigned'} Gram Panchayat.`
    );
  }
  return roleKey;
}

async function appendAdHistory(db, { applicationId, referenceNumber, action, previousStatus, newStatus, actorName, actorRole, actorId, panchayatId, remarks }) {
  const logId = `ADH_${Date.now()}_${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  await db.ref(`advertisementPermissions/history/${applicationId}/${logId}`).set({
    logId,
    applicationId,
    referenceNumber,
    action,
    previousStatus: previousStatus || null,
    newStatus,
    actorId: actorId || null,
    actorName: actorName || 'System',
    actorRole: actorRole || 'Citizen',
    panchayatId: panchayatId || null,
    remarks: sanitizeText(remarks, 500),
    timestamp: new Date().toISOString(),
  });
}

function calcDisplayDays(fromDate, toDate) {
  const start = Date.parse(fromDate);
  const end = Date.parse(toDate);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) {
    throw createHttpError(400, 'End date must be on or after Start date.');
  }
  return Math.max(1, Math.round((end - start) / (24 * 60 * 60 * 1000)) + 1);
}

/**
 * Submit Advertisement Display Permission application from either:
 * - Public Mana Ooru Portal (`enteredByEmployee = null`)
 * - Gram Panchayat Office (`enteredByEmployee` set)
 */
export async function submitAdvertisementPermissionApplication({ payload = {}, enteredByEmployee = null }) {
  const db = requireDb();

  const applicantCategory = sanitizeText(payload.applicantCategory, 24).toLowerCase();
  const organizationName = sanitizeText(payload.organizationName, 160);
  const organizationDesignation = sanitizeText(payload.organizationDesignation, 80);
  const applicantName = sanitizeText(payload.applicantName || payload.fullName, 160);
  const guardianRelation = sanitizeText(payload.guardianRelation, 32);
  const guardianName = sanitizeText(payload.guardianName, 140);
  const aadhaarNumber = String(payload.aadhaarNumber || '').replace(/\D/g, '');
  const mobileNumber = normalizeMobile(payload.mobileNumber);
  const email = sanitizeText(payload.email, 140).toLowerCase();
  const address = sanitizeText(payload.address, 400);

  const adType = sanitizeText(payload.adType, 40).toLowerCase();
  const bannerMaterial = sanitizeText(payload.bannerMaterial, 40).toLowerCase();
  const otherMaterialNote = sanitizeText(payload.otherMaterialNote, 120);
  const purposeNote = sanitizeText(payload.purposeNote, 240);
  const widthFt = Number(payload.widthFt);
  const heightFt = Number(payload.heightFt);
  const bannerCount = Math.max(1, Number.parseInt(payload.bannerCount || 1, 10) || 1);
  const proposedLocation = sanitizeText(payload.proposedLocation, 240);
  const fromDate = sanitizeText(payload.fromDate, 20);
  const toDate = sanitizeText(payload.toDate, 20);
  const declarationAccepted = payload.declarationAccepted === true || payload.declarationAccepted === 'true';

  if (!VALID_APPLICANT_CATEGORIES.has(applicantCategory)) {
    throw createHttpError(400, 'Please select Applicant Category (Individual or Organization).');
  }
  if (applicantCategory === 'organization' && organizationName.length < 2) {
    throw createHttpError(400, 'Organization / Shop / Group Name is required.');
  }
  if (applicantName.length < 2) {
    throw createHttpError(
      400,
      applicantCategory === 'organization'
        ? 'Authorized Representative Full Name is required.'
        : 'Applicant Full Name is required.'
    );
  }
  if (applicantCategory === 'individual') {
    if (!guardianRelation || !guardianName || guardianName.length < 2) {
      throw createHttpError(400, 'Guardian relation and Father / Husband / Guardian Name are required for individual applicants.');
    }
  }
  if (!/^\d{12}$/.test(aadhaarNumber)) {
    throw createHttpError(400, 'Valid 12-digit Aadhaar Number is mandatory.');
  }
  if (!/^[6-9]\d{9}$/.test(mobileNumber)) {
    throw createHttpError(400, 'Valid 10-digit Indian phone number is required.');
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw createHttpError(400, 'Please enter a valid Email ID.');
  }
  if (address.length < 4) {
    throw createHttpError(400, 'Applicant address is required.');
  }
  if (!VALID_AD_TYPES.has(adType)) {
    throw createHttpError(400, 'Please select a valid Advertisement Type.');
  }
  if (!VALID_MATERIALS.has(bannerMaterial)) {
    throw createHttpError(400, 'Please select a valid Banner Material.');
  }
  if (!Number.isFinite(widthFt) || widthFt <= 0 || !Number.isFinite(heightFt) || heightFt <= 0) {
    throw createHttpError(400, 'Valid banner width and height (in feet) are required.');
  }
  if (proposedLocation.length < 2) {
    throw createHttpError(400, 'Proposed Main Center / Display Location is required.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate) || !/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
    throw createHttpError(400, 'Valid Display From Date and To Date are required.');
  }
  if (!declarationAccepted) {
    throw createHttpError(400, 'You must accept the Panchayat banner declaration & 24-hour removal undertaking.');
  }

  let districtId = sanitizeText(payload.districtId, 120);
  let mandalId = sanitizeText(payload.mandalId, 120);
  let panchayatId = sanitizeText(payload.panchayatId, 120);

  if (enteredByEmployee) {
    const roleKey = normalizeRoleKey(enteredByEmployee.role);
    if (!['computer_operator', 'verifier', 'secretary', 'super_admin'].includes(roleKey)) {
      throw createHttpError(403, 'Unauthorized role for Panchayat office banner entry.');
    }
    if (roleKey !== 'super_admin') {
      districtId = enteredByEmployee.districtId;
      mandalId = enteredByEmployee.mandalId;
      panchayatId = enteredByEmployee.villageId || enteredByEmployee.panchayatId;
    }
  }

  if (!districtId || !mandalId || !panchayatId) {
    throw createHttpError(400, 'District, Mandal, and Gram Panchayat are mandatory.');
  }

  const totalDays = calcDisplayDays(fromDate, toDate);
  const areaSqFt = Number((widthFt * heightFt).toFixed(2));
  const totalAreaSqFt = Number((areaSqFt * bannerCount).toFixed(2));

  const hierarchy = await resolveFirebaseLocationHierarchy({
    scopeLevel: 'village',
    districtId,
    mandalId,
    villageId: panchayatId,
  });

  const translated = await translateFieldsToTelugu({
    organizationNameTe:
      applicantCategory === 'organization' && organizationName
        ? { text: sanitizeText(payload.organizationNameTe, 160) || organizationName, mode: 'name' }
        : { text: '', mode: 'name' },
    applicantNameTe: { text: sanitizeText(payload.applicantNameTe, 160) || applicantName, mode: 'name' },
    guardianNameTe:
      guardianName
        ? { text: sanitizeText(payload.guardianNameTe, 140) || guardianName, mode: 'name' }
        : { text: '', mode: 'name' },
    addressTe: { text: sanitizeText(payload.addressTe, 400) || address, mode: 'address' },
    proposedLocationTe: {
      text: sanitizeText(payload.proposedLocationTe, 240) || proposedLocation,
      mode: 'location',
    },
    purposeNoteTe:
      purposeNote
        ? { text: sanitizeText(payload.purposeNoteTe, 240) || purposeNote, mode: 'general' }
        : { text: '', mode: 'general' },
    otherMaterialNoteTe:
      bannerMaterial === 'other' && otherMaterialNote
        ? { text: sanitizeText(payload.otherMaterialNoteTe, 120) || otherMaterialNote, mode: 'general' }
        : { text: '', mode: 'general' },
    districtNameTe: { text: hierarchy.districtNameTe || hierarchy.districtName, mode: 'location' },
    mandalNameTe: { text: hierarchy.mandalNameTe || hierarchy.mandalName, mode: 'location' },
    panchayatNameTe: { text: hierarchy.villageNameTe || hierarchy.villageName, mode: 'location' },
  });

  const applicationId = `AD_${Date.now()}_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const referenceNumber = await generateStructuredAdRefNumber(db, {
    districtName: hierarchy.districtName,
    mandalName: hierarchy.mandalName,
    villageName: hierarchy.villageName,
  });
  const nowIso = new Date().toISOString();

  const record = {
    applicationId,
    referenceNumber,
    permissionNumber: null,
    financialYear: getFinancialYearLabel(new Date()).replace('-', ' - 20'),
    sourceChannel: enteredByEmployee ? 'panchayat_office' : 'public_portal',
    enteredByEmployee: enteredByEmployee
      ? {
          uid: enteredByEmployee.uid,
          employeeId: enteredByEmployee.employeeId,
          name: enteredByEmployee.displayName,
          role: enteredByEmployee.roleLabel,
        }
      : null,
    applicantDetails: {
      applicantCategory,
      organizationName: applicantCategory === 'organization' ? organizationName : '',
      organizationNameTe:
        applicantCategory === 'organization' ? translated.organizationNameTe || organizationName : '',
      organizationDesignation: applicantCategory === 'organization' ? organizationDesignation : '',
      applicantName,
      applicantNameTe: translated.applicantNameTe || applicantName,
      guardianRelation,
      guardianName,
      guardianNameTe: guardianName ? translated.guardianNameTe || guardianName : '',
      aadhaarNumber,
      mobileNumber,
      email,
      address,
      addressTe: translated.addressTe || address,
    },
    bannerDetails: {
      adType,
      bannerMaterial,
      otherMaterialNote: bannerMaterial === 'other' ? otherMaterialNote : '',
      otherMaterialNoteTe: bannerMaterial === 'other' ? translated.otherMaterialNoteTe || otherMaterialNote : '',
      purposeNote,
      purposeNoteTe: purposeNote ? translated.purposeNoteTe || purposeNote : '',
      widthFt,
      heightFt,
      bannerCount,
      areaSqFt,
      totalAreaSqFt,
      proposedLocation,
      proposedLocationTe: translated.proposedLocationTe || proposedLocation,
      approvedLocation: proposedLocation,
      approvedLocationTe: translated.proposedLocationTe || proposedLocation,
      fromDate,
      toDate,
      totalDays,
      declarationAccepted: true,
    },
    panchayatDetails: {
      stateId: 'andhra_pradesh',
      districtId: hierarchy.districtId,
      districtName: hierarchy.districtName,
      districtNameTe: translated.districtNameTe || hierarchy.districtNameTe || hierarchy.districtName,
      mandalId: hierarchy.mandalId,
      mandalName: hierarchy.mandalName,
      mandalNameTe: translated.mandalNameTe || hierarchy.mandalNameTe || hierarchy.mandalName,
      panchayatId,
      panchayatName: hierarchy.villageName,
      panchayatNameTe: translated.panchayatNameTe || hierarchy.villageNameTe || hierarchy.villageName,
      villageId: hierarchy.villageId,
    },
    applicationStatus: AD_STATUSES.PENDING_VERIFIER,
    feeDetails: {
      feeAmount: 0,
      fineAmount: 0,
      receiptNumber: '',
      paymentMode: '',
      paymentDate: '',
      paymentStatus: adType === 'social_service' ? 'exempt_free' : 'pending',
      collectedByUid: null,
      collectedByEmployeeId: null,
      collectedByName: null,
      collectedAt: null,
    },
    verificationDetails: null,
    approvalDetails: null,
    removalDetails: {
      removalStatus: 'active',
      removedDate: '',
      fineAmount: 0,
      fineReceiptNumber: '',
      remarks: '',
      updatedByName: null,
      updatedAt: null,
    },
    certificateDetails: null,
    timestamps: {
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  };

  await Promise.all([
    db.ref(`advertisementPermissions/applications/${applicationId}`).set(record),
    db.ref(`certificateManagement/referenceLookup/${referenceNumber}`).set(`ADV:${applicationId}`),
    appendAdHistory(db, {
      applicationId,
      referenceNumber,
      action: 'SUBMITTED',
      previousStatus: null,
      newStatus: AD_STATUSES.PENDING_VERIFIER,
      actorId: enteredByEmployee?.employeeId || 'CITIZEN',
      actorName: enteredByEmployee?.displayName || applicantName,
      actorRole: enteredByEmployee?.roleLabel || 'Citizen',
      panchayatId,
      remarks: enteredByEmployee
        ? `Submitted at Gram Panchayat office (${enteredByEmployee.displayName}) -> Sent to Verifier for fee collection & check.`
        : 'Submitted online via Mana Ooru portal -> Sent to Verifier for fee collection & check.',
    }),
  ]);

  notifyPanchayatEmployeesByRole({
    districtId: hierarchy.districtId,
    mandalId: hierarchy.mandalId,
    panchayatId,
    targetRoles: ['verifier'],
    title: `New Banner Permission Request (${referenceNumber})`,
    message: `A Banner Display Permission application has been submitted and awaits Level-1 verification & cash fee check.`,
    details: [
      { label: 'Reference No', value: referenceNumber },
      { label: 'Applicant', value: applicantName },
      { label: 'Proposed Center', value: proposedLocation },
      { label: 'Panchayat', value: `${hierarchy.villageName}, ${hierarchy.mandalName}` },
    ],
  }).catch(() => null);

  return record;
}

/**
 * List Advertisement Display Permission records for Employee Portal (scoped by Gram Panchayat + optional filters).
 */
export async function listAdvertisementApplicationsForEmployee(employee, filters = {}) {
  const db = requireDb();
  const roleKey = normalizeRoleKey(employee?.role);
  if (!['computer_operator', 'verifier', 'secretary', 'super_admin'].includes(roleKey)) {
    throw createHttpError(403, 'Access denied for Advertisement Display Permissions.');
  }

  const snap = await db.ref('advertisementPermissions/applications').get();
  const all = snap.exists() ? Object.values(snap.val()) : [];
  const empVillage = employee?.villageId || employee?.panchayatId;

  const searchQ = sanitizeText(filters.search, 80).toLowerCase();
  const statusFilter = sanitizeText(filters.status, 40) || 'All';
  const monthFilter = sanitizeText(filters.month, 10); // YYYY-MM

  const scoped = all.filter((app) => {
    if (!app) return false;
    if (roleKey !== 'super_admin') {
      const p = app.panchayatDetails || {};
      if (
        normalizeGeoKey(p.districtId) !== normalizeGeoKey(employee.districtId) ||
        normalizeGeoKey(p.mandalId) !== normalizeGeoKey(employee.mandalId) ||
        normalizeGeoKey(p.panchayatId) !== normalizeGeoKey(empVillage)
      ) {
        return false;
      }
    }
    return true;
  });

  const counts = {
    all: scoped.length,
    pending_verifier: scoped.filter((a) => a.applicationStatus === AD_STATUSES.PENDING_VERIFIER).length,
    verified_pending_secretary: scoped.filter((a) => a.applicationStatus === AD_STATUSES.VERIFIED_PENDING_SECRETARY).length,
    permission_issued: scoped.filter((a) => a.applicationStatus === AD_STATUSES.PERMISSION_ISSUED).length,
    rejected: scoped.filter((a) => a.applicationStatus === AD_STATUSES.REJECTED).length,
    totalFeeCollected: scoped.reduce((sum, a) => sum + Number(a.feeDetails?.feeAmount || 0), 0),
    totalFineCollected: scoped.reduce((sum, a) => sum + Number(a.removalDetails?.fineAmount || 0), 0),
  };
  counts.totalDeposit = Number((counts.totalFeeCollected + counts.totalFineCollected).toFixed(2));

  const hierarchyCache = new Map();
  const filteredRaw = scoped
    .filter((app) => {
      if (statusFilter !== 'All' && app.applicationStatus !== statusFilter) return false;
      if (monthFilter) {
        const created = String(app.timestamps?.createdAt || '');
        const fromD = String(app.bannerDetails?.fromDate || '');
        if (!created.startsWith(monthFilter) && !fromD.startsWith(monthFilter)) return false;
      }
      if (searchQ) {
        const hay = `${app.referenceNumber || ''} ${app.permissionNumber || ''} ${app.applicantDetails?.applicantName || ''} ${app.applicantDetails?.mobileNumber || ''} ${app.bannerDetails?.proposedLocation || ''}`.toLowerCase();
        if (!hay.includes(searchQ)) return false;
      }
      return true;
    })
    .sort((a, b) => Date.parse(b.timestamps?.updatedAt || b.timestamps?.createdAt || 0) - Date.parse(a.timestamps?.updatedAt || a.timestamps?.createdAt || 0));

  const filtered = await Promise.all(
    filteredRaw.map((item) => enrichAppWithDbLocationTe(item, hierarchyCache))
  );

  return { counts, items: filtered };
}

/**
 * Verifier Level-1 Action: Collect Tax/Fee, record Receipt Details, Verify, and Forward to Secretary.
 */
export async function performAdvertisementVerifierAction(employee, applicationId, body = {}) {
  const db = requireDb();
  const snap = await db.ref(`advertisementPermissions/applications/${applicationId}`).get();
  if (!snap.exists()) throw createHttpError(404, 'Advertisement permission application not found.');

  const app = snap.val();
  const roleKey = assertAdPanchayatAccess(employee, app);
  if (roleKey !== 'verifier') {
    throw createHttpError(403, 'Only Verifier / Gumastha Level-1 can collect fees and complete Level-1 verification.');
  }

  if (app.applicationStatus !== AD_STATUSES.PENDING_VERIFIER) {
    throw createHttpError(
      409,
      `Application cannot be verified in current status "${app.applicationStatus}".`
    );
  }

  const isFreeSocial = app.bannerDetails?.adType === 'social_service';
  const feeAmount = isFreeSocial ? 0 : Number(body.feeAmount);
  const requestedMode = sanitizeText(body.paymentMode || 'Cash', 40);
  if (!isFreeSocial && requestedMode.toLowerCase() !== 'cash') {
    throw createHttpError(400, 'Currently only Cash fee collection is permitted at Verifier desk.');
  }
  const paymentMode = isFreeSocial ? 'Exempt (Social Service Free)' : 'Cash';
  const nowIso = new Date().toISOString();
  const paymentDate = nowIso.slice(0, 10);

  const locationVerified =
    body.locationVerified === undefined
      ? true
      : body.locationVerified === true || body.locationVerified === 'true';
  if (!locationVerified) {
    throw createHttpError(400, 'Please confirm "Location / Site Verified" before forwarding.');
  }

  const locationStatus = sanitizeText(body.locationStatus || 'acceptable', 24).toLowerCase();
  if (!['acceptable', 'need_change'].includes(locationStatus)) {
    throw createHttpError(400, 'Please select whether the proposed location is Acceptable or Needs Change.');
  }

  let verifiedCenter = sanitizeText(app.bannerDetails?.proposedLocation, 240);
  let verifiedCenterTe = sanitizeText(app.bannerDetails?.proposedLocationTe, 240);
  if (locationStatus === 'need_change') {
    verifiedCenter = sanitizeText(body.approvedLocation, 240);
    if (!verifiedCenter || verifiedCenter.length < 2) {
      throw createHttpError(400, 'Please enter the new display location when selecting Need to Change Location.');
    }
    const customCenterTe = sanitizeText(body.approvedLocationTe, 240);
    verifiedCenterTe =
      customCenterTe || (await translateSingleText(verifiedCenter, 'te', { mode: 'location' }));
  }

  const remarks =
    sanitizeText(body.remarks, 500) ||
    (locationStatus === 'need_change'
      ? `Location updated & verified (${verifiedCenter}) | Cash Fee verified.`
      : 'Proposed location verified & acceptable | Cash Fee verified.');

  if (!isFreeSocial) {
    if (!Number.isFinite(feeAmount) || feeAmount <= 0) {
      throw createHttpError(400, 'Please enter valid Panchayat Cash Fee amount (Rs. > 0) before verifying.');
    }
  }

  const receiptNumber = isFreeSocial
    ? 'FREE-SOCIAL'
    : await generateAutoReceiptNumber(db, app.panchayatDetails?.panchayatName);
  const feeDetails = {
    feeAmount: Number(feeAmount.toFixed(2)),
    fineAmount: Number(app.feeDetails?.fineAmount || 0),
    receiptNumber,
    paymentMode,
    paymentDate,
    paymentStatus: isFreeSocial ? 'exempt_free' : 'paid',
    collectedByUid: employee.uid,
    collectedByEmployeeId: employee.employeeId,
    collectedByName: employee.displayName,
    collectedAt: nowIso,
  };

  const verificationDetails = {
    verifierUid: employee.uid,
    verifierEmployeeId: employee.employeeId,
    verifierName: employee.displayName,
    verifierRole: employee.roleLabel,
    locationVerified: true,
    locationStatus,
    remarks,
    verifiedAt: nowIso,
    forwardedAt: nowIso,
  };

  await Promise.all([
    db.ref(`advertisementPermissions/applications/${applicationId}`).update({
      applicationStatus: AD_STATUSES.VERIFIED_PENDING_SECRETARY,
      feeDetails,
      verificationDetails,
      'bannerDetails/approvedLocation': verifiedCenter,
      'bannerDetails/approvedLocationTe': verifiedCenterTe || verifiedCenter,
      'timestamps/updatedAt': nowIso,
    }),
    appendAdHistory(db, {
      applicationId,
      referenceNumber: app.referenceNumber,
      action: 'FEE_COLLECTED_VERIFIED',
      previousStatus: app.applicationStatus,
      newStatus: AD_STATUSES.VERIFIED_PENDING_SECRETARY,
      actorId: employee.employeeId,
      actorName: employee.displayName,
      actorRole: employee.roleLabel,
      panchayatId: app.panchayatDetails?.panchayatId,
      remarks: `Cash Fee Rs.${feeDetails.feeAmount} | Auto Receipt: ${receiptNumber} -> Sent to Panchayat Secretary. ${remarks}`,
    }),
  ]);

  notifyPanchayatEmployeesByRole({
    districtId: app.panchayatDetails?.districtId,
    mandalId: app.panchayatDetails?.mandalId,
    panchayatId: app.panchayatDetails?.panchayatId,
    targetRoles: ['secretary'],
    title: `Banner Permission Ready for Approval (${app.referenceNumber})`,
    message: 'Level-1 verification & fee collection are complete. This request awaits Panchayat Secretary approval.',
    details: [
      { label: 'Reference No', value: app.referenceNumber },
      { label: 'Receipt ID', value: receiptNumber },
      { label: 'Cash Fee', value: `Rs. ${feeDetails.feeAmount}` },
      { label: 'Approved Center', value: verifiedCenter },
      { label: 'Verified By', value: `${employee.displayName} (${employee.employeeId})` },
    ],
  }).catch(() => null);

  return {
    ...app,
    applicationStatus: AD_STATUSES.VERIFIED_PENDING_SECRETARY,
    feeDetails,
    verificationDetails,
    bannerDetails: {
      ...app.bannerDetails,
      approvedLocation: verifiedCenter,
      approvedLocationTe: verifiedCenterTe || verifiedCenter,
    },
  };
}

/**
 * Panchayat Secretary Final Action: Approve & Issue Permission Slip OR Reject with mandatory reason.
 */
export async function performAdvertisementSecretaryAction(employee, applicationId, body = {}) {
  const db = requireDb();
  const snap = await db.ref(`advertisementPermissions/applications/${applicationId}`).get();
  if (!snap.exists()) throw createHttpError(404, 'Advertisement permission application not found.');

  const app = snap.val();
  const roleKey = assertAdPanchayatAccess(employee, app);
  if (roleKey !== 'secretary') {
    throw createHttpError(403, 'Only Panchayat Secretary can grant or reject final Banner Display Permission.');
  }

  if (app.applicationStatus === AD_STATUSES.PENDING_VERIFIER) {
    throw createHttpError(
      409,
      'Verifier must collect the banner fee and complete Level-1 verification before Panchayat Secretary can act.'
    );
  }
  if (app.applicationStatus !== AD_STATUSES.VERIFIED_PENDING_SECRETARY) {
    throw createHttpError(
      409,
      `Application is already finalized (status: "${app.applicationStatus}").`
    );
  }

  const action = sanitizeText(body.action, 30);
  const remarks = sanitizeText(body.remarks, 500);
  const nowIso = new Date().toISOString();

  if (action === 'reject') {
    if (!remarks) {
      throw createHttpError(400, 'Mandatory rejection reason is required.');
    }
    const approvalDetails = {
      decision: 'rejected',
      secretaryUid: employee.uid,
      secretaryEmployeeId: employee.employeeId,
      secretaryName: employee.displayName,
      remarks,
      decidedAt: nowIso,
    };

    await Promise.all([
      db.ref(`advertisementPermissions/applications/${applicationId}`).update({
        applicationStatus: AD_STATUSES.REJECTED,
        approvalDetails,
        'timestamps/updatedAt': nowIso,
      }),
      appendAdHistory(db, {
        applicationId,
        referenceNumber: app.referenceNumber,
        action: 'SECRETARY_REJECTED',
        previousStatus: app.applicationStatus,
        newStatus: AD_STATUSES.REJECTED,
        actorId: employee.employeeId,
        actorName: employee.displayName,
        actorRole: employee.roleLabel,
        panchayatId: app.panchayatDetails?.panchayatId,
        remarks,
      }),
    ]);

    return { ...app, applicationStatus: AD_STATUSES.REJECTED, approvalDetails };
  }

  if (action === 'issue_permission') {
    const { permissionNumber, financialYear } = await generatePermissionNumber(
      db,
      app.panchayatDetails?.panchayatId
    );
    const approvedCenter = sanitizeText(
      body.approvedLocation || app.bannerDetails?.approvedLocation || app.bannerDetails?.proposedLocation,
      240
    );
    const customCenterTe = sanitizeText(body.approvedLocationTe, 240);
    const approvedCenterTe =
      customCenterTe || (await translateSingleText(approvedCenter, 'te', { mode: 'location' }));

    const approvalDetails = {
      decision: 'approved',
      secretaryUid: employee.uid,
      secretaryEmployeeId: employee.employeeId,
      secretaryName: employee.displayName,
      remarks: remarks || 'Approved and Banner Display Permission Slip issued.',
      decidedAt: nowIso,
      permissionIssuedAt: nowIso,
    };

    const enrichedApp = await enrichAppWithDbLocationTe({
      ...app,
      permissionNumber,
      financialYear,
      applicationStatus: AD_STATUSES.PERMISSION_ISSUED,
      bannerDetails: {
        ...app.bannerDetails,
        approvedLocation: approvedCenter,
        approvedLocationTe: approvedCenterTe || app.bannerDetails?.approvedLocationTe || approvedCenter,
      },
      approvalDetails,
    });

    const pdfBuffer = await generateAdPermissionSlipPdfBuffer({ application: enrichedApp });
    const fileName = `${permissionNumber.replace(/\//g, '_')}_Permission_Slip.pdf`;

    let driveFileId = null;
    let driveFolderId = null;
    let folderPath = null;
    try {
      const folderInfo = await ensureHierarchyFolders(
        {
          scopeLevel: 'village',
          districtId: app.panchayatDetails?.districtId,
          districtName: app.panchayatDetails?.districtName || app.panchayatDetails?.districtId,
          mandalId: app.panchayatDetails?.mandalId,
          mandalName: app.panchayatDetails?.mandalName || app.panchayatDetails?.mandalId,
          villageId: app.panchayatDetails?.panchayatId,
          villageName: app.panchayatDetails?.panchayatName || app.panchayatDetails?.panchayatId,
        },
        'Permission Slips'
      );

      if (!folderInfo?.categoryFolderId) {
        throw new Error('Failed to resolve destination Google Drive Permission Slips folder ID.');
      }

      const description = `Banner Permission Slip ${permissionNumber} (${app.referenceNumber})`;
      const existing = await findDuplicateInDriveFolder(
        folderInfo.drive,
        folderInfo.categoryFolderId,
        fileName
      );

      const driveFile = existing?.id
        ? await replaceFileInDrive({
            driveFileId: existing.id,
            fileName,
            mimeType: 'application/pdf',
            buffer: pdfBuffer,
            description,
          })
        : await uploadFileToDrive({
            drive: folderInfo.drive,
            folderId: folderInfo.categoryFolderId,
            fileName,
            mimeType: 'application/pdf',
            buffer: pdfBuffer,
            description,
            appProperties: {
              module: 'advertisement_permission',
              referenceNumber: app.referenceNumber,
              permissionNumber,
              visibility: 'private',
            },
          });

      driveFileId = driveFile?.id || null;
      driveFolderId = folderInfo.categoryFolderId;
      folderPath = folderInfo.folderPath || null;
    } catch (driveErr) {
      console.error('[AdvertisementDriveUpload]', driveErr?.message || driveErr);
    }

    const certificateDetails = {
      permissionNumber,
      driveFileId,
      driveFolderId,
      folderPath,
      fileName,
      mimeType: 'application/pdf',
      fileSize: pdfBuffer.length,
      issuedAt: nowIso,
    };

    const safePermLookup = permissionNumber.replace(/\//g, '_');

    await Promise.all([
      db.ref(`advertisementPermissions/applications/${applicationId}`).update({
        permissionNumber,
        financialYear,
        applicationStatus: AD_STATUSES.PERMISSION_ISSUED,
        'bannerDetails/approvedLocation': approvedCenter,
        'bannerDetails/approvedLocationTe': approvedCenterTe || approvedCenter,
        approvalDetails,
        certificateDetails,
        'timestamps/updatedAt': nowIso,
      }),
      db.ref(`certificateManagement/referenceLookup/${safePermLookup}`).set(`ADV:${applicationId}`),
      appendAdHistory(db, {
        applicationId,
        referenceNumber: app.referenceNumber,
        action: 'PERMISSION_ISSUED',
        previousStatus: app.applicationStatus,
        newStatus: AD_STATUSES.PERMISSION_ISSUED,
        actorId: employee.employeeId,
        actorName: employee.displayName,
        actorRole: employee.roleLabel,
        panchayatId: app.panchayatDetails?.panchayatId,
        remarks: `Issued GP Permission ${permissionNumber}. ${approvalDetails.remarks}`,
      }),
    ]);

    return {
      ...enrichedApp,
      certificateDetails,
    };
  }

  throw createHttpError(400, `Unsupported secretary action "${action}".`);
}

/**
 * Updates Banner Removal Date, Removal Status & Fine Details in Register (Verifier / Secretary).
 */
export async function updateAdvertisementRemovalStatus(employee, applicationId, body = {}) {
  const db = requireDb();
  const snap = await db.ref(`advertisementPermissions/applications/${applicationId}`).get();
  if (!snap.exists()) throw createHttpError(404, 'Application not found.');

  const app = snap.val();
  const roleKey = assertAdPanchayatAccess(employee, app);
  if (!['verifier', 'secretary'].includes(roleKey)) {
    throw createHttpError(403, 'Only Verifier or Panchayat Secretary can update banner removal & fine status.');
  }

  const removalStatus = sanitizeText(body.removalStatus, 40);
  if (!VALID_REMOVAL_STATUSES.has(removalStatus)) {
    throw createHttpError(400, 'Invalid banner removal status.');
  }

  const removedDate = sanitizeText(body.removedDate, 20);
  const fineAmount = Math.max(0, Number(body.fineAmount || 0) || 0);
  const fineReceiptNumber = sanitizeText(body.fineReceiptNumber, 60);
  const remarks = sanitizeText(body.remarks, 300);
  const nowIso = new Date().toISOString();

  const removalDetails = {
    removalStatus,
    removedDate,
    fineAmount: Number(fineAmount.toFixed(2)),
    fineReceiptNumber,
    remarks,
    updatedByName: employee.displayName,
    updatedByEmployeeId: employee.employeeId,
    updatedAt: nowIso,
  };

  await Promise.all([
    db.ref(`advertisementPermissions/applications/${applicationId}`).update({
      removalDetails,
      'feeDetails/fineAmount': removalDetails.fineAmount,
      'timestamps/updatedAt': nowIso,
    }),
    appendAdHistory(db, {
      applicationId,
      referenceNumber: app.referenceNumber,
      action: 'REMOVAL_REGISTER_UPDATED',
      previousStatus: app.applicationStatus,
      newStatus: app.applicationStatus,
      actorId: employee.employeeId,
      actorName: employee.displayName,
      actorRole: employee.roleLabel,
      panchayatId: app.panchayatDetails?.panchayatId,
      remarks: `Removal status: ${removalStatus}${fineAmount > 0 ? ` | Fine Rs.${fineAmount}` : ''}`,
    }),
  ]);

  return { ...app, removalDetails };
}

export async function streamAdvertisementAckPdf({ referenceNumber, mobileNumber }, res) {
  const db = requireDb();
  const refClean = sanitizeText(referenceNumber, 40).toUpperCase();
  const mobileClean = normalizeMobile(mobileNumber);

  const lookupVal = (await db.ref(`certificateManagement/referenceLookup/${refClean}`).get().catch(() => null))?.val();
  if (typeof lookupVal !== 'string' || !lookupVal.startsWith('ADV:')) {
    throw createHttpError(404, `Advertisement permission application "${refClean}" not found.`);
  }
  const appId = lookupVal.slice(4);
  const snap = await db.ref(`advertisementPermissions/applications/${appId}`).get();
  if (!snap.exists()) throw createHttpError(404, 'Application record missing.');
  const app = snap.val();

  if (normalizeMobile(app.applicantDetails?.mobileNumber) !== mobileClean) {
    throw createHttpError(403, 'Mobile number does not match this Advertisement Permission request.');
  }

  const enriched = await enrichAppWithDbLocationTe(app);
  const pdfBuffer = await generateAdApplicationAckPdfBuffer({ application: enriched });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `attachment; filename="Ad_Application_Ack_${app.referenceNumber}.pdf"`);
  return res.end(pdfBuffer);
}

export async function streamAdvertisementCashReceiptPdf(
  { referenceNumber, mobileNumber = '', employee = null },
  res
) {
  const db = requireDb();
  const refClean = sanitizeText(referenceNumber, 60).toUpperCase().replace(/\//g, '_');
  const lookupVal = (
    await db.ref(`certificateManagement/referenceLookup/${refClean}`).get().catch(() => null)
  )?.val();

  let app = null;
  if (typeof lookupVal === 'string' && lookupVal.startsWith('ADV:')) {
    const snap = await db.ref(`advertisementPermissions/applications/${lookupVal.slice(4)}`).get();
    if (snap.exists()) app = snap.val();
  } else {
    const directSnap = await db.ref(`advertisementPermissions/applications/${referenceNumber}`).get();
    if (directSnap.exists()) app = directSnap.val();
  }

  if (!app) throw createHttpError(404, `Application "${referenceNumber}" not found.`);
  if (employee) {
    assertAdPanchayatAccess(employee, app);
  } else if (normalizeMobile(app.applicantDetails?.mobileNumber) !== normalizeMobile(mobileNumber)) {
    throw createHttpError(403, 'Mobile number does not match this Advertisement Permission receipt.');
  }

  if (!app.feeDetails?.receiptNumber) {
    throw createHttpError(409, 'Cash fee receipt has not been generated by the Verifier yet.');
  }

  const enriched = await enrichAppWithDbLocationTe(app);
  const pdfBuffer = await generateAdCashReceiptPdfBuffer({ application: enriched });
  const safeName = app.feeDetails.receiptNumber.replace(/[^A-Za-z0-9_-]/g, '_');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `inline; filename="Cash_Receipt_${safeName}.pdf"`);
  return res.end(pdfBuffer);
}

export async function streamAdvertisementPermissionSlipPdf({ referenceNumber, mobileNumber = '', employee = null }, res) {
  const db = requireDb();
  const refClean = sanitizeText(referenceNumber, 60).toUpperCase().replace(/\//g, '_');
  const lookupVal = (await db.ref(`certificateManagement/referenceLookup/${refClean}`).get().catch(() => null))?.val();

  let app = null;
  if (typeof lookupVal === 'string' && lookupVal.startsWith('ADV:')) {
    const snap = await db.ref(`advertisementPermissions/applications/${lookupVal.slice(4)}`).get();
    if (snap.exists()) app = snap.val();
  } else {
    const directSnap = await db.ref(`advertisementPermissions/applications/${referenceNumber}`).get();
    if (directSnap.exists()) app = directSnap.val();
  }

  if (!app) throw createHttpError(404, `Permission record "${referenceNumber}" not found.`);
  if (employee) {
    assertAdPanchayatAccess(employee, app);
  } else {
    const mobileClean = normalizeMobile(mobileNumber);
    if (normalizeMobile(app.applicantDetails?.mobileNumber) !== mobileClean) {
      throw createHttpError(403, 'Mobile number does not match this Advertisement Permission.');
    }
  }

  if (app.applicationStatus !== AD_STATUSES.PERMISSION_ISSUED) {
    throw createHttpError(409, 'Banner Display Permission Slip is available only after Panchayat Secretary approval.');
  }

  const enriched = await enrichAppWithDbLocationTe(app);
  const hasSavedTeluguLocation =
    /[\u0C00-\u0C7F]/.test(String(app.panchayatDetails?.panchayatNameTe || '')) &&
    app.panchayatDetails?.panchayatNameTe === enriched.panchayatDetails?.panchayatNameTe;

  const fileName = app.certificateDetails?.fileName || `${(app.permissionNumber || app.referenceNumber).replace(/\//g, '_')}_Permission_Slip.pdf`;

  if (app.certificateDetails?.driveFileId && hasSavedTeluguLocation) {
    try {
      getAuthorizedDriveClient();
      return await streamFileFromDrive(app.certificateDetails.driveFileId, res, {
        fileName,
        mimeType: 'application/pdf',
        inline: true,
      });
    } catch {
      // Fallback cleanly to generating on-the-fly below
    }
  }

  const pdfBuffer = await generateAdPermissionSlipPdfBuffer({ application: enriched });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
  return res.end(pdfBuffer);
}

export async function streamAdvertisementRegisterPdf(employee, filters = {}, res) {
  const result = await listAdvertisementApplicationsForEmployee(employee, filters);
  let firstPanchayat = result.items[0]?.panchayatDetails || null;
  if (!firstPanchayat) {
    const empVillage = employee.villageId || employee.panchayatId;
    try {
      const h = await resolveFirebaseLocationHierarchy({
        scopeLevel: 'village',
        districtId: employee.districtId,
        mandalId: employee.mandalId,
        villageId: empVillage,
      });
      firstPanchayat = {
        panchayatName: h.villageName,
        panchayatNameTe: h.villageNameTe || h.villageName,
        mandalName: h.mandalName,
        mandalNameTe: h.mandalNameTe || h.mandalName,
        districtName: h.districtName,
        districtNameTe: h.districtNameTe || h.districtName,
      };
    } catch {
      firstPanchayat = {
        panchayatName: empVillage || 'Gram Panchayat',
        mandalName: employee.mandalId || 'Mandal',
        districtName: employee.districtId || 'District',
      };
    }
  }

  const monthFilter = sanitizeText(filters.month, 10);
  const monthLabel = monthFilter
    ? new Date(`${monthFilter}-01`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
    : 'All Months';

  const summary = {
    totalPermissions: result.items.filter((i) => i.applicationStatus === AD_STATUSES.PERMISSION_ISSUED).length,
    totalFeeCollected: result.items.reduce((s, i) => s + Number(i.feeDetails?.feeAmount || 0), 0),
    totalFineCollected: result.items.reduce((s, i) => s + Number(i.removalDetails?.fineAmount || 0), 0),
  };
  summary.totalDeposit = Number((summary.totalFeeCollected + summary.totalFineCollected).toFixed(2));

  const pdfBuffer = await generateAdRegisterPdfBuffer({
    items: result.items,
    panchayatDetails: firstPanchayat,
    financialYear: `${getFinancialYearLabel(new Date()).replace('-', ' - 20')}`,
    monthLabel,
    summary,
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `attachment; filename="Banner_Permission_Register_${monthFilter || 'All'}.pdf"`);
  return res.end(pdfBuffer);
}
