import crypto from 'node:crypto';
import { getFirebaseAdmin } from '../config/firebaseAdmin.js';
import { getRoleDefinition, normalizeRoleKey } from '../config/roles.js';
import { resolveFirebaseLocationHierarchy } from './rtdbLocationResolver.js';
import {
  ensureCertificateApplicationFolder,
  getAuthorizedDriveClient,
  streamFileFromDrive,
  uploadFileToDrive,
} from './googleDriveService.js';
import {
  generateAcknowledgementPdfBuffer,
  generateCertificatePdfBuffer,
} from './certificatePdfService.js';
import { notifyPanchayatEmployeesByRole } from './mailService.js';

export const CERT_STATUSES = {
  PENDING_VERIFIER: 'pending_verifier',
  UNDER_VERIFICATION: 'under_verification',
  ADDITIONAL_DOCS_REQUIRED: 'additional_docs_required',
  VERIFIED_PENDING_SECRETARY: 'verified_pending_secretary',
  APPROVED: 'approved',
  CERTIFICATE_ISSUED: 'certificate_issued',
  REJECTED: 'rejected',
};

const ALLOWED_CERT_DOC_MIME = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const ALLOWED_CERT_DOC_EXT = /\.(pdf|jpg|jpeg|png|webp)$/i;
const MAX_CERT_DOC_BYTES = 10 * 1024 * 1024;

const DEFAULT_CERTIFICATE_TYPES = {
  cert_residence: {
    typeId: 'cert_residence',
    name: 'Residence / Domicile Verification Certificate',
    category: 'Residency & Local Verification',
    description:
      'Verification of current residential address and duration of stay within the Gram Panchayat jurisdiction.',
    eligibility: [
      'Citizen ordinarily residing within the concerned Gram Panchayat jurisdiction.',
      'Valid identity proof and local residential address proof required.',
    ],
    requiredDocuments: [
      'Aadhaar Card / Voter ID (masked or copy for verification)',
      'Electricity Bill / House Tax Receipt / Ration Card showing Panchayat address',
      'Signed Self-Declaration of Residence',
    ],
    instructions: [
      'Select your exact District, Mandal, and Gram Panchayat.',
      'Upload clear PDF or JPEG/PNG scans (max 10 MB per file).',
      'Save your Reference Number to track Level-1 Verifier and Level-2 Panchayat Secretary status.',
    ],
    processingDays: 7,
    validityNote: '1 Year from issue date (subject to Grama Sachivalayam norms)',
    extraFields: [
      { key: 'yearsOfStay', label: 'Duration of Stay in Village (Years)', type: 'number', required: true },
      { key: 'purpose', label: 'Purpose of Certificate', type: 'text', required: true },
    ],
    status: 'active',
  },
  cert_birth_record: {
    typeId: 'cert_birth_record',
    name: 'Gram Panchayat Birth Record Verification',
    category: 'Civil Registry',
    description:
      'Application for Panchayat-level birth event verification and extract reference for births occurring in the village.',
    eligibility: [
      'Parents or legal guardian of the child born within the Gram Panchayat limits.',
    ],
    requiredDocuments: [
      'Hospital Discharge Summary / ANM Birth Intimation Slip',
      'Parents Aadhaar / Identity Proof',
      'Local Address Proof',
    ],
    instructions: [
      'Provide accurate Child Name, Date of Birth, and Hospital / Place of Birth.',
      'Attach birth intimation or medical discharge document for Level-1 verification.',
    ],
    processingDays: 7,
    validityNote: 'Permanent civil record reference (statutory certificate subject to Registrar authorization)',
    extraFields: [
      { key: 'placeOfBirth', label: 'Place of Birth / Hospital Name', type: 'text', required: true },
      { key: 'motherName', label: "Mother's Full Name", type: 'text', required: true },
    ],
    status: 'active',
  },
  cert_death_record: {
    typeId: 'cert_death_record',
    name: 'Gram Panchayat Death Record Verification',
    category: 'Civil Registry',
    description:
      'Application for village-level death record verification for events occurring within the Gram Panchayat jurisdiction.',
    eligibility: [
      'Immediate family member / next of kin of the deceased residing in the Gram Panchayat.',
    ],
    requiredDocuments: [
      'Medical Certificate of Cause of Death / Panchayat Intimation',
      'Deceased & Applicant Identity Proof',
      'Panchayat Address Proof',
    ],
    instructions: [
      'Mention exact date and place of demise in additional details.',
      'Ensure supporting hospital or burial/cremation acknowledgment is legible.',
    ],
    processingDays: 7,
    validityNote: 'Permanent civil record reference',
    extraFields: [
      { key: 'deceasedName', label: 'Deceased Full Name', type: 'text', required: true },
      { key: 'dateOfDeath', label: 'Date of Death', type: 'date', required: true },
      { key: 'placeOfDeath', label: 'Place of Death', type: 'text', required: true },
    ],
    status: 'active',
  },
  cert_income_local: {
    typeId: 'cert_income_local',
    name: 'Panchayat Income & Livelihood Verification',
    category: 'Welfare & Income',
    description:
      'Preliminary Gram Panchayat household occupation and annual income verification for local welfare reference.',
    eligibility: [
      'Permanent household member within the Gram Panchayat limits.',
    ],
    requiredDocuments: [
      'Applicant Aadhaar / Household Ration Card',
      'Occupation / Wage / Agricultural Income Supporting Document',
    ],
    instructions: [
      'Declare accurate household occupation and annual family income.',
      'Note: Formal statutory Income Certificates remain subject to Tehsildar/Revenue authorization.',
    ],
    processingDays: 7,
    validityNote: '6 Months / Current Financial Year',
    extraFields: [
      { key: 'occupation', label: 'Primary Occupation', type: 'text', required: true },
      { key: 'declaredAnnualIncome', label: 'Declared Annual Family Income (INR)', type: 'number', required: true },
    ],
    status: 'active',
  },
  cert_nativity_community: {
    typeId: 'cert_nativity_community',
    name: 'Village Nativity & Community Verification Reference',
    category: 'Community & Education',
    description:
      'Gram Panchayat verification of local nativity and family community background for preliminary educational/welfare verification.',
    eligibility: [
      'Resident belonging to the Gram Panchayat seeking local nativity verification.',
    ],
    requiredDocuments: [
      'School Study / Bonafide Certificate OR Ration Card',
      'Identity & Address Proof',
    ],
    instructions: [
      'Provide native habitation/ward details and educational/official purpose.',
    ],
    processingDays: 7,
    validityNote: 'As per Grama Sachivalayam verification norms',
    extraFields: [
      { key: 'nativePlace', label: 'Native Village / Habitation', type: 'text', required: true },
      { key: 'purpose', label: 'Purpose of Verification', type: 'text', required: true },
    ],
    status: 'active',
  },
  cert_panchayat_noc: {
    typeId: 'cert_panchayat_noc',
    name: 'Gram Panchayat No Objection Certificate (NOC)',
    category: 'Civic & Infrastructure',
    description:
      'Application for Gram Panchayat No Objection verification for electricity connection, drinking water tap, or minor local utility.',
    eligibility: [
      'Property owner / taxpayer or authorized occupant in the Gram Panchayat.',
    ],
    requiredDocuments: [
      'House Tax Paid Receipt / Property Ownership Proof',
      'Applicant ID Proof',
      'Site / Utility Requirement Sketch or Application Letter',
    ],
    instructions: [
      'Mention Assessment Number and specific utility purpose (Water / Electricity / Civic).',
    ],
    processingDays: 10,
    validityNote: '6 Months for utility connection submission',
    extraFields: [
      { key: 'taxAssessmentNo', label: 'House Tax / Assessment Number', type: 'text', required: true },
      { key: 'nocPurpose', label: 'Utility / NOC Purpose', type: 'text', required: true },
    ],
    status: 'active',
  },
};

const DEFAULT_SETTINGS = {
  issuingAuthorityPrefix: 'Gram Panchayat Office',
  disclaimerText:
    'Generated via Mana Ooru (VMS-AP) Citizen Certificate System after Verifier Level-1 check and Panchayat Secretary Level-2 approval. Statutory acceptance remains subject to authorized official endorsement.',
  defaultProcessingDays: 7,
  maxFileSizeMb: 10,
};

function sanitizeText(val, maxLen = 400) {
  return String(val ?? '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

function normalizeMobile(val) {
  const digits = String(val || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

/**
 * Extracts clean 2-letter uppercase location code:
 * - Single word ("Gopalapuram", "Vadalakunta") -> "GO", "VA"
 * - Two or more words ("East Godavari", "Sri Sathya Sai") -> first letters of first two words -> "EG", "SS"
 */
function buildLocationTwoLetters(name) {
  const words = String(name || '')
    .trim()
    .replace(/[^a-zA-Z\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  const clean = (words[0] || 'AP').toUpperCase();
  return clean.slice(0, 2).padEnd(2, 'X');
}

function getIstDateYyMmDd(dateObj = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(dateObj);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}${map.month}${map.day}`;
}

/**
 * Generates atomic sequential Application / Reference Numbers in exact format:
 * `{PREFIX}{DD}{MM}{VV}{YY}{MM}{DD}{01}` (e.g. SREGGOVA26121601)
 */
async function generateStructuredAppNumber(
  db,
  { prefix = 'SR', districtName = 'AP', mandalName = 'MN', villageName = 'VL' }
) {
  const cleanPrefix = String(prefix || 'SR').toUpperCase().slice(0, 2);
  const dd = buildLocationTwoLetters(districtName);
  const mm = buildLocationTwoLetters(mandalName);
  const vv = buildLocationTwoLetters(villageName);
  const yymmdd = getIstDateYyMmDd();
  const base = `${cleanPrefix}${dd}${mm}${vv}${yymmdd}`;

  const counterRef = db.ref(`certificateManagement/dailyCounters/${base}`);
  const tx = await counterRef.transaction((curr) => Number(curr || 0) + 1);
  const seq = Number(tx.snapshot.val() || 1);
  return `${base}${String(seq).padStart(2, '0')}`;
}

function generateCertificateNumber(panchayatId = 'AP') {
  const year = new Date().getFullYear();
  const code = String(panchayatId)
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 6) || 'GP';
  const seq = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `AP-PR-${code}-${year}-${seq}`;
}

function validateCertificateUploadFiles(files = []) {
  if (!Array.isArray(files) || files.length === 0) {
    throw createHttpError(400, 'Please attach at least one supporting document (PDF, JPG, PNG, or WebP).');
  }
  if (files.length > 8) {
    throw createHttpError(400, 'Maximum 8 supporting documents can be uploaded at a time.');
  }
  files.forEach((f) => {
    if (!ALLOWED_CERT_DOC_EXT.test(f.originalname || '') || !ALLOWED_CERT_DOC_MIME.has(f.mimetype)) {
      throw createHttpError(
        400,
        `Unsupported document "${f.originalname}". Only PDF, JPEG, PNG, and WebP files are permitted.`
      );
    }
    if (!f.size || f.size > MAX_CERT_DOC_BYTES) {
      throw createHttpError(
        400,
        `Document "${f.originalname}" exceeds the 10 MB limit or is empty.`
      );
    }
  });
}

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function requireDb() {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) {
    throw createHttpError(503, `Firebase Admin SDK unavailable: ${error}`);
  }
  return db;
}

async function ensureCertificateBootstrap(db) {
  const typesRef = db.ref('certificateManagement/certificateTypes');
  const settingsRef = db.ref('certificateManagement/certificateSettings');
  const [typesSnap, settingsSnap] = await Promise.all([typesRef.get(), settingsRef.get()]);

  if (!typesSnap.exists()) {
    const nowIso = new Date().toISOString();
    const seeded = {};
    Object.entries(DEFAULT_CERTIFICATE_TYPES).forEach(([k, v]) => {
      seeded[k] = { ...v, updatedAt: nowIso };
    });
    await typesRef.set(seeded);
  }

  if (!settingsSnap.exists()) {
    await settingsRef.set({
      ...DEFAULT_SETTINGS,
      updatedAt: new Date().toISOString(),
    });
  }
}

async function appendApplicationHistory(
  db,
  {
    applicationId,
    referenceNumber,
    action,
    previousStatus,
    newStatus,
    actorType = 'employee',
    employee = null,
    actorName = 'Citizen',
    panchayatId,
    remarks = '',
  }
) {
  const historyId = `hist_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`;
  const entry = {
    historyId,
    applicationId,
    referenceNumber,
    action,
    previousStatus: previousStatus || null,
    newStatus,
    actorType,
    employeeId: employee?.employeeId || null,
    employeeRole: employee?.roleLabel || employee?.role || (actorType === 'citizen' ? 'Citizen' : null),
    actorName: employee?.displayName || actorName || 'System',
    panchayatId: panchayatId || null,
    timestamp: new Date().toISOString(),
    remarks: sanitizeText(remarks, 600),
  };
  await db.ref(`certificateManagement/applicationHistory/${applicationId}/${historyId}`).set(entry);
  return entry;
}

async function pushCitizenNotification(
  db,
  { referenceNumber, applicationId, event, title, message, status }
) {
  const notifId = `cn_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`;
  const entry = {
    notifId,
    referenceNumber,
    applicationId,
    event,
    title,
    message,
    status,
    timestamp: new Date().toISOString(),
  };
  await db.ref(`certificateManagement/citizenNotifications/${referenceNumber}/${notifId}`).set(entry);
  return entry;
}

/**
 * Looks up active Level-1 Verifier and Level-2 Secretary assigned to the exact Gram Panchayat.
 */
async function resolvePanchayatAssignedOfficers(db, { districtId, mandalId, panchayatId }) {
  const empSnap = await db.ref('employees').get().catch(() => null);
  if (!empSnap?.exists()) {
    return { assignedVerifier: null, assignedSecretary: null };
  }

  let assignedVerifier = null;
  let assignedSecretary = null;

  Object.values(empSnap.val()).forEach((emp) => {
    if (!emp || String(emp.status).toLowerCase() !== 'active') return;
    if (String(emp.officeStatus || 'posted').toLowerCase() === 'relieved') return;
    const empVillage = emp.villageId || emp.panchayatId;
    if (emp.districtId !== districtId || emp.mandalId !== mandalId || empVillage !== panchayatId) {
      return;
    }
    const normRole = normalizeRoleKey(emp.role);
    if (normRole === 'verifier' && !assignedVerifier) {
      assignedVerifier = {
        uid: emp.uid,
        employeeId: emp.employeeId || null,
        name: emp.displayName || emp.email,
      };
    } else if (normRole === 'secretary' && !assignedSecretary) {
      assignedSecretary = {
        uid: emp.uid,
        employeeId: emp.employeeId || null,
        name: emp.displayName || emp.email,
      };
    }
  });

  return { assignedVerifier, assignedSecretary };
}

function assertPanchayatEmployeeAccess(employee, application) {
  const roleKey = normalizeRoleKey(employee?.role);
  if (!['computer_operator', 'verifier', 'secretary'].includes(roleKey)) {
    throw createHttpError(
      403,
      `Role "${employee?.roleLabel || employee?.role}" has no permission in Certificate management workflows.`
    );
  }
  if (String(employee?.officeStatus || 'posted').toLowerCase() === 'relieved') {
    throw createHttpError(403, 'Relieved employees must be posted to an active Panchayat office.');
  }

  const empVillage = employee?.villageId || employee?.panchayatId;
  const p = application?.panchayatDetails || {};

  if (
    !employee?.districtId ||
    !employee?.mandalId ||
    !empVillage ||
    employee.districtId !== p.districtId ||
    employee.mandalId !== p.mandalId ||
    empVillage !== p.panchayatId
  ) {
    throw createHttpError(
      403,
      'Panchayat-level access denied: You may only access certificate applications belonging to your assigned Gram Panchayat.'
    );
  }
  return roleKey;
}

/* ========================= PUBLIC ENDPOINTS SERVICE ========================= */

function toStringArray(v) {
  if (Array.isArray(v)) return v.map((s) => sanitizeText(s, 300)).filter(Boolean);
  if (typeof v === 'string') return v.split(/\r?\n/).map((s) => sanitizeText(s, 300)).filter(Boolean);
  return [];
}

function normalizeCertificateTypeRecord(t) {
  if (!t || typeof t !== 'object') return null;
  return {
    ...t,
    eligibility: toStringArray(t.eligibility),
    requiredDocuments: toStringArray(t.requiredDocuments),
    instructions: toStringArray(t.instructions),
    extraFields: Array.isArray(t.extraFields) ? t.extraFields : [],
  };
}

export async function getCertificateCatalogPublic() {
  const db = requireDb();
  await ensureCertificateBootstrap(db);

  const [typesSnap, settingsSnap, servicesSnap] = await Promise.all([
    db.ref('certificateManagement/certificateTypes').get(),
    db.ref('certificateManagement/certificateSettings').get(),
    db.ref('publicServices').get().catch(() => null),
  ]);

  const allTypes = typesSnap.exists()
    ? Object.values(typesSnap.val()).map(normalizeCertificateTypeRecord).filter(Boolean)
    : [];
  const activeTypes = allTypes
    .filter((t) => String(t.status || 'active').toLowerCase() === 'active')
    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));

  const allPublicServices = servicesSnap?.exists()
    ? Object.values(servicesSnap.val()).filter(
        (s) =>
          s &&
          ['published', 'approved', 'active'].includes(String(s.status || '').toLowerCase()) &&
          String(s.visibility || 'public').toLowerCase() === 'public'
      )
    : [];

  return {
    types: activeTypes,
    services: allPublicServices,
    settings: settingsSnap.exists() ? settingsSnap.val() : DEFAULT_SETTINGS,
  };
}

export async function createPublicServiceRequest(payload = {}) {
  const db = requireDb();
  await ensureCertificateBootstrap(db);

  const certificateTypeId = sanitizeText(payload.certificateTypeId, 80);
  const fullName = sanitizeText(payload.fullName, 140);
  const guardianRelation = sanitizeText(payload.guardianRelation, 32);
  const guardianName = sanitizeText(payload.guardianName, 140);
  const aadhaarNumber = String(payload.aadhaarNumber || '').replace(/\D/g, '');
  const mobileNumber = normalizeMobile(payload.mobileNumber);
  const email = sanitizeText(payload.email, 140).toLowerCase();
  const address = sanitizeText(payload.address, 400);
  const ward = sanitizeText(payload.ward, 60);
  const notes = sanitizeText(payload.notes || payload.purpose, 400);
  const districtId = sanitizeText(payload.districtId, 120);
  const mandalId = sanitizeText(payload.mandalId, 120);
  const panchayatId = sanitizeText(payload.panchayatId, 120);

  if (!certificateTypeId) throw createHttpError(400, 'Please select a requested certificate or service.');
  if (fullName.length < 2) throw createHttpError(400, 'Citizen full name is required.');
  if (!guardianRelation) throw createHttpError(400, 'Please select Father / Husband / Guardian relation.');
  if (guardianName.length < 2) {
    throw createHttpError(400, 'Father / Husband / Guardian name is mandatory.');
  }
  if (!/^\d{12}$/.test(aadhaarNumber)) {
    throw createHttpError(400, 'Valid 12-digit Aadhaar Number is mandatory.');
  }
  if (!/^[6-9]\d{9}$/.test(mobileNumber)) {
    throw createHttpError(400, 'Valid 10-digit Indian Mobile Number is mandatory.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw createHttpError(400, 'Valid Email ID is mandatory.');
  }
  if (!districtId || !mandalId || !panchayatId) {
    throw createHttpError(400, 'District, Mandal, and Gram Panchayat selection is mandatory.');
  }

  let certType = null;
  const typeSnap = await db.ref(`certificateManagement/certificateTypes/${certificateTypeId}`).get();
  if (typeSnap.exists() && String(typeSnap.val()?.status).toLowerCase() === 'active') {
    certType = typeSnap.val();
  } else {
    // Also support publicServices IDs raised from the unified Service Request catalog
    const svcSnap = await db.ref(`publicServices/${certificateTypeId}`).get().catch(() => null);
    if (svcSnap?.exists()) {
      const s = svcSnap.val();
      certType = {
        typeId: s.serviceId || s.recordId || certificateTypeId,
        name: s.serviceName || s.title,
        category: s.category || 'Citizen Service',
      };
    }
  }
  if (!certType) {
    throw createHttpError(404, 'Requested certificate or citizen service is not active.');
  }

  const hierarchy = await resolveFirebaseLocationHierarchy({
    scopeLevel: 'village',
    districtId,
    mandalId,
    villageId: panchayatId,
  });

  const requestId = `SR_${Date.now()}_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const serviceRequestNumber = await generateStructuredAppNumber(db, {
    prefix: 'SR',
    districtName: hierarchy.districtName,
    mandalName: hierarchy.mandalName,
    villageName: hierarchy.villageName,
  });
  const nowIso = new Date().toISOString();

  const reqRecord = {
    requestId,
    serviceRequestNumber,
    panchayatId,
    districtId: hierarchy.districtId,
    mandalId: hierarchy.mandalId,
    certificateType: {
      typeId: certType.typeId,
      name: certType.name,
      category: certType.category,
    },
    citizenDetails: {
      fullName,
      guardianRelation,
      guardianName,
      aadhaarNumber,
      aadhaarMasked: `XXXX-XXXX-${aadhaarNumber.slice(-4)}`,
      mobileNumber,
      email,
      address,
      ward,
      notes,
    },
    panchayatDetails: {
      stateId: 'andhra_pradesh',
      districtId: hierarchy.districtId,
      districtName: hierarchy.districtName,
      mandalId: hierarchy.mandalId,
      mandalName: hierarchy.mandalName,
      panchayatId,
      panchayatName: hierarchy.villageName,
      villageId: hierarchy.villageId,
    },
    status: 'requested',
    linkedApplicationId: null,
    linkedReferenceNumber: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await Promise.all([
    db.ref(`certificateManagement/serviceRequests/${requestId}`).set(reqRecord),
    db.ref(`certificateManagement/referenceLookup/${serviceRequestNumber}`).set(`SR:${requestId}`),
    pushCitizenNotification(db, {
      referenceNumber: serviceRequestNumber,
      applicationId: requestId,
      event: 'service_request_raised',
      title: 'Citizen Service Request Raised',
      message: `Your Service Request (${serviceRequestNumber}) for ${certType.name} has been registered at ${hierarchy.villageName} Grama Sachivalayam. Please carry your original supporting documents so Computer Operator / Verifier can enter your official certificate application.`,
      status: 'requested',
    }),
  ]);

  return reqRecord;
}

export async function listEmployeeServiceRequests(employee) {
  const db = requireDb();
  const roleKey = normalizeRoleKey(employee?.role);
  if (!['computer_operator', 'verifier', 'secretary', 'super_admin'].includes(roleKey)) {
    throw createHttpError(403, 'Service requests access restricted to authorized Grama Sachivalayam staff.');
  }
  const snap = await db.ref('certificateManagement/serviceRequests').get();
  if (!snap.exists()) return [];

  const empVillage = employee?.villageId || employee?.panchayatId;
  return Object.values(snap.val())
    .filter((sr) => {
      if (!sr) return false;
      if (roleKey === 'super_admin') return true;
      const p = sr.panchayatDetails || {};
      return (
        p.districtId === employee.districtId &&
        p.mandalId === employee.mandalId &&
        p.panchayatId === empVillage
      );
    })
    .sort((a, b) => Date.parse(b.updatedAt || b.createdAt || 0) - Date.parse(a.updatedAt || a.createdAt || 0));
}

export async function submitEmployeeCertificateApplication(employee, { payload, files = [] }) {
  const roleKey = normalizeRoleKey(employee?.role);
  if (!['computer_operator', 'verifier'].includes(roleKey)) {
    throw createHttpError(
      403,
      'Only Computer Operator or Verifier / Gumastha Level-1 may enter and submit Certificate Applications.'
    );
  }
  if (String(employee?.officeStatus || 'posted').toLowerCase() === 'relieved') {
    throw createHttpError(403, 'Relieved employees must be posted to an active Gram Panchayat first.');
  }

  const empVillage = employee?.villageId || employee?.panchayatId;
  if (!employee?.districtId || !employee?.mandalId || !empVillage) {
    throw createHttpError(403, 'Your District, Mandal, and Gram Panchayat assignment is missing.');
  }

  // Enforce employee's assigned Panchayat
  const targetPayload = {
    ...payload,
    districtId: employee.districtId,
    mandalId: employee.mandalId,
    panchayatId: empVillage,
  };

  return submitCitizenCertificateApplication({
    payload: targetPayload,
    files,
    enteredByEmployee: employee,
  });
}

export async function submitCitizenCertificateApplication({ payload, files = [], enteredByEmployee = null }) {
  const db = requireDb();
  await ensureCertificateBootstrap(db);

  // Verify Google Drive is authorized BEFORE creating incomplete application records
  getAuthorizedDriveClient();
  validateCertificateUploadFiles(files);

  const certificateTypeId = sanitizeText(payload.certificateTypeId, 80);
  const fullName = sanitizeText(payload.fullName, 140);
  const guardianName = sanitizeText(payload.guardianName, 140);
  const guardianRelation = sanitizeText(payload.guardianRelation || 'Father', 32);
  const dateOfBirth = sanitizeText(payload.dateOfBirth, 30);
  const gender = sanitizeText(payload.gender, 30);
  const mobileNumber = normalizeMobile(payload.mobileNumber);
  const email = sanitizeText(payload.email, 140);
  const address = sanitizeText(payload.address, 400);
  const ward = sanitizeText(payload.ward, 60);
  const districtId = sanitizeText(payload.districtId, 120);
  const mandalId = sanitizeText(payload.mandalId, 120);
  const panchayatId = sanitizeText(payload.panchayatId, 120);

  if (!certificateTypeId) throw createHttpError(400, 'Please select a certificate category.');
  if (fullName.length < 2) throw createHttpError(400, 'Applicant full name is required.');
  if (!/^[6-9]\d{9}$/.test(mobileNumber)) {
    throw createHttpError(400, 'Please provide a valid 10-digit Indian mobile number.');
  }
  if (address.length < 5) throw createHttpError(400, 'Complete residential address is required.');
  if (!districtId || !mandalId || !panchayatId) {
    throw createHttpError(400, 'District, Mandal, and Gram Panchayat selection is mandatory.');
  }

  // Load verified certificate type
  const typeSnap = await db.ref(`certificateManagement/certificateTypes/${certificateTypeId}`).get();
  if (!typeSnap.exists() || String(typeSnap.val()?.status).toLowerCase() !== 'active') {
    throw createHttpError(404, 'Selected certificate category is not active or does not exist.');
  }
  const certType = typeSnap.val();

  // Verify Andhra Pradesh -> District -> Mandal -> Gram Panchayat hierarchy
  const hierarchy = await resolveFirebaseLocationHierarchy({
    scopeLevel: 'village',
    districtId,
    mandalId,
    villageId: panchayatId,
  });

  // Duplicate active application check (same mobile + same certificate type + same panchayat still in-progress)
  let candidates = [];
  const existingAppsSnap = await db
    .ref('certificateManagement/applications')
    .orderByChild('panchayatId')
    .equalTo(panchayatId)
    .get()
    .catch(async () => {
      const fullSnap = await db.ref('certificateManagement/applications').get().catch(() => null);
      return fullSnap;
    });

  if (existingAppsSnap?.exists()) {
    candidates = Object.values(existingAppsSnap.val()).filter(
      (app) => app && (app.panchayatId === panchayatId || app.panchayatDetails?.panchayatId === panchayatId)
    );
  }

  if (candidates.length > 0) {
    const duplicate = candidates.find((app) => {
      const inProgress = ![CERT_STATUSES.CERTIFICATE_ISSUED, CERT_STATUSES.REJECTED].includes(
        app.applicationStatus
      );
      return (
        inProgress &&
        app.certificateType?.typeId === certificateTypeId &&
        app.applicantDetails?.mobileNumber === mobileNumber &&
        String(app.applicantDetails?.fullName || '').toLowerCase() === fullName.toLowerCase()
      );
    });
    if (duplicate) {
      throw createHttpError(
        409,
        `An active "${certType.name}" application (${duplicate.referenceNumber}) for ${fullName} is already in progress. Use Track Application to view or update it.`
      );
    }
  }

  let parsedExtra = {};
  if (payload.extraDetails) {
    try {
      parsedExtra =
        typeof payload.extraDetails === 'string'
          ? JSON.parse(payload.extraDetails)
          : payload.extraDetails;
    } catch {
      parsedExtra = {};
    }
  }
  const cleanExtra = {};
  Object.entries(parsedExtra || {}).forEach(([k, v]) => {
    const cleanVal = sanitizeText(v, 250);
    if (cleanVal) cleanExtra[sanitizeText(k, 60)] = cleanVal;
  });

  let documentLabels = [];
  if (payload.documentLabels) {
    try {
      documentLabels =
        typeof payload.documentLabels === 'string'
          ? JSON.parse(payload.documentLabels)
          : payload.documentLabels;
    } catch {
      documentLabels = [];
    }
  }

  const applicationId = `CERTAPP_${Date.now()}_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const referenceNumber = await generateStructuredAppNumber(db, {
    prefix: 'CA',
    districtName: hierarchy.districtName,
    mandalName: hierarchy.mandalName,
    villageName: hierarchy.villageName,
  });
  const nowIso = new Date().toISOString();

  // Create Drive folder: VMS-AP / District / Mandal / Gram Panchayat / Application ID
  const folderInfo = await ensureCertificateApplicationFolder({
    districtId: hierarchy.districtId,
    districtName: hierarchy.districtName,
    mandalId: hierarchy.mandalId,
    mandalName: hierarchy.mandalName,
    panchayatId,
    panchayatName: hierarchy.villageName,
    applicationId,
  });

  // Upload all supporting documents into Google Drive
  const uploadedDocuments = {};
  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const docId = `DOC_${Date.now()}_${i + 1}_${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const docLabel = sanitizeText(documentLabels[i] || `Supporting Document ${i + 1}`, 100);
    const driveRes = await uploadFileToDrive({
      drive: folderInfo.drive,
      folderId: folderInfo.targetFolderId,
      fileName: `${referenceNumber}_${file.originalname}`,
      mimeType: file.mimetype,
      buffer: file.buffer,
      description: `VMS-AP Certificate Application ${referenceNumber} (${docLabel})`,
    });

    uploadedDocuments[docId] = {
      docId,
      documentLabel: docLabel,
      fileName: file.originalname,
      mimeType: file.mimetype,
      fileSize: file.size,
      driveFileId: driveRes.id,
      driveFolderId: folderInfo.targetFolderId,
      folderPath: folderInfo.folderPath,
      submissionPhase: 'initial',
      uploadedAt: nowIso,
    };
  }

  const { assignedVerifier, assignedSecretary } = await resolvePanchayatAssignedOfficers(db, {
    districtId: hierarchy.districtId,
    mandalId: hierarchy.mandalId,
    panchayatId,
  });

  const serviceRequestId = sanitizeText(payload.serviceRequestId, 80);

  const record = {
    applicationId,
    referenceNumber,
    serviceRequestId: serviceRequestId || null,
    panchayatId, // top-level indexed helper for fast RTDB query
    districtId: hierarchy.districtId,
    mandalId: hierarchy.mandalId,
    certificateType: {
      typeId: certType.typeId,
      name: certType.name,
      category: certType.category,
      validityNote: certType.validityNote || null,
      processingDays: Number(certType.processingDays || 7),
    },
    applicantDetails: {
      fullName,
      guardianName,
      guardianRelation,
      dateOfBirth,
      gender,
      mobileNumber,
      email,
      address,
      ward,
      extraDetails: cleanExtra,
    },
    panchayatDetails: {
      stateId: 'andhra_pradesh',
      districtId: hierarchy.districtId,
      districtName: hierarchy.districtName,
      mandalId: hierarchy.mandalId,
      mandalName: hierarchy.mandalName,
      panchayatId,
      panchayatName: hierarchy.villageName,
      villageId: hierarchy.villageId,
    },
    enteredBy: enteredByEmployee
      ? {
          uid: enteredByEmployee.uid,
          employeeId: enteredByEmployee.employeeId || null,
          name: enteredByEmployee.displayName || enteredByEmployee.email,
          role: enteredByEmployee.roleLabel || enteredByEmployee.role,
        }
      : null,
    driveFolderId: folderInfo.targetFolderId,
    driveFolderPath: folderInfo.folderPath,
    uploadedDocuments,
    applicationStatus: CERT_STATUSES.PENDING_VERIFIER,
    assignedVerifier,
    assignedSecretary,
    verificationDetails: null,
    approvalDetails: null,
    certificateDetails: null,
    timestamps: {
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  };

  const writeOps = [
    db.ref(`certificateManagement/applications/${applicationId}`).set(record),
    db.ref(`certificateManagement/referenceLookup/${referenceNumber}`).set(applicationId),
  ];

  if (serviceRequestId) {
    writeOps.push(
      db.ref(`certificateManagement/serviceRequests/${serviceRequestId}`).update({
        status: 'application_entered',
        linkedApplicationId: applicationId,
        linkedReferenceNumber: referenceNumber,
        updatedAt: nowIso,
      })
    );
  }

  await Promise.all(writeOps);

  const actorDesc = enteredByEmployee
    ? `${enteredByEmployee.displayName} (${enteredByEmployee.roleLabel}, ID: ${enteredByEmployee.employeeId})`
    : fullName;

  await Promise.all([
    appendApplicationHistory(db, {
      applicationId,
      referenceNumber,
      action: enteredByEmployee ? 'OPERATOR_ENTERED_APPLICATION' : 'APPLICATION_SUBMITTED',
      previousStatus: serviceRequestId ? 'service_requested' : null,
      newStatus: CERT_STATUSES.PENDING_VERIFIER,
      actorType: enteredByEmployee ? 'employee' : 'citizen',
      employee: enteredByEmployee,
      actorName: actorDesc,
      panchayatId,
      remarks: `${enteredByEmployee ? `Entered by ${actorDesc}` : 'Submitted by Citizen'} for ${certType.name} with ${files.length} document(s). Routed to Level-1 Verifier.`,
    }),
    pushCitizenNotification(db, {
      referenceNumber,
      applicationId,
      event: 'application_submitted',
      title: 'Certificate Application Entered & Sent to Verifier',
      message: `Application (${referenceNumber}) for ${certType.name} entered at ${hierarchy.villageName} Grama Sachivalayam and routed to Level-1 Verifier for verification.`,
      status: CERT_STATUSES.PENDING_VERIFIER,
    }),
  ]);

  notifyPanchayatEmployeesByRole({
    districtId: hierarchy.districtId,
    mandalId: hierarchy.mandalId,
    panchayatId,
    targetRoles: ['verifier'],
    title: `New Certificate Application (${referenceNumber})`,
    message: `A certificate application for "${certType.name}" is awaiting Level-1 verification.`,
    details: [
      { label: 'Reference No', value: referenceNumber },
      { label: 'Certificate', value: certType.name },
      { label: 'Applicant', value: record.applicantDetails?.fullName || actorDesc },
      { label: 'Panchayat', value: `${hierarchy.villageName}, ${hierarchy.mandalName}` },
    ],
  }).catch(() => null);

  return {
    applicationId,
    referenceNumber,
    applicationStatus: record.applicationStatus,
    certificateType: record.certificateType,
    panchayatDetails: record.panchayatDetails,
    createdAt: nowIso,
    uploadedDocuments: Object.values(uploadedDocuments).map((d) => ({
      docId: d.docId,
      documentLabel: d.documentLabel,
      fileName: d.fileName,
      fileSize: d.fileSize,
      uploadedAt: d.uploadedAt,
    })),
  };
}

async function findVerifiedCitizenApplication(db, referenceNumber, mobileNumber) {
  const refClean = sanitizeText(referenceNumber, 40).toUpperCase();
  const mobileClean = normalizeMobile(mobileNumber);

  if (!refClean) throw createHttpError(400, 'Application Reference Number is required.');
  if (!/^[6-9]\d{9}$/.test(mobileClean)) {
    throw createHttpError(400, 'Please enter your registered 10-digit mobile number to verify ownership.');
  }

  // Fast O(1) lookup via `referenceLookup`, falling back cleanly if rules index isn't deployed yet
  const lookupSnap = await db.ref(`certificateManagement/referenceLookup/${refClean}`).get().catch(() => null);
  let matchedCandidates = [];

  if (lookupSnap?.exists() && lookupSnap.val()) {
    const appSnap = await db.ref(`certificateManagement/applications/${lookupSnap.val()}`).get();
    if (appSnap.exists()) matchedCandidates = [appSnap.val()];
  } else {
    const querySnap = await db
      .ref('certificateManagement/applications')
      .orderByChild('referenceNumber')
      .equalTo(refClean)
      .get()
      .catch(async () => db.ref('certificateManagement/applications').get());

    if (querySnap?.exists()) {
      matchedCandidates = Object.values(querySnap.val()).filter(
        (app) => app && String(app.referenceNumber || '').toUpperCase() === refClean
      );
    }
  }

  if (matchedCandidates.length === 0) {
    throw createHttpError(404, `No application found with Reference Number "${refClean}".`);
  }

  const match = matchedCandidates.find(
    (app) => app && normalizeMobile(app.applicantDetails?.mobileNumber) === mobileClean
  );

  if (!match) {
    throw createHttpError(
      403,
      'Mobile number does not match the registered applicant for this Reference Number.'
    );
  }

  return match;
}

export async function trackCitizenCertificateApplication({ referenceNumber, mobileNumber }) {
  const db = requireDb();
  const refClean = sanitizeText(referenceNumber, 40).toUpperCase();
  const mobileClean = normalizeMobile(mobileNumber);

  if (!refClean) throw createHttpError(400, 'Service Request or Reference Number is required.');
  if (!/^[6-9]\d{9}$/.test(mobileClean)) {
    throw createHttpError(400, 'Please enter your registered 10-digit mobile number to track.');
  }

  // Check if citizen supplied a Service Request, Appointment, Complaint, or Feedback reference
  const refLookupKey = refClean.replace(/\//g, '_');
  const lookupVal = (
    await db.ref(`certificateManagement/referenceLookup/${refLookupKey}`).get().catch(() => null)
  )?.val();

  if (typeof lookupVal === 'string' && lookupVal.startsWith('ADV:')) {
    const adId = lookupVal.slice(4);
    const [adSnap, adHistSnap] = await Promise.all([
      db.ref(`advertisementPermissions/applications/${adId}`).get(),
      db.ref(`advertisementPermissions/history/${adId}`).get(),
    ]);
    if (!adSnap.exists()) throw createHttpError(404, `Advertisement permission "${refClean}" not found.`);
    const ad = adSnap.val();
    if (normalizeMobile(ad.applicantDetails?.mobileNumber) !== mobileClean) {
      throw createHttpError(403, 'Mobile number does not match this Advertisement Display Permission.');
    }
    const statusMap = {
      pending_verifier: 'pending_verifier',
      verified_pending_secretary: 'verified_pending_secretary',
      permission_issued: 'certificate_issued',
      rejected: 'rejected',
    };
    const adHist = adHistSnap.exists()
      ? Object.values(adHistSnap.val()).sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))
      : [];
    let resolvedPanchayat = ad.panchayatDetails || {};
    if (resolvedPanchayat.districtId && resolvedPanchayat.mandalId && (resolvedPanchayat.panchayatId || resolvedPanchayat.villageId)) {
      try {
        const h = await resolveFirebaseLocationHierarchy({
          scopeLevel: 'village',
          districtId: resolvedPanchayat.districtId,
          mandalId: resolvedPanchayat.mandalId,
          villageId: resolvedPanchayat.panchayatId || resolvedPanchayat.villageId,
        });
        resolvedPanchayat = {
          ...resolvedPanchayat,
          districtName: h.districtName || resolvedPanchayat.districtName,
          districtNameTe: h.districtNameTe || resolvedPanchayat.districtNameTe,
          mandalName: h.mandalName || resolvedPanchayat.mandalName,
          mandalNameTe: h.mandalNameTe || resolvedPanchayat.mandalNameTe,
          panchayatName: h.villageName || resolvedPanchayat.panchayatName,
          panchayatNameTe: h.villageNameTe || resolvedPanchayat.panchayatNameTe,
        };
      } catch {
        // Keep stored panchayatDetails on optional DB lookup error
      }
    }
    return {
      recordKind: 'advertisement',
      referenceNumber: ad.referenceNumber,
      permissionNumber: ad.permissionNumber || null,
      applicationStatus: statusMap[ad.applicationStatus] || 'pending_verifier',
      adRawStatus: ad.applicationStatus,
      certificateType: {
        name: `Advertisement Display Permission (${ad.bannerDetails?.proposedLocation || 'Main Center'})`,
        category: `${ad.bannerDetails?.adType || ''} • ${ad.bannerDetails?.bannerMaterial || ''}`,
      },
      applicantDetails: {
        applicantCategory: ad.applicantDetails?.applicantCategory || 'individual',
        organizationName: ad.applicantDetails?.organizationName || '',
        organizationNameTe: ad.applicantDetails?.organizationNameTe || '',
        organizationDesignation: ad.applicantDetails?.organizationDesignation || '',
        fullName: ad.applicantDetails?.applicantName,
        fullNameTe: ad.applicantDetails?.applicantNameTe,
        guardianRelation: ad.applicantDetails?.guardianRelation || '',
        guardianName: ad.applicantDetails?.guardianName || '',
        guardianNameTe: ad.applicantDetails?.guardianNameTe || '',
        address: ad.applicantDetails?.address,
        addressTe: ad.applicantDetails?.addressTe,
      },
      bannerDetails: ad.bannerDetails,
      feeDetails: ad.feeDetails,
      removalDetails: ad.removalDetails,
      panchayatDetails: resolvedPanchayat,
      verificationSummary: ad.verificationDetails
        ? {
            verifierDesignation: ad.verificationDetails.verifierRole || 'Verifier',
            verifierEmployeeId: ad.verificationDetails.verifierEmployeeId,
            remarks: `${ad.verificationDetails.remarks || ''} (Cash Fee: Rs.${ad.feeDetails?.feeAmount || 0}, Receipt: ${ad.feeDetails?.receiptNumber || '-'})`,
            verifiedAt: ad.verificationDetails.verifiedAt,
          }
        : null,
      approvalSummary: ad.approvalDetails
        ? {
            decision: ad.approvalDetails.decision,
            secretaryDesignation: 'Panchayat Secretary',
            secretaryEmployeeId: ad.approvalDetails.secretaryEmployeeId,
            remarks: ad.approvalDetails.remarks,
            decidedAt: ad.approvalDetails.decidedAt,
          }
        : null,
      certificateDetails: ad.permissionNumber
        ? { certificateNumber: ad.permissionNumber, issuedAt: ad.approvalDetails?.permissionIssuedAt }
        : null,
      timestamps: ad.timestamps,
      history: adHist.map((h) => ({
        logId: h.logId,
        action: h.action,
        remarks: h.remarks,
        employeeId: h.actorId,
        employeeRole: h.actorRole,
        timestamp: h.timestamp,
      })),
      notifications: [],
    };
  }

  if (typeof lookupVal === 'string' && lookupVal.startsWith('FB:')) {
    const fbId = lookupVal.slice(3);
    const fbSnap = await db.ref(`citizenFeedback/${fbId}`).get();
    if (!fbSnap.exists()) throw createHttpError(404, `Feedback "${refClean}" not found.`);
    const fb = fbSnap.val();
    if (normalizeMobile(fb.mobileNumber) !== mobileClean) {
      throw createHttpError(403, 'Mobile number does not match this Feedback.');
    }
    return {
      recordKind: 'feedback',
      referenceNumber: fb.feedbackNumber,
      applicationStatus: 'certificate_issued',
      complaintStatusText: `Feedback Recorded (${fb.rating}/5)`,
      certificateType: { name: `Feedback: ${fb.category}`, category: 'Citizen Feedback' },
      applicantDetails: { fullName: fb.fullName, address: fb.comments },
      panchayatDetails: fb.panchayatDetails || {},
      timestamps: { createdAt: fb.createdAt },
      history: [],
      notifications: [],
    };
  }

  if (typeof lookupVal === 'string' && lookupVal.startsWith('APT:')) {
    const aptId = lookupVal.slice(4);
    const aptSnap = await db.ref(`citizenAppointments/${aptId}`).get();
    if (!aptSnap.exists()) throw createHttpError(404, `Appointment "${refClean}" not found.`);
    const apt = aptSnap.val();
    if (normalizeMobile(apt.mobileNumber) !== mobileClean) {
      throw createHttpError(403, 'Mobile number does not match this appointment.');
    }
    return {
      recordKind: 'appointment',
      referenceNumber: apt.appointmentNumber,
      applicationStatus: apt.status || 'booked',
      certificateType: { name: `Appointment: ${apt.officialRole}`, category: apt.timeSlot },
      applicantDetails: { fullName: apt.fullName, address: apt.purpose },
      panchayatDetails: apt.panchayatDetails,
      appointmentDetails: { preferredDate: apt.preferredDate, timeSlot: apt.timeSlot, officialRole: apt.officialRole },
      timestamps: { createdAt: apt.createdAt, updatedAt: apt.updatedAt },
      history: [],
      notifications: [],
    };
  }

  if ((typeof lookupVal === 'string' && lookupVal.startsWith('CMP:')) || refClean.startsWith('CMPC')) {
    let comp = null;
    if (typeof lookupVal === 'string' && lookupVal.startsWith('CMP:')) {
      const pathStr = lookupVal.slice(4);
      const cs = await db.ref(`grievance-details/${pathStr}`).get().catch(() => null);
      if (cs?.exists()) comp = cs.val();
    } else {
      const gSnap = await db.ref('grievance-details').get().catch(() => null);
      if (gSnap?.exists()) {
        Object.values(gSnap.val()).forEach((mMap) =>
          Object.values(mMap || {}).forEach((pMap) =>
            Object.values(pMap || {}).forEach((cMap) => {
              if (cMap && cMap[refClean]) comp = cMap[refClean];
            })
          )
        );
      }
    }
    if (!comp) throw createHttpError(404, `Complaint "${refClean}" not found.`);
    if (normalizeMobile(comp.applicantDetails?.contactNumber) !== mobileClean) {
      throw createHttpError(403, 'Mobile number does not match this Complaint.');
    }
    const wf = comp.workflowApprovals || {};
    const statusLabel =
      wf.secretary === 'resolved' || wf.secretary === 'approved'
        ? 'certificate_issued'
        : wf.secretary === 'rejected'
        ? 'rejected'
        : wf.verifier === 'verified'
        ? 'verified_pending_secretary'
        : 'pending_verifier';
    return {
      recordKind: 'complaint',
      referenceNumber: comp.applicationNumber,
      applicationStatus: statusLabel,
      complaintStatusText:
        wf.secretary === 'resolved'
          ? 'Resolved & Closed'
          : wf.secretary === 'rejected'
          ? 'Rejected'
          : wf.verifier === 'verified'
          ? 'Verified – Pending Secretary Action'
          : 'Submitted – Pending Verifier Check',
      certificateType: { name: `Complaint: ${comp.complaintMeta?.type || 'Grievance'}`, category: 'Public Grievance' },
      applicantDetails: {
        fullName: comp.applicantDetails?.name,
        address: comp.applicantDetails?.fullAddress,
      },
      panchayatDetails: {
        panchayatName: comp.registryLog?.panchayatEnglish,
        mandalName: comp.registryLog?.mandalEnglish,
        districtName: comp.registryLog?.districtEnglish,
      },
      verificationSummary: wf.verifier === 'verified' ? { verifierName: wf.verifierName, verifierEmployeeId: wf.verifierEmployeeId, remarks: wf.verifierRemarks } : null,
      approvalSummary: wf.secretary !== 'pending' ? { decision: wf.secretary, secretaryName: wf.secretaryName, secretaryEmployeeId: wf.secretaryEmployeeId, remarks: wf.secretaryRemarks } : null,
      timestamps: { createdAt: comp.registryLog?.createdTime },
      history: [],
      notifications: [],
    };
  }

  if (typeof lookupVal === 'string' && lookupVal.startsWith('SR:')) {
    const srId = lookupVal.slice(3);
    const srSnap = await db.ref(`certificateManagement/serviceRequests/${srId}`).get();
    if (!srSnap.exists()) {
      throw createHttpError(404, `No service request found with number "${refClean}".`);
    }
    const sr = srSnap.val();
    if (normalizeMobile(sr.citizenDetails?.mobileNumber) !== mobileClean) {
      throw createHttpError(403, 'Mobile number does not match this Service Request.');
    }

    if (!sr.linkedApplicationId) {
      const srNotifs = (await db.ref(`certificateManagement/citizenNotifications/${refClean}`).get())?.val() || {};
      return {
        isServiceRequestOnly: true,
        serviceRequestNumber: sr.serviceRequestNumber,
        referenceNumber: sr.serviceRequestNumber,
        applicationStatus: 'service_requested',
        certificateType: sr.certificateType,
        applicantDetails: {
          fullName: sr.citizenDetails?.fullName,
          address: sr.citizenDetails?.address,
          ward: sr.citizenDetails?.ward,
        },
        panchayatDetails: sr.panchayatDetails,
        timestamps: { createdAt: sr.createdAt, updatedAt: sr.updatedAt },
        history: [],
        notifications: Object.values(srNotifs).sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)),
      };
    }

    // Load linked official Certificate Application
    const linkedSnap = await db.ref(`certificateManagement/applications/${sr.linkedApplicationId}`).get();
    if (linkedSnap.exists()) {
      const app = linkedSnap.val();
      const [histSnap, notifSnap] = await Promise.all([
        db.ref(`certificateManagement/applicationHistory/${app.applicationId}`).get(),
        db.ref(`certificateManagement/citizenNotifications/${app.referenceNumber}`).get(),
      ]);
      const history = histSnap.exists()
        ? Object.values(histSnap.val()).sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))
        : [];
      const notifications = notifSnap.exists()
        ? Object.values(notifSnap.val()).sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
        : [];

      return {
        serviceRequestNumber: sr.serviceRequestNumber,
        applicationId: app.applicationId,
        referenceNumber: app.referenceNumber,
        applicationStatus: app.applicationStatus,
        certificateType: app.certificateType,
        applicantDetails: {
          fullName: app.applicantDetails?.fullName,
          guardianName: app.applicantDetails?.guardianName,
          guardianRelation: app.applicantDetails?.guardianRelation,
          ward: app.applicantDetails?.ward,
          address: app.applicantDetails?.address,
        },
        panchayatDetails: app.panchayatDetails,
        uploadedDocuments: [],
        verificationSummary: app.verificationDetails
          ? {
              verifierName: app.verificationDetails.verifierName,
              verifierEmployeeId: app.verificationDetails.verifierEmployeeId,
              remarks: app.verificationDetails.remarks,
              requestedDocumentsNote: app.verificationDetails.requestedDocumentsNote,
              verifiedAt: app.verificationDetails.verifiedAt,
            }
          : null,
        approvalSummary: app.approvalDetails
          ? {
              decision: app.approvalDetails.decision,
              secretaryName: app.approvalDetails.secretaryName,
              secretaryEmployeeId: app.approvalDetails.secretaryEmployeeId,
              remarks: app.approvalDetails.remarks,
              decidedAt: app.approvalDetails.decidedAt,
            }
          : null,
        certificateDetails: app.certificateDetails
          ? {
              certificateNumber: app.certificateDetails.certificateNumber,
              issuedAt: app.certificateDetails.issuedAt,
              validUntil: app.certificateDetails.validUntil,
              collectAtSachivalayam: app.applicationStatus === CERT_STATUSES.CERTIFICATE_ISSUED,
              downloadReady: app.applicationStatus === CERT_STATUSES.CERTIFICATE_ISSUED,
            }
          : null,
        timestamps: app.timestamps,
        history,
        notifications,
      };
    }
  }

  const app = await findVerifiedCitizenApplication(db, referenceNumber, mobileNumber);

  const [histSnap, notifSnap] = await Promise.all([
    db.ref(`certificateManagement/applicationHistory/${app.applicationId}`).get(),
    db.ref(`certificateManagement/citizenNotifications/${app.referenceNumber}`).get(),
  ]);

  const history = histSnap.exists()
    ? Object.values(histSnap.val()).sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))
    : [];
  const notifications = notifSnap.exists()
    ? Object.values(notifSnap.val()).sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
    : [];

  return {
    applicationId: app.applicationId,
    referenceNumber: app.referenceNumber,
    applicationStatus: app.applicationStatus,
    certificateType: app.certificateType,
    applicantDetails: {
      fullName: app.applicantDetails?.fullName,
      guardianName: app.applicantDetails?.guardianName,
      guardianRelation: app.applicantDetails?.guardianRelation,
      ward: app.applicantDetails?.ward,
      address: app.applicantDetails?.address,
    },
    panchayatDetails: app.panchayatDetails,
    uploadedDocuments: Object.values(app.uploadedDocuments || {}).map((d) => ({
      docId: d.docId,
      documentLabel: d.documentLabel,
      fileName: d.fileName,
      mimeType: d.mimeType,
      fileSize: d.fileSize,
      submissionPhase: d.submissionPhase,
      uploadedAt: d.uploadedAt,
    })),
    verificationSummary: app.verificationDetails
      ? {
          verifierName: app.verificationDetails.verifierName,
          verifierEmployeeId: app.verificationDetails.verifierEmployeeId,
          remarks: app.verificationDetails.remarks,
          requestedDocumentsNote: app.verificationDetails.requestedDocumentsNote,
          verifiedAt: app.verificationDetails.verifiedAt,
        }
      : null,
    approvalSummary: app.approvalDetails
      ? {
          decision: app.approvalDetails.decision,
          secretaryName: app.approvalDetails.secretaryName,
          secretaryEmployeeId: app.approvalDetails.secretaryEmployeeId,
          remarks: app.approvalDetails.remarks,
          decidedAt: app.approvalDetails.decidedAt,
        }
      : null,
    certificateDetails: app.certificateDetails
      ? {
          certificateNumber: app.certificateDetails.certificateNumber,
          issuedAt: app.certificateDetails.issuedAt,
          validUntil: app.certificateDetails.validUntil,
          collectAtSachivalayam: app.applicationStatus === CERT_STATUSES.CERTIFICATE_ISSUED,
          downloadReady: app.applicationStatus === CERT_STATUSES.CERTIFICATE_ISSUED,
        }
      : null,
    timestamps: app.timestamps,
    history,
    notifications,
  };
}

export async function resubmitCitizenAdditionalDocuments({
  referenceNumber,
  mobileNumber,
  note = '',
  files = [],
}) {
  const db = requireDb();
  const app = await findVerifiedCitizenApplication(db, referenceNumber, mobileNumber);

  if (app.applicationStatus !== CERT_STATUSES.ADDITIONAL_DOCS_REQUIRED) {
    throw createHttpError(
      400,
      'Additional document resubmission is only permitted when the Verifier has requested additional documents.'
    );
  }

  getAuthorizedDriveClient();
  validateCertificateUploadFiles(files);

  const folderInfo = await ensureCertificateApplicationFolder({
    districtId: app.panchayatDetails.districtId,
    districtName: app.panchayatDetails.districtName,
    mandalId: app.panchayatDetails.mandalId,
    mandalName: app.panchayatDetails.mandalName,
    panchayatId: app.panchayatDetails.panchayatId,
    panchayatName: app.panchayatDetails.panchayatName,
    applicationId: app.applicationId,
  });

  const nowIso = new Date().toISOString();
  const updates = {};
  const addedDocs = [];

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const docId = `ADD_DOC_${Date.now()}_${i + 1}_${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const driveRes = await uploadFileToDrive({
      drive: folderInfo.drive,
      folderId: folderInfo.targetFolderId,
      fileName: `${app.referenceNumber}_ADDITIONAL_${file.originalname}`,
      mimeType: file.mimetype,
      buffer: file.buffer,
      description: `Additional Document Resubmission for ${app.referenceNumber}`,
    });

    const docRecord = {
      docId,
      documentLabel: sanitizeText(note || `Additional Document ${i + 1}`, 100),
      fileName: file.originalname,
      mimeType: file.mimetype,
      fileSize: file.size,
      driveFileId: driveRes.id,
      driveFolderId: folderInfo.targetFolderId,
      folderPath: folderInfo.folderPath,
      submissionPhase: 'additional',
      uploadedAt: nowIso,
    };
    updates[`uploadedDocuments/${docId}`] = docRecord;
    addedDocs.push(docRecord);
  }

  updates.applicationStatus = CERT_STATUSES.UNDER_VERIFICATION;
  updates['timestamps/updatedAt'] = nowIso;
  updates['timestamps/resubmittedAt'] = nowIso;
  if (note) {
    updates['verificationDetails/citizenResubmissionNote'] = sanitizeText(note, 400);
  }

  await db.ref(`certificateManagement/applications/${app.applicationId}`).update(updates);

  await Promise.all([
    appendApplicationHistory(db, {
      applicationId: app.applicationId,
      referenceNumber: app.referenceNumber,
      action: 'CITIZEN_RESUBMITTED',
      previousStatus: CERT_STATUSES.ADDITIONAL_DOCS_REQUIRED,
      newStatus: CERT_STATUSES.UNDER_VERIFICATION,
      actorType: 'citizen',
      actorName: app.applicantDetails?.fullName || 'Citizen',
      panchayatId: app.panchayatDetails?.panchayatId,
      remarks: `Citizen submitted ${files.length} additional document(s)${note ? `: ${sanitizeText(note, 200)}` : ''}. Returned to Level-1 Verifier queue.`,
    }),
    pushCitizenNotification(db, {
      referenceNumber: app.referenceNumber,
      applicationId: app.applicationId,
      event: 'citizen_resubmitted',
      title: 'Additional Documents Received',
      message: `Your additional document(s) were received and routed back to Level-1 Verifier for rechecking.`,
      status: CERT_STATUSES.UNDER_VERIFICATION,
    }),
  ]);

  return {
    applicationId: app.applicationId,
    referenceNumber: app.referenceNumber,
    applicationStatus: CERT_STATUSES.UNDER_VERIFICATION,
    addedDocumentsCount: addedDocs.length,
  };
}

export async function streamIssuedCertificateForCitizen({ referenceNumber, mobileNumber }, res) {
  const db = requireDb();
  const app = await findVerifiedCitizenApplication(db, referenceNumber, mobileNumber);

  if (app.applicationStatus !== CERT_STATUSES.CERTIFICATE_ISSUED || !app.certificateDetails?.driveFileId) {
    throw createHttpError(
      403,
      'Certificate download is only enabled after Panchayat Secretary approval and formal certificate issuance.'
    );
  }

  return streamFileFromDrive(app.certificateDetails.driveFileId, res, {
    fileName: app.certificateDetails.fileName || `${app.certificateDetails.certificateNumber}.pdf`,
    mimeType: 'application/pdf',
    inline: false,
  });
}

export async function verifyPublicCertificateByNumber(certificateNumber) {
  const db = requireDb();
  const cleanCert = sanitizeText(certificateNumber, 60).toUpperCase();
  if (!cleanCert) throw createHttpError(400, 'Certificate number is required.');

  const snap = await db.ref(`certificateManagement/issuedCertificatesIndex/${cleanCert}`).get();
  if (snap.exists()) {
    return snap.val();
  }

  // Check if it is an issued Advertisement / Banner Display Permission Slip (e.g. GP/ADV/2026-27/001)
  const safeLookup = cleanCert.replace(/\//g, '_');
  const lookupVal = (
    await db.ref(`certificateManagement/referenceLookup/${safeLookup}`).get().catch(() => null)
  )?.val();
  if (typeof lookupVal === 'string' && lookupVal.startsWith('ADV:')) {
    const adSnap = await db.ref(`advertisementPermissions/applications/${lookupVal.slice(4)}`).get();
    if (adSnap.exists()) {
      const ad = adSnap.val();
      if (ad.applicationStatus === 'permission_issued') {
        return {
          certificateNumber: ad.permissionNumber || cleanCert,
          referenceNumber: ad.referenceNumber,
          certificateTypeName: `Banner Display Permission — ${ad.bannerDetails?.approvedLocation || ad.bannerDetails?.proposedLocation || ''}`,
          applicantName: ad.applicantDetails?.applicantName,
          panchayatName: ad.panchayatDetails?.panchayatName,
          mandalName: ad.panchayatDetails?.mandalName,
          districtName: ad.panchayatDetails?.districtName,
          issuedAt: ad.approvalDetails?.permissionIssuedAt || ad.approvalDetails?.decidedAt,
          validUntil: ad.bannerDetails?.toDate,
          bannerSize: `${ad.bannerDetails?.widthFt || 0}x${ad.bannerDetails?.heightFt || 0} ft (${ad.bannerDetails?.bannerCount || 1} banner(s))`,
          issuedByName: ad.approvalDetails?.secretaryName,
          status: 'valid',
        };
      }
    }
  }

  throw createHttpError(404, `No issued certificate matching "${cleanCert}" was found.`);
}

/* ========================= EMPLOYEE WORKFLOW SERVICE ========================= */

export async function listApplicationsForEmployee(employee, filters = {}) {
  const db = requireDb();
  await ensureCertificateBootstrap(db);

  const roleKey = normalizeRoleKey(employee?.role);
  if (!['computer_operator', 'verifier', 'secretary', 'super_admin'].includes(roleKey)) {
    throw createHttpError(
      403,
      'Certificate Management queue access is restricted strictly to Computer Operator, Verifier / Gumastha Level-1, Panchayat Secretary, or Super Admin configuration.'
    );
  }

  const snap = await db.ref('certificateManagement/applications').get();
  const allApps = snap.exists() ? Object.values(snap.val()) : [];

  // Role + Panchayat strict scoping
  let scoped = [];
  if (roleKey === 'super_admin') {
    // Super Admin can view non-PII summary counts & settings only (cannot process workflows)
    scoped = allApps;
  } else {
    const empVillage = employee?.villageId || employee?.panchayatId;
    if (!employee?.districtId || !employee?.mandalId || !empVillage) {
      throw createHttpError(403, 'Employee Gram Panchayat scope is not assigned.');
    }
    scoped = allApps.filter((app) => {
      const p = app?.panchayatDetails || {};
      if (
        p.districtId !== employee.districtId ||
        p.mandalId !== employee.mandalId ||
        p.panchayatId !== empVillage
      ) {
        return false;
      }
      // STRICT TWO-LEVEL VISIBILITY RULE:
      // Secretary ONLY receives verified applications and final decision history (NEVER unverified citizen submissions!)
      if (roleKey === 'secretary') {
        return [
          CERT_STATUSES.VERIFIED_PENDING_SECRETARY,
          CERT_STATUSES.APPROVED,
          CERT_STATUSES.CERTIFICATE_ISSUED,
          CERT_STATUSES.REJECTED,
        ].includes(app.applicationStatus);
      }
      return true;
    });
  }

  // Dynamic metrics BEFORE UI search/filter narrowing
  const counts = {
    total: scoped.length,
    pending_verifier: scoped.filter((a) => a.applicationStatus === CERT_STATUSES.PENDING_VERIFIER).length,
    under_verification: scoped.filter((a) => a.applicationStatus === CERT_STATUSES.UNDER_VERIFICATION).length,
    additional_docs_required: scoped.filter((a) => a.applicationStatus === CERT_STATUSES.ADDITIONAL_DOCS_REQUIRED).length,
    verified_pending_secretary: scoped.filter((a) => a.applicationStatus === CERT_STATUSES.VERIFIED_PENDING_SECRETARY).length,
    approved: scoped.filter((a) => a.applicationStatus === CERT_STATUSES.APPROVED).length,
    certificate_issued: scoped.filter((a) => a.applicationStatus === CERT_STATUSES.CERTIFICATE_ISSUED).length,
    rejected: scoped.filter((a) => a.applicationStatus === CERT_STATUSES.REJECTED).length,
  };

  // Optional search, certificateType, status, and date filters
  const searchLower = String(filters.search || '').trim().toLowerCase();
  const statusFilter = filters.status && filters.status !== 'All' ? filters.status : null;
  const typeFilter = filters.certificateTypeId && filters.certificateTypeId !== 'All' ? filters.certificateTypeId : null;
  const fromTs = filters.fromDate ? Date.parse(`${filters.fromDate}T00:00:00.000Z`) : null;
  const toTs = filters.toDate ? Date.parse(`${filters.toDate}T23:59:59.999Z`) : null;

  const filtered = scoped
    .filter((app) => {
      if (statusFilter && app.applicationStatus !== statusFilter) return false;
      if (typeFilter && app.certificateType?.typeId !== typeFilter) return false;
      const createdTs = Date.parse(app.timestamps?.createdAt || 0);
      if (fromTs && createdTs < fromTs) return false;
      if (toTs && createdTs > toTs) return false;
      if (searchLower) {
        const hay = [
          app.referenceNumber,
          app.applicationId,
          app.applicantDetails?.fullName,
          app.applicantDetails?.mobileNumber,
          app.certificateType?.name,
          app.panchayatDetails?.panchayatName,
          app.certificateDetails?.certificateNumber,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(searchLower)) return false;
      }
      return true;
    })
    .sort((a, b) => Date.parse(b.timestamps?.updatedAt || 0) - Date.parse(a.timestamps?.updatedAt || 0));

  const page = Math.max(1, Number(filters.page || 1));
  const pageSize = Math.min(50, Math.max(5, Number(filters.pageSize || 12)));
  const startIdx = (page - 1) * pageSize;
  const paged = filtered.slice(startIdx, startIdx + pageSize);

  return {
    role: roleKey,
    counts,
    totalFiltered: filtered.length,
    page,
    pageSize,
    items: paged.map((app) =>
      roleKey === 'super_admin'
        ? {
            applicationId: app.applicationId,
            referenceNumber: app.referenceNumber,
            certificateType: app.certificateType,
            panchayatDetails: app.panchayatDetails,
            applicationStatus: app.applicationStatus,
            timestamps: app.timestamps,
            certificateDetails: app.certificateDetails
              ? { certificateNumber: app.certificateDetails.certificateNumber, issuedAt: app.certificateDetails.issuedAt }
              : null,
          }
        : app
    ),
  };
}

export async function getApplicationDetailForEmployee(employee, applicationId) {
  const db = requireDb();
  const snap = await db.ref(`certificateManagement/applications/${applicationId}`).get();
  if (!snap.exists()) {
    throw createHttpError(404, 'Certificate application not found.');
  }
  const app = snap.val();
  const roleKey = assertPanchayatEmployeeAccess(employee, app);

  if (
    roleKey === 'secretary' &&
    ![
      CERT_STATUSES.VERIFIED_PENDING_SECRETARY,
      CERT_STATUSES.APPROVED,
      CERT_STATUSES.CERTIFICATE_ISSUED,
      CERT_STATUSES.REJECTED,
    ].includes(app.applicationStatus)
  ) {
    throw createHttpError(
      403,
      'Unverified application: Verifier / Gumastha Level-1 must complete verification before Panchayat Secretary can review this application.'
    );
  }

  const histSnap = await db.ref(`certificateManagement/applicationHistory/${applicationId}`).get();
  const history = histSnap.exists()
    ? Object.values(histSnap.val()).sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))
    : [];

  return { application: app, history };
}

export async function performVerifierAction(employee, applicationId, { action, remarks = '', requestedDocumentsNote = '' }) {
  const db = requireDb();
  const snap = await db.ref(`certificateManagement/applications/${applicationId}`).get();
  if (!snap.exists()) throw createHttpError(404, 'Application not found.');

  const app = snap.val();
  const roleKey = assertPanchayatEmployeeAccess(employee, app);

  // Strict Level-1 Verifier only — block Secretary & Super Admin from impersonating Level-1 actions,
  // and explicitly block Verifier from approve/reject/issue!
  if (roleKey !== 'verifier') {
    throw createHttpError(403, 'Only Verifier / Gumastha Level-1 can perform Level-1 verification actions.');
  }
  if (['approve', 'reject', 'issue_certificate'].includes(action)) {
    throw createHttpError(
      403,
      'Verifier / Gumastha Level-1 does not have final certificate approval, rejection, or issuance permissions.'
    );
  }

  const cleanRemarks = sanitizeText(remarks, 500);
  const cleanReqNote = sanitizeText(requestedDocumentsNote, 500);
  const prevStatus = app.applicationStatus;
  const nowIso = new Date().toISOString();

  if (action === 'start_verification') {
    if (prevStatus !== CERT_STATUSES.PENDING_VERIFIER) {
      throw createHttpError(409, `Cannot mark under verification from status "${prevStatus}".`);
    }
    const verData = {
      verifierUid: employee.uid,
      verifierEmployeeId: employee.employeeId,
      verifierName: employee.displayName,
      verifierRole: employee.roleLabel,
      remarks: cleanRemarks || 'Picked up for Level-1 verification.',
      checkedAt: nowIso,
    };
    await db.ref(`certificateManagement/applications/${applicationId}`).update({
      applicationStatus: CERT_STATUSES.UNDER_VERIFICATION,
      verificationDetails: verData,
      'timestamps/updatedAt': nowIso,
    });
    await appendApplicationHistory(db, {
      applicationId,
      referenceNumber: app.referenceNumber,
      action: 'UNDER_VERIFICATION',
      previousStatus: prevStatus,
      newStatus: CERT_STATUSES.UNDER_VERIFICATION,
      employee,
      panchayatId: app.panchayatDetails?.panchayatId,
      remarks: verData.remarks,
    });
    await pushCitizenNotification(db, {
      referenceNumber: app.referenceNumber,
      applicationId,
      event: 'under_verification',
      title: 'Application Under Verification',
      message: `Your application (${app.referenceNumber}) is currently under review by Level-1 Verifier (${employee.displayName}).`,
      status: CERT_STATUSES.UNDER_VERIFICATION,
    });
    return { ...app, applicationStatus: CERT_STATUSES.UNDER_VERIFICATION, verificationDetails: verData };
  }

  if (action === 'request_additional_docs') {
    if (![CERT_STATUSES.PENDING_VERIFIER, CERT_STATUSES.UNDER_VERIFICATION].includes(prevStatus)) {
      throw createHttpError(409, `Cannot request additional documents from status "${prevStatus}".`);
    }
    if (!cleanReqNote) {
      throw createHttpError(400, 'Please specify what additional documents are required from the citizen.');
    }
    const verData = {
      ...(app.verificationDetails || {}),
      verifierUid: employee.uid,
      verifierEmployeeId: employee.employeeId,
      verifierName: employee.displayName,
      verifierRole: employee.roleLabel,
      remarks: cleanRemarks || cleanReqNote,
      requestedDocumentsNote: cleanReqNote,
      checkedAt: nowIso,
    };
    await db.ref(`certificateManagement/applications/${applicationId}`).update({
      applicationStatus: CERT_STATUSES.ADDITIONAL_DOCS_REQUIRED,
      verificationDetails: verData,
      'timestamps/updatedAt': nowIso,
    });
    await appendApplicationHistory(db, {
      applicationId,
      referenceNumber: app.referenceNumber,
      action: 'ADDITIONAL_DOCS_REQUESTED',
      previousStatus: prevStatus,
      newStatus: CERT_STATUSES.ADDITIONAL_DOCS_REQUIRED,
      employee,
      panchayatId: app.panchayatDetails?.panchayatId,
      remarks: cleanReqNote,
    });
    await pushCitizenNotification(db, {
      referenceNumber: app.referenceNumber,
      applicationId,
      event: 'additional_docs_required',
      title: 'Additional Documents Requested',
      message: `Level-1 Verifier requested additional documents: "${cleanReqNote}". Track your application to upload them.`,
      status: CERT_STATUSES.ADDITIONAL_DOCS_REQUIRED,
    });
    return {
      ...app,
      applicationStatus: CERT_STATUSES.ADDITIONAL_DOCS_REQUIRED,
      verificationDetails: verData,
    };
  }

  if (action === 'verify_and_forward') {
    if (![CERT_STATUSES.PENDING_VERIFIER, CERT_STATUSES.UNDER_VERIFICATION].includes(prevStatus)) {
      throw createHttpError(
        409,
        `Application must be in "Pending Verifier" or "Under Verification" status before forwarding.`
      );
    }
    if (!cleanRemarks) {
      throw createHttpError(400, 'Verification remarks are mandatory before forwarding to Panchayat Secretary.');
    }

    const { assignedSecretary } = await resolvePanchayatAssignedOfficers(db, app.panchayatDetails);

    const verData = {
      ...(app.verificationDetails || {}),
      verifierUid: employee.uid,
      verifierEmployeeId: employee.employeeId,
      verifierName: employee.displayName,
      verifierRole: employee.roleLabel,
      remarks: cleanRemarks,
      verifiedAt: nowIso,
      forwardedAt: nowIso,
    };

    const nextAssignedVerifier = {
      uid: employee.uid,
      employeeId: employee.employeeId,
      name: employee.displayName,
    };

    await db.ref(`certificateManagement/applications/${applicationId}`).update({
      applicationStatus: CERT_STATUSES.VERIFIED_PENDING_SECRETARY,
      assignedVerifier: nextAssignedVerifier,
      assignedSecretary: assignedSecretary || app.assignedSecretary || null,
      verificationDetails: verData,
      'timestamps/updatedAt': nowIso,
    });

    await Promise.all([
      appendApplicationHistory(db, {
        applicationId,
        referenceNumber: app.referenceNumber,
        action: 'VERIFIED_FORWARDED',
        previousStatus: prevStatus,
        newStatus: CERT_STATUSES.VERIFIED_PENDING_SECRETARY,
        employee,
        panchayatId: app.panchayatDetails?.panchayatId,
        remarks: `Verified and forwarded to Panchayat Secretary. Remarks: ${cleanRemarks}`,
      }),
      pushCitizenNotification(db, {
        referenceNumber: app.referenceNumber,
        applicationId,
        event: 'verified_forwarded',
        title: 'Verified & Forwarded to Panchayat Secretary',
        message: `Level-1 verification completed by ${employee.displayName} (ID: ${employee.employeeId}). Forwarded to ${app.panchayatDetails?.panchayatName} Panchayat Secretary for final decision.`,
        status: CERT_STATUSES.VERIFIED_PENDING_SECRETARY,
      }),
    ]);

    notifyPanchayatEmployeesByRole({
      districtId: app.panchayatDetails?.districtId,
      mandalId: app.panchayatDetails?.mandalId,
      panchayatId: app.panchayatDetails?.panchayatId,
      targetRoles: ['secretary'],
      title: `Certificate Verified & Awaiting Approval (${app.referenceNumber})`,
      message: `Level-1 verification completed by Verifier (${employee.employeeId}). Forwarded for Panchayat Secretary final decision.`,
      details: [
        { label: 'Reference No', value: app.referenceNumber },
        { label: 'Certificate', value: app.certificateType?.name || 'Certificate' },
        { label: 'Applicant', value: app.applicantDetails?.fullName || 'Applicant' },
        { label: 'Verifier Remarks', value: cleanRemarks || 'Verified' },
      ],
    }).catch(() => null);

    return {
      ...app,
      applicationStatus: CERT_STATUSES.VERIFIED_PENDING_SECRETARY,
      assignedVerifier: nextAssignedVerifier,
      assignedSecretary: assignedSecretary || app.assignedSecretary || null,
      verificationDetails: verData,
    };
  }

  throw createHttpError(400, `Unsupported verifier action "${action}".`);
}

export async function performSecretaryAction(employee, applicationId, { action, remarks = '' }) {
  const db = requireDb();
  const snap = await db.ref(`certificateManagement/applications/${applicationId}`).get();
  if (!snap.exists()) throw createHttpError(404, 'Application not found.');

  const app = snap.val();
  const roleKey = assertPanchayatEmployeeAccess(employee, app);

  // Strict Level-2 Secretary ONLY
  if (roleKey !== 'secretary') {
    throw createHttpError(
      403,
      'Only the authorized Panchayat Secretary of the Gram Panchayat may approve, reject, or issue certificates.'
    );
  }

  const prevStatus = app.applicationStatus;
  const cleanRemarks = sanitizeText(remarks, 500);
  const nowIso = new Date().toISOString();

  // Never allow skipping Level-1 verification!
  if (
    [
      CERT_STATUSES.PENDING_VERIFIER,
      CERT_STATUSES.UNDER_VERIFICATION,
      CERT_STATUSES.ADDITIONAL_DOCS_REQUIRED,
    ].includes(prevStatus)
  ) {
    throw createHttpError(
      409,
      'Strict two-level workflow violation: Verifier / Gumastha Level-1 must complete verification before Panchayat Secretary can act.'
    );
  }

  if (action === 'reject') {
    if (prevStatus !== CERT_STATUSES.VERIFIED_PENDING_SECRETARY) {
      throw createHttpError(409, `Only applications awaiting Secretary approval can be rejected (current: "${prevStatus}").`);
    }
    if (!cleanRemarks) {
      throw createHttpError(400, 'A mandatory rejection reason is required when rejecting an application.');
    }

    const approvalDetails = {
      decision: 'rejected',
      secretaryUid: employee.uid,
      secretaryEmployeeId: employee.employeeId,
      secretaryName: employee.displayName,
      remarks: cleanRemarks,
      decidedAt: nowIso,
    };

    await db.ref(`certificateManagement/applications/${applicationId}`).update({
      applicationStatus: CERT_STATUSES.REJECTED,
      approvalDetails,
      'timestamps/updatedAt': nowIso,
    });

    await Promise.all([
      appendApplicationHistory(db, {
        applicationId,
        referenceNumber: app.referenceNumber,
        action: 'SECRETARY_REJECTED',
        previousStatus: prevStatus,
        newStatus: CERT_STATUSES.REJECTED,
        employee,
        panchayatId: app.panchayatDetails?.panchayatId,
        remarks: `Rejected by Panchayat Secretary: ${cleanRemarks}`,
      }),
      pushCitizenNotification(db, {
        referenceNumber: app.referenceNumber,
        applicationId,
        event: 'rejected',
        title: 'Application Rejected by Panchayat Secretary',
        message: `Application (${app.referenceNumber}) was rejected. Reason: ${cleanRemarks}`,
        status: CERT_STATUSES.REJECTED,
      }),
    ]);

    return { ...app, applicationStatus: CERT_STATUSES.REJECTED, approvalDetails };
  }

  if (action === 'approve') {
    if (prevStatus !== CERT_STATUSES.VERIFIED_PENDING_SECRETARY) {
      throw createHttpError(409, `Only applications awaiting Secretary approval can be approved (current: "${prevStatus}").`);
    }

    const approvalDetails = {
      decision: 'approved',
      secretaryUid: employee.uid,
      secretaryEmployeeId: employee.employeeId,
      secretaryName: employee.displayName,
      remarks: cleanRemarks || 'Approved by Panchayat Secretary following Level-1 verification.',
      decidedAt: nowIso,
    };

    await db.ref(`certificateManagement/applications/${applicationId}`).update({
      applicationStatus: CERT_STATUSES.APPROVED,
      assignedSecretary: {
        uid: employee.uid,
        employeeId: employee.employeeId,
        name: employee.displayName,
      },
      approvalDetails,
      'timestamps/updatedAt': nowIso,
    });

    await Promise.all([
      appendApplicationHistory(db, {
        applicationId,
        referenceNumber: app.referenceNumber,
        action: 'SECRETARY_APPROVED',
        previousStatus: prevStatus,
        newStatus: CERT_STATUSES.APPROVED,
        employee,
        panchayatId: app.panchayatDetails?.panchayatId,
        remarks: approvalDetails.remarks,
      }),
      pushCitizenNotification(db, {
        referenceNumber: app.referenceNumber,
        applicationId,
        event: 'approved',
        title: 'Application Approved by Panchayat Secretary',
        message: `Your application (${app.referenceNumber}) has been formally approved by Panchayat Secretary (${employee.displayName}). Certificate generation is next.`,
        status: CERT_STATUSES.APPROVED,
      }),
    ]);

    return { ...app, applicationStatus: CERT_STATUSES.APPROVED, approvalDetails };
  }

  if (action === 'issue_certificate') {
    // Prevent duplicate certificate issuance!
    if (prevStatus === CERT_STATUSES.CERTIFICATE_ISSUED || app.certificateDetails?.driveFileId) {
      throw createHttpError(
        409,
        `Certificate ${app.certificateDetails?.certificateNumber || ''} has already been issued for this application. Duplicate issuance is blocked.`
      );
    }
    if (prevStatus !== CERT_STATUSES.APPROVED) {
      throw createHttpError(
        409,
        'Certificate generation requires prior Panchayat Secretary approval ("approved" status).'
      );
    }

    getAuthorizedDriveClient();

    const settingsSnap = await db.ref('certificateManagement/certificateSettings').get();
    const settings = settingsSnap.exists() ? settingsSnap.val() : DEFAULT_SETTINGS;

    const certificateNumber = generateCertificateNumber(app.panchayatDetails?.panchayatId);
    const issuedAt = nowIso;
    const validUntil = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();

    const pdfBuffer = await generateCertificatePdfBuffer({
      application: app,
      certificateNumber,
      issuedAt,
      validUntil,
      settings,
    });

    const folderInfo = await ensureCertificateApplicationFolder({
      districtId: app.panchayatDetails.districtId,
      districtName: app.panchayatDetails.districtName,
      mandalId: app.panchayatDetails.mandalId,
      mandalName: app.panchayatDetails.mandalName,
      panchayatId: app.panchayatDetails.panchayatId,
      panchayatName: app.panchayatDetails.panchayatName,
      applicationId: app.applicationId,
    });

    const pdfFileName = `${certificateNumber}.pdf`;
    const driveRes = await uploadFileToDrive({
      drive: folderInfo.drive,
      folderId: folderInfo.targetFolderId,
      fileName: pdfFileName,
      mimeType: 'application/pdf',
      buffer: pdfBuffer,
      description: `Issued Citizen Certificate ${certificateNumber} for Application ${app.referenceNumber}`,
    });

    const certificateDetails = {
      certificateNumber,
      driveFileId: driveRes.id,
      driveFolderId: folderInfo.targetFolderId,
      folderPath: folderInfo.folderPath,
      fileName: pdfFileName,
      mimeType: 'application/pdf',
      fileSize: pdfBuffer.length,
      issuedAt,
      validUntil,
      issuedByUid: employee.uid,
      issuedByEmployeeId: employee.employeeId,
      issuedByName: employee.displayName,
    };

    const publicVerifyRecord = {
      certificateNumber,
      referenceNumber: app.referenceNumber,
      certificateName: app.certificateType?.name,
      applicantName: app.applicantDetails?.fullName,
      panchayatName: app.panchayatDetails?.panchayatName,
      mandalName: app.panchayatDetails?.mandalName,
      districtName: app.panchayatDetails?.districtName,
      issuedAt,
      validUntil,
      status: 'issued',
    };

    await db.ref(`certificateManagement/applications/${applicationId}`).update({
      applicationStatus: CERT_STATUSES.CERTIFICATE_ISSUED,
      certificateDetails,
      'timestamps/updatedAt': nowIso,
      'timestamps/issuedAt': nowIso,
    });
    await db.ref(`certificateManagement/issuedCertificatesIndex/${certificateNumber}`).set(publicVerifyRecord);

    await Promise.all([
      appendApplicationHistory(db, {
        applicationId,
        referenceNumber: app.referenceNumber,
        action: 'CERTIFICATE_ISSUED',
        previousStatus: prevStatus,
        newStatus: CERT_STATUSES.CERTIFICATE_ISSUED,
        employee,
        panchayatId: app.panchayatDetails?.panchayatId,
        remarks: `Issued Certificate PDF (${certificateNumber}) stored in Google Drive.`,
      }),
      pushCitizenNotification(db, {
        referenceNumber: app.referenceNumber,
        applicationId,
        event: 'certificate_issued',
        title: 'Certificate Issued & Ready for Download',
        message: `Certificate No. ${certificateNumber} has been issued by ${app.panchayatDetails?.panchayatName} Gram Panchayat. You can now download your PDF certificate.`,
        status: CERT_STATUSES.CERTIFICATE_ISSUED,
      }),
    ]);

    return {
      ...app,
      applicationStatus: CERT_STATUSES.CERTIFICATE_ISSUED,
      certificateDetails,
    };
  }

  throw createHttpError(400, `Unsupported secretary action "${action}".`);
}

export async function streamApplicationDocumentForEmployee(employee, applicationId, docId, res, { inline = true } = {}) {
  const db = requireDb();
  const snap = await db.ref(`certificateManagement/applications/${applicationId}`).get();
  if (!snap.exists()) throw createHttpError(404, 'Application not found.');

  const app = snap.val();
  const roleKey = assertPanchayatEmployeeAccess(employee, app);

  if (
    roleKey === 'secretary' &&
    ![
      CERT_STATUSES.VERIFIED_PENDING_SECRETARY,
      CERT_STATUSES.APPROVED,
      CERT_STATUSES.CERTIFICATE_ISSUED,
      CERT_STATUSES.REJECTED,
    ].includes(app.applicationStatus)
  ) {
    throw createHttpError(403, 'Secretary cannot view documents for unverified applications.');
  }

  if (docId === 'issued-certificate') {
    if (!app.certificateDetails?.driveFileId) {
      throw createHttpError(404, 'Certificate has not been issued yet.');
    }
    return streamFileFromDrive(app.certificateDetails.driveFileId, res, {
      fileName: app.certificateDetails.fileName || 'certificate.pdf',
      mimeType: 'application/pdf',
      inline,
    });
  }

  const docMeta = app.uploadedDocuments?.[docId];
  if (!docMeta?.driveFileId) {
    throw createHttpError(404, 'Supporting document not found.');
  }

  return streamFileFromDrive(docMeta.driveFileId, res, {
    fileName: docMeta.fileName || 'document',
    mimeType: docMeta.mimeType || 'application/octet-stream',
    inline,
  });
}

/* ========================= SUPER ADMIN CONFIG SERVICE ========================= */

export async function listCertificateTypesForAdmin(employee) {
  const db = requireDb();
  await ensureCertificateBootstrap(db);
  const roleKey = normalizeRoleKey(employee?.role);
  if (roleKey !== 'super_admin') {
    throw createHttpError(403, 'Certificate configuration is restricted to Super Admin.');
  }
  const [typesSnap, settingsSnap] = await Promise.all([
    db.ref('certificateManagement/certificateTypes').get(),
    db.ref('certificateManagement/certificateSettings').get(),
  ]);
  return {
    types: typesSnap.exists() ? Object.values(typesSnap.val()) : [],
    settings: settingsSnap.exists() ? settingsSnap.val() : DEFAULT_SETTINGS,
  };
}

export async function saveCertificateTypeForAdmin(employee, body = {}) {
  const db = requireDb();
  if (normalizeRoleKey(employee?.role) !== 'super_admin') {
    throw createHttpError(403, 'Only Super Admin can configure certificate types.');
  }

  const name = sanitizeText(body.name, 140);
  if (!name) throw createHttpError(400, 'Certificate name is required.');

  const rawId = sanitizeText(body.typeId, 60).replace(/[^a-zA-Z0-9_-]/g, '_');
  const typeId =
    rawId ||
    `cert_${name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 32)}_${crypto.randomBytes(2).toString('hex')}`;

  const toLines = (v) =>
    Array.isArray(v)
      ? v.map((s) => sanitizeText(s, 220)).filter(Boolean)
      : String(v || '')
          .split(/\r?\n/)
          .map((s) => sanitizeText(s, 220))
          .filter(Boolean);

  const record = {
    typeId,
    name,
    category: sanitizeText(body.category || 'General Certificates', 80),
    description: sanitizeText(body.description, 500),
    eligibility: toLines(body.eligibility),
    requiredDocuments: toLines(body.requiredDocuments),
    instructions: toLines(body.instructions),
    processingDays: Math.max(1, Math.min(90, Number(body.processingDays || 7))),
    validityNote: sanitizeText(body.validityNote, 200),
    extraFields: Array.isArray(body.extraFields) ? body.extraFields : [],
    status: String(body.status || 'active').toLowerCase() === 'inactive' ? 'inactive' : 'active',
    updatedAt: new Date().toISOString(),
    updatedByEmployeeId: employee.employeeId,
  };

  await db.ref(`certificateManagement/certificateTypes/${typeId}`).set(record);
  return record;
}

export async function updateCertificateSettingsForAdmin(employee, body = {}) {
  const db = requireDb();
  if (normalizeRoleKey(employee?.role) !== 'super_admin') {
    throw createHttpError(403, 'Only Super Admin can update certificate settings.');
  }
  const settings = {
    issuingAuthorityPrefix: sanitizeText(body.issuingAuthorityPrefix || DEFAULT_SETTINGS.issuingAuthorityPrefix, 120),
    disclaimerText: sanitizeText(body.disclaimerText || DEFAULT_SETTINGS.disclaimerText, 500),
    defaultProcessingDays: Math.max(1, Math.min(60, Number(body.defaultProcessingDays || 7))),
    maxFileSizeMb: 10,
    updatedAt: new Date().toISOString(),
    updatedByEmployeeId: employee.employeeId,
  };
  await db.ref('certificateManagement/certificateSettings').set(settings);
  return settings;
}

/* ==================== UNIFIED PUBLIC SERVICES (COMPLAINT, APPOINTMENT, FEEDBACK) ==================== */

function toHyphenSlug(str) {
  return String(str || '').trim().replace(/\s+/g, '-');
}

export async function registerPublicComplaint(payload = {}) {
  const db = requireDb();

  const fullName = sanitizeText(payload.fullName, 140);
  const guardianRelation = sanitizeText(payload.guardianRelation || 'Guardian', 32);
  const guardianName = sanitizeText(payload.guardianName, 140);
  const aadhaarNumber = String(payload.aadhaarNumber || '').replace(/\D/g, '');
  const mobileNumber = normalizeMobile(payload.mobileNumber);
  const email = sanitizeText(payload.email || 'N/A', 140);
  const doorNumber = sanitizeText(payload.doorNumber, 40);
  const address = sanitizeText(payload.address, 400);
  const complaintType = sanitizeText(payload.complaintType, 80);
  const description = sanitizeText(payload.description, 1000);
  const incidentDate = sanitizeText(payload.incidentDate || new Date().toISOString().slice(0, 10), 20);
  const districtId = sanitizeText(payload.districtId, 120);
  const mandalId = sanitizeText(payload.mandalId, 120);
  const panchayatId = sanitizeText(payload.panchayatId, 120);

  if (!complaintType) throw createHttpError(400, 'Please select a complaint category.');
  if (fullName.length < 2) throw createHttpError(400, 'Citizen full name is required.');
  if (guardianName.length < 2) {
    throw createHttpError(400, 'Father / Husband / Guardian name is mandatory.');
  }
  if (!/^\d{12}$/.test(aadhaarNumber)) {
    throw createHttpError(400, 'Valid 12-digit Aadhaar Number is mandatory.');
  }
  if (!/^[6-9]\d{9}$/.test(mobileNumber)) {
    throw createHttpError(400, 'Valid 10-digit mobile number is required.');
  }
  if (description.length < 5) throw createHttpError(400, 'Please enter complaint description.');
  if (!districtId || !mandalId || !panchayatId) {
    throw createHttpError(400, 'District, Mandal, and Gram Panchayat selection is mandatory.');
  }

  const hierarchy = await resolveFirebaseLocationHierarchy({
    scopeLevel: 'village',
    districtId,
    mandalId,
    villageId: panchayatId,
  });

  const dSlug = toHyphenSlug(hierarchy.districtName || districtId);
  const mSlug = toHyphenSlug(hierarchy.mandalName || mandalId);
  const pSlug = toHyphenSlug(hierarchy.villageName || panchayatId);

  const applicationNumber = await generateStructuredAppNumber(db, {
    prefix: 'CM',
    districtName: hierarchy.districtName,
    mandalName: hierarchy.mandalName,
    villageName: hierarchy.villageName,
  });
  const nowIso = new Date().toISOString();

  const record = {
    applicationNumber,
    applicantDetails: {
      name: fullName,
      guardianRelation,
      guardianName,
      aadhaarNumber,
      aadhaarMasked: `XXXX-XXXX-${aadhaarNumber.slice(-4)}`,
      contactNumber: mobileNumber,
      emailId: email || 'N/A',
      doorNumber: doorNumber || 'N/A',
      fullAddress: address || hierarchy.villageName,
    },
    complaintMeta: {
      type: complaintType,
      description,
      incidentDate,
      attachmentUrl: '',
    },
    registryLog: {
      createdTime: nowIso,
      districtEnglish: hierarchy.districtName,
      mandalEnglish: hierarchy.mandalName,
      panchayatEnglish: hierarchy.villageName,
    },
    workflowApprovals: {
      user: 'submitted',
      verifier: 'pending',
      secretary: 'pending',
    },
  };

  const grievancePath = `${dSlug}/${mSlug}/${pSlug}/${applicationNumber}`;
  await Promise.all([
    db.ref(`grievance-details/${grievancePath}`).set(record),
    db.ref(`certificateManagement/referenceLookup/${applicationNumber}`).set(`CMP:${grievancePath}`),
  ]);

  return {
    applicationNumber,
    referenceNumber: applicationNumber,
    complaintType,
    citizenDetails: {
      fullName,
      guardianRelation,
      guardianName,
      aadhaarMasked: record.applicantDetails.aadhaarMasked,
      mobileNumber,
    },
    panchayatDetails: hierarchy,
    createdAt: nowIso,
    status: 'submitted',
  };
}

export async function bookCitizenAppointment(payload = {}) {
  const db = requireDb();

  const fullName = sanitizeText(payload.fullName, 140);
  const mobileNumber = normalizeMobile(payload.mobileNumber);
  const email = sanitizeText(payload.email, 140).toLowerCase();
  const aadhaarNumber = String(payload.aadhaarNumber || '').replace(/\D/g, '');
  const officialRole = sanitizeText(payload.officialRole, 100);
  const preferredDate = sanitizeText(payload.preferredDate, 25);
  const timeSlot = sanitizeText(payload.timeSlot, 60);
  const purpose = sanitizeText(payload.purpose, 400);
  const districtId = sanitizeText(payload.districtId, 120);
  const mandalId = sanitizeText(payload.mandalId, 120);
  const panchayatId = sanitizeText(payload.panchayatId, 120);

  if (!officialRole) throw createHttpError(400, 'Please select an official / desk.');
  if (!timeSlot) throw createHttpError(400, 'Please select a preferred time slot.');
  if (fullName.length < 2) throw createHttpError(400, 'Citizen full name is required.');
  if (aadhaarNumber && !/^\d{12}$/.test(aadhaarNumber)) {
    throw createHttpError(400, 'Aadhaar number must be 12 digits.');
  }
  if (!/^[6-9]\d{9}$/.test(mobileNumber)) {
    throw createHttpError(400, 'Valid 10-digit mobile number is required.');
  }
  if (!preferredDate) throw createHttpError(400, 'Preferred appointment date is required.');
  if (purpose.length < 4) throw createHttpError(400, 'Purpose of visit is required.');
  if (!districtId || !mandalId || !panchayatId) {
    throw createHttpError(400, 'District, Mandal, and Gram Panchayat selection is mandatory.');
  }

  const hierarchy = await resolveFirebaseLocationHierarchy({
    scopeLevel: 'village',
    districtId,
    mandalId,
    villageId: panchayatId,
  });

  const appointmentId = `APT_${Date.now()}_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const appointmentNumber = await generateStructuredAppNumber(db, {
    prefix: 'AP',
    districtName: hierarchy.districtName,
    mandalName: hierarchy.mandalName,
    villageName: hierarchy.villageName,
  });
  const nowIso = new Date().toISOString();

  const record = {
    appointmentId,
    appointmentNumber,
    fullName,
    mobileNumber,
    email,
    aadhaarMasked: aadhaarNumber ? `XXXX-XXXX-${aadhaarNumber.slice(-4)}` : null,
    officialRole,
    preferredDate,
    timeSlot,
    purpose,
    panchayatDetails: {
      districtId: hierarchy.districtId,
      districtName: hierarchy.districtName,
      mandalId: hierarchy.mandalId,
      mandalName: hierarchy.mandalName,
      panchayatId,
      panchayatName: hierarchy.villageName,
    },
    status: 'booked',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await Promise.all([
    db.ref(`citizenAppointments/${appointmentId}`).set(record),
    db.ref(`certificateManagement/referenceLookup/${appointmentNumber}`).set(`APT:${appointmentId}`),
  ]);

  return record;
}

export async function submitCitizenFeedback(payload = {}) {
  const db = requireDb();

  const fullName = sanitizeText(payload.fullName, 140);
  const mobileNumber = normalizeMobile(payload.mobileNumber);
  const email = sanitizeText(payload.email, 140).toLowerCase();
  const category = sanitizeText(payload.category, 80);
  const rating = Math.min(5, Math.max(1, Number(payload.rating || 5)));
  const comments = sanitizeText(payload.comments, 800);
  const districtId = sanitizeText(payload.districtId, 120);
  const mandalId = sanitizeText(payload.mandalId, 120);
  const panchayatId = sanitizeText(payload.panchayatId, 120);

  if (!category) throw createHttpError(400, 'Please select a feedback category.');
  if (fullName.length < 2) throw createHttpError(400, 'Citizen full name is required.');
  if (!/^[6-9]\d{9}$/.test(mobileNumber)) {
    throw createHttpError(400, 'Valid 10-digit mobile number is required.');
  }
  if (comments.length < 5) throw createHttpError(400, 'Please enter your feedback comments.');

  let hierarchy = { districtName: 'AP', mandalName: 'GN', villageName: 'AP' };
  if (districtId && mandalId && panchayatId) {
    hierarchy = await resolveFirebaseLocationHierarchy({
      scopeLevel: 'village',
      districtId,
      mandalId,
      villageId: panchayatId,
    }).catch(() => hierarchy);
  }

  const feedbackId = `FB_${Date.now()}_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const feedbackNumber = await generateStructuredAppNumber(db, {
    prefix: 'FB',
    districtName: hierarchy.districtName,
    mandalName: hierarchy.mandalName,
    villageName: hierarchy.villageName,
  });
  const nowIso = new Date().toISOString();

  const record = {
    feedbackId,
    feedbackNumber,
    fullName,
    mobileNumber,
    email,
    category,
    rating,
    comments,
    districtId: districtId || null,
    mandalId: mandalId || null,
    panchayatId: panchayatId || null,
    panchayatDetails: {
      districtName: hierarchy.districtName,
      mandalName: hierarchy.mandalName,
      panchayatName: hierarchy.villageName,
    },
    createdAt: nowIso,
  };

  await Promise.all([
    db.ref(`citizenFeedback/${feedbackId}`).set(record),
    db.ref(`certificateManagement/referenceLookup/${feedbackNumber}`).set(`FB:${feedbackId}`),
  ]);
  return record;
}

export async function streamCitizenAcknowledgementPdf({ referenceNumber, mobileNumber }, res) {
  const db = requireDb();
  const refClean = sanitizeText(referenceNumber, 40).toUpperCase();
  const mobileClean = normalizeMobile(mobileNumber);

  if (!refClean) throw createHttpError(400, 'Application / Reference Number is required.');
  if (!/^[6-9]\d{9}$/.test(mobileClean)) {
    throw createHttpError(400, 'Valid 10-digit mobile number is required.');
  }

  const lookupVal = (await db.ref(`certificateManagement/referenceLookup/${refClean}`).get().catch(() => null))?.val();
  let pdfData = null;

  if (typeof lookupVal === 'string' && lookupVal.startsWith('SR:')) {
    const srSnap = await db.ref(`certificateManagement/serviceRequests/${lookupVal.slice(3)}`).get();
    if (!srSnap.exists()) throw createHttpError(404, `Service Request "${refClean}" not found.`);
    const sr = srSnap.val();
    if (normalizeMobile(sr.citizenDetails?.mobileNumber) !== mobileClean) {
      throw createHttpError(403, 'Mobile number does not match this Service Request.');
    }
    pdfData = {
      title: 'CITIZEN SERVICE REQUEST ACKNOWLEDGEMENT',
      applicationTypeLabel: 'Service Request (SR)',
      referenceNumber: sr.serviceRequestNumber,
      submittedAt: sr.createdAt,
      citizenName: sr.citizenDetails?.fullName,
      guardianRelation: sr.citizenDetails?.guardianRelation,
      guardianName: sr.citizenDetails?.guardianName,
      aadhaarMasked: sr.citizenDetails?.aadhaarMasked,
      mobileNumber: sr.citizenDetails?.mobileNumber,
      email: sr.citizenDetails?.email,
      address: `${sr.citizenDetails?.address || ''}${sr.citizenDetails?.ward ? ` (Ward: ${sr.citizenDetails.ward})` : ''}`,
      panchayatDetails: sr.panchayatDetails,
      summaryRows: [
        ['Requested Service / Certificate', sr.certificateType?.name],
        ['Category', sr.certificateType?.category],
        ['Purpose / Notes', sr.citizenDetails?.notes || '—'],
      ],
      nextStepsText:
        'Carry your original supporting documents to your Grama Sachivalayam. The Computer Operator / Verifier will enter your official Certificate Application and forward through Verifier -> Panchayat Secretary approval.',
    };
  } else if (typeof lookupVal === 'string' && lookupVal.startsWith('CMP:')) {
    const cSnap = await db.ref(`grievance-details/${lookupVal.slice(4)}`).get();
    if (!cSnap.exists()) throw createHttpError(404, `Complaint "${refClean}" not found.`);
    const cmp = cSnap.val();
    if (normalizeMobile(cmp.applicantDetails?.contactNumber) !== mobileClean) {
      throw createHttpError(403, 'Mobile number does not match this Complaint.');
    }
    pdfData = {
      title: 'CITIZEN COMPLAINT ACKNOWLEDGEMENT LETTER',
      applicationTypeLabel: 'Public Complaint',
      referenceNumber: cmp.applicationNumber,
      submittedAt: cmp.registryLog?.createdTime,
      citizenName: cmp.applicantDetails?.name,
      guardianRelation: cmp.applicantDetails?.guardianRelation,
      guardianName: cmp.applicantDetails?.guardianName,
      aadhaarMasked: cmp.applicantDetails?.aadhaarMasked || cmp.applicantDetails?.aadhaarNumber,
      mobileNumber: cmp.applicantDetails?.contactNumber,
      email: cmp.applicantDetails?.emailId,
      address: `${cmp.applicantDetails?.doorNumber ? `Door ${cmp.applicantDetails.doorNumber}, ` : ''}${cmp.applicantDetails?.fullAddress || ''}`,
      panchayatDetails: {
        districtName: cmp.registryLog?.districtEnglish,
        mandalName: cmp.registryLog?.mandalEnglish,
        panchayatName: cmp.registryLog?.panchayatEnglish,
      },
      summaryRows: [
        ['Complaint Category', cmp.complaintMeta?.type],
        ['Incident Date', cmp.complaintMeta?.incidentDate],
        ['Complaint Description', cmp.complaintMeta?.description],
      ],
      nextStepsText:
        'Your complaint has been queued in the Gram Panchayat Verifications & Approvals Queue. Track live resolution status online using this Reference Number.',
    };
  } else if (typeof lookupVal === 'string' && lookupVal.startsWith('APT:')) {
    const aSnap = await db.ref(`citizenAppointments/${lookupVal.slice(4)}`).get();
    if (!aSnap.exists()) throw createHttpError(404, `Appointment "${refClean}" not found.`);
    const apt = aSnap.val();
    if (normalizeMobile(apt.mobileNumber) !== mobileClean) {
      throw createHttpError(403, 'Mobile number does not match this Appointment.');
    }
    pdfData = {
      title: 'GRAMA SACHIVALAYAM APPOINTMENT ACKNOWLEDGEMENT',
      applicationTypeLabel: 'Appointment Booking',
      referenceNumber: apt.appointmentNumber,
      submittedAt: apt.createdAt,
      citizenName: apt.fullName,
      guardianName: '—',
      aadhaarMasked: apt.aadhaarMasked || 'Not Provided',
      mobileNumber: apt.mobileNumber,
      email: apt.email || '—',
      address: '—',
      panchayatDetails: apt.panchayatDetails,
      summaryRows: [
        ['Official Desk', apt.officialRole],
        ['Preferred Date & Slot', `${apt.preferredDate} (${apt.timeSlot})`],
        ['Purpose of Visit', apt.purpose],
      ],
      nextStepsText:
        'Present this Appointment Reference Number at the Grama Sachivalayam helpdesk during your selected time slot.',
    };
  } else if (typeof lookupVal === 'string' && lookupVal.startsWith('FB:')) {
    const fSnap = await db.ref(`citizenFeedback/${lookupVal.slice(3)}`).get();
    if (!fSnap.exists()) throw createHttpError(404, `Feedback "${refClean}" not found.`);
    const fb = fSnap.val();
    if (normalizeMobile(fb.mobileNumber) !== mobileClean) {
      throw createHttpError(403, 'Mobile number does not match this Feedback.');
    }
    pdfData = {
      title: 'CITIZEN FEEDBACK ACKNOWLEDGEMENT',
      applicationTypeLabel: 'Feedback Submission',
      referenceNumber: fb.feedbackNumber,
      submittedAt: fb.createdAt,
      citizenName: fb.fullName,
      guardianName: '—',
      aadhaarMasked: 'N/A',
      mobileNumber: fb.mobileNumber,
      email: fb.email || '—',
      address: '—',
      panchayatDetails: fb.panchayatDetails || {},
      summaryRows: [
        ['Feedback Category', fb.category],
        ['Rating Given', `${fb.rating} / 5`],
        ['Comments', fb.comments],
      ],
      nextStepsText: 'Thank you for submitting feedback to help improve Mana Ooru public services.',
    };
  } else {
    // Support official Certificate Application reference (e.g. CAEGGOVA26121601)
    let app = null;
    if (typeof lookupVal === 'string' && lookupVal) {
      const aSnap = await db.ref(`certificateManagement/applications/${lookupVal}`).get().catch(() => null);
      if (aSnap?.exists()) app = aSnap.val();
    }
    if (app) {
      if (normalizeMobile(app.applicantDetails?.mobileNumber) !== mobileClean) {
        throw createHttpError(403, 'Mobile number does not match this Certificate Application.');
      }
      pdfData = {
        title: 'CERTIFICATE APPLICATION ACKNOWLEDGEMENT',
        applicationTypeLabel: 'Official Certificate Application',
        referenceNumber: app.referenceNumber,
        submittedAt: app.timestamps?.createdAt,
        citizenName: app.applicantDetails?.fullName,
        guardianRelation: app.applicantDetails?.guardianRelation,
        guardianName: app.applicantDetails?.guardianName,
        aadhaarMasked: app.applicantDetails?.aadhaarMasked || 'Verified',
        mobileNumber: app.applicantDetails?.mobileNumber,
        email: app.applicantDetails?.email || '—',
        address: `${app.applicantDetails?.address || ''}${app.applicantDetails?.ward ? ` (Ward: ${app.applicantDetails.ward})` : ''}`,
        panchayatDetails: app.panchayatDetails || {},
        summaryRows: [
          ['Certificate Type', app.certificateType?.name],
          ['Current Status', app.applicationStatus],
          ['Service Request Ref', app.serviceRequestNumber || 'Direct Entry'],
        ],
        nextStepsText:
          'Application is in the Grama Sachivalayam two-level Verifier -> Panchayat Secretary workflow. Track live status online using this Reference Number.',
      };
    }
  }

  if (!pdfData) {
    throw createHttpError(404, `No citizen submission record found for "${refClean}".`);
  }

  const pdfBuffer = await generateAcknowledgementPdfBuffer(pdfData);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `attachment; filename="Acknowledgement_${refClean}.pdf"`);
  res.setHeader('Cache-Control', 'private, no-store');
  return res.end(pdfBuffer);
}
