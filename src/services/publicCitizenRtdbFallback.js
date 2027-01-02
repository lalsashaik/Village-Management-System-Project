import { get, ref, runTransaction, set } from 'firebase/database';
import { database } from '../config/firebase';
import {
  getDistricts,
  getMandalsByDistrict,
  getPanchayatsByMandal,
} from './locationService';
import { translateTextsResilient } from '../utils/clientTeluguTranslate';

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

function toHyphenSlug(str) {
  return String(str || '')
    .trim()
    .replace(/[.#$\s[\]/]+/g, '-');
}

function makeClientRandomId(prefix) {
  const rnd = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}_${Date.now()}_${rnd}`;
}

function getFinancialYearLabel(date = new Date()) {
  const m = date.getMonth() + 1;
  const y = date.getFullYear();
  const startYear = m >= 4 ? y : y - 1;
  const endShort = String(startYear + 1).slice(-2);
  return `${startYear}-${endShort}`;
}

export function isNocCertificateItem(item = {}) {
  const combined = `${item.id || ''} ${item.typeId || ''} ${item.serviceId || ''} ${item.name || ''} ${item.serviceName || ''} ${item.title || ''} ${item.category || ''}`;
  return /\bnoc\b|no\s*objection|cert_panchayat_noc/i.test(combined);
}

export const FALLBACK_NOC_CERTIFICATE = {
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
  status: 'active',
};

async function resolveLocationHierarchyClient(districtId, mandalId, panchayatId) {
  const cleanD = sanitizeText(districtId, 120);
  const cleanM = sanitizeText(mandalId, 120);
  const cleanP = sanitizeText(panchayatId, 120);

  const [distRes, mndRes, panRes] = await Promise.all([
    getDistricts().catch(() => ({ items: [] })),
    getMandalsByDistrict(cleanD).catch(() => ({ items: [] })),
    getPanchayatsByMandal(cleanD, cleanM).catch(() => ({ items: [] })),
  ]);

  const dObj = (distRes.items || []).find((d) => d.districtId === cleanD) || {};
  const mObj = (mndRes.items || []).find((m) => m.mandalId === cleanM) || {};
  const pObj = (panRes.items || []).find((p) => p.panchayatId === cleanP) || {};

  const districtName = dObj.districtName || cleanD || 'AP';
  const mandalName = mObj.mandalName || cleanM || 'Mandal';
  const villageName = pObj.panchayatName || cleanP || 'Village';

  return {
    stateId: 'andhra_pradesh',
    districtId: dObj.districtId || cleanD,
    districtName,
    districtNameTe: dObj.districtNameTe || districtName,
    mandalId: mObj.mandalId || cleanM,
    mandalName,
    mandalNameTe: mObj.mandalNameTe || mandalName,
    panchayatId: pObj.panchayatId || cleanP,
    panchayatName: villageName,
    panchayatNameTe: pObj.panchayatNameTe || villageName,
    villageId: pObj.panchayatId || cleanP,
    villageName,
    villageNameTe: pObj.panchayatNameTe || villageName,
  };
}

async function generateStructuredRefClient({ prefix, districtName, mandalName, villageName }) {
  const dd = buildLocationTwoLetters(districtName);
  const mm = buildLocationTwoLetters(mandalName);
  const vv = buildLocationTwoLetters(villageName);
  const base = `${String(prefix || 'AP').toUpperCase()}-${dd}-${mm}-${vv}-`;

  try {
    const counterRef = ref(database, `certificateManagement/referenceCounters/${base}`);
    const tx = await runTransaction(counterRef, (curr) => (Number(curr) || 0) + 1);
    const serial = String(tx.snapshot.val() || 1).padStart(2, '0');
    return `${base}${serial}`;
  } catch {
    const fallbackSerial = String(Math.floor(1000 + Math.random() * 8999));
    return `${base}${fallbackSerial}`;
  }
}

export async function submitPublicServiceRequestRtdb(payload = {}) {
  const certificateTypeId = sanitizeText(payload.certificateTypeId, 120);
  const fullName = sanitizeText(payload.fullName, 140);
  const guardianRelation = sanitizeText(payload.guardianRelation, 32);
  const guardianName = sanitizeText(payload.guardianName, 140);
  const aadhaarNumber = String(payload.aadhaarNumber || '').replace(/\D/g, '');
  const mobileNumber = normalizeMobile(payload.mobileNumber);
  const email = sanitizeText(payload.email, 140).toLowerCase();
  const address = sanitizeText(payload.address, 400);
  const ward = sanitizeText(payload.ward, 60);
  const notes = sanitizeText(payload.notes, 500);
  const districtId = sanitizeText(payload.districtId, 120);
  const mandalId = sanitizeText(payload.mandalId, 120);
  const panchayatId = sanitizeText(payload.panchayatId, 120);

  if (!certificateTypeId) throw new Error('Please select NOC / Service type.');
  if (fullName.length < 2) throw new Error('Citizen full name is required.');
  if (!guardianRelation || guardianName.length < 2) {
    throw new Error('Father / Husband / Guardian relation and name are mandatory.');
  }
  if (!/^\d{12}$/.test(aadhaarNumber)) {
    throw new Error('Valid 12-digit Aadhaar Number is mandatory.');
  }
  if (!/^[6-9]\d{9}$/.test(mobileNumber)) {
    throw new Error('Valid 10-digit Indian phone number is required.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Valid Email ID is mandatory.');
  }
  if (!districtId || !mandalId || !panchayatId) {
    throw new Error('District, Mandal, and Gram Panchayat selection is mandatory.');
  }

  let certType = null;
  try {
    const snap = await get(ref(database, `certificateManagement/certificateTypes/${certificateTypeId}`));
    if (snap.exists() && String(snap.val()?.status).toLowerCase() === 'active') {
      certType = snap.val();
    }
  } catch {
    // Fall back below
  }

  if (!certType && isNocCertificateItem({ id: certificateTypeId })) {
    certType = FALLBACK_NOC_CERTIFICATE;
  }
  if (!certType || !isNocCertificateItem({ ...certType, id: certificateTypeId })) {
    throw new Error('Only Gram Panchayat NOC service request is currently active.');
  }

  const hierarchy = await resolveLocationHierarchyClient(districtId, mandalId, panchayatId);
  const requestId = makeClientRandomId('SR');
  const serviceRequestNumber = await generateStructuredRefClient({
    prefix: 'SR',
    districtName: hierarchy.districtName,
    mandalName: hierarchy.mandalName,
    villageName: hierarchy.villageName,
  });
  const nowIso = new Date().toISOString();

  const reqRecord = {
    requestId,
    serviceRequestNumber,
    panchayatId: hierarchy.panchayatId,
    districtId: hierarchy.districtId,
    mandalId: hierarchy.mandalId,
    certificateType: {
      typeId: certType.typeId || certificateTypeId,
      name: certType.name,
      category: certType.category || 'Civic & Infrastructure',
    },
    citizenDetails: {
      fullName,
      guardianRelation,
      guardianName,
      aadhaarNumber,
      aadhaarMasked: `XXXX-XXXX-${aadhaarNumber.slice(-4)}`,
      mobileNumber,
      email,
      address: address || hierarchy.villageName,
      ward,
      notes,
    },
    panchayatDetails: {
      stateId: 'andhra_pradesh',
      districtId: hierarchy.districtId,
      districtName: hierarchy.districtName,
      districtNameTe: hierarchy.districtNameTe,
      mandalId: hierarchy.mandalId,
      mandalName: hierarchy.mandalName,
      mandalNameTe: hierarchy.mandalNameTe,
      panchayatId: hierarchy.panchayatId,
      panchayatName: hierarchy.villageName,
      panchayatNameTe: hierarchy.villageNameTe,
      villageId: hierarchy.villageId,
    },
    status: 'requested',
    linkedApplicationId: null,
    linkedReferenceNumber: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const notifId = makeClientRandomId('NTF');
  await Promise.all([
    set(ref(database, `certificateManagement/serviceRequests/${requestId}`), reqRecord),
    set(ref(database, `certificateManagement/referenceLookup/${serviceRequestNumber}`), `SR:${requestId}`),
    set(ref(database, `certificateManagement/citizenNotifications/${serviceRequestNumber}/${notifId}`), {
      notifId,
      referenceNumber: serviceRequestNumber,
      applicationId: requestId,
      event: 'service_request_raised',
      title: 'Citizen Service Request Raised',
      message: `Your NOC Service Request (${serviceRequestNumber}) has been registered at ${hierarchy.villageName} Grama Sachivalayam. Please carry your supporting documents for Level-1 verification.`,
      status: 'requested',
      timestamp: nowIso,
    }),
  ]);

  return reqRecord;
}

const VALID_AD_TYPES = new Set([
  'commercial',
  'political',
  'social_service',
  'religious',
  'private_function',
  'other',
]);
const VALID_MATERIALS = new Set([
  'cloth',
  'eco_biodegradable',
  'flex',
  'board_hoarding',
  'other',
]);

export async function submitPublicAdvertisementRtdb(payload = {}) {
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

  if (applicantCategory !== 'individual' && applicantCategory !== 'organization') {
    throw new Error('Please select Applicant Category (Individual or Organization).');
  }
  if (applicantCategory === 'organization' && organizationName.length < 2) {
    throw new Error('Organization / Shop / Group Name is required.');
  }
  if (applicantName.length < 2) {
    throw new Error(
      applicantCategory === 'organization'
        ? 'Authorized Representative Full Name is required.'
        : 'Applicant Full Name is required.'
    );
  }
  if (applicantCategory === 'individual' && (!guardianRelation || guardianName.length < 2)) {
    throw new Error('Guardian relation and Father / Husband / Guardian Name are required for individuals.');
  }
  if (!/^\d{12}$/.test(aadhaarNumber)) {
    throw new Error('Valid 12-digit Aadhaar Number is mandatory.');
  }
  if (!/^[6-9]\d{9}$/.test(mobileNumber)) {
    throw new Error('Valid 10-digit Indian phone number is required.');
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Please enter a valid Email ID.');
  }
  if (address.length < 4) throw new Error('Applicant address is required.');
  if (!VALID_AD_TYPES.has(adType)) throw new Error('Please select a valid Advertisement Type.');
  if (!VALID_MATERIALS.has(bannerMaterial)) throw new Error('Please select a valid Banner Material.');
  if (!Number.isFinite(widthFt) || widthFt <= 0 || !Number.isFinite(heightFt) || heightFt <= 0) {
    throw new Error('Valid banner width and height (in feet) are required.');
  }
  if (proposedLocation.length < 2) throw new Error('Proposed Main Center / Display Location is required.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate) || !/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
    throw new Error('Valid Display From Date and To Date are required.');
  }
  const startMs = Date.parse(fromDate);
  const endMs = Date.parse(toDate);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) {
    throw new Error('End date must be on or after Start date.');
  }
  if (!declarationAccepted) {
    throw new Error('You must accept the Panchayat banner declaration & 24-hour removal undertaking.');
  }

  const districtId = sanitizeText(payload.districtId, 120);
  const mandalId = sanitizeText(payload.mandalId, 120);
  const panchayatId = sanitizeText(payload.panchayatId, 120);
  if (!districtId || !mandalId || !panchayatId) {
    throw new Error('District, Mandal, and Gram Panchayat are mandatory.');
  }

  const totalDays = Math.max(1, Math.round((endMs - startMs) / (24 * 60 * 60 * 1000)) + 1);
  const areaSqFt = Number((widthFt * heightFt).toFixed(2));
  const totalAreaSqFt = Number((areaSqFt * bannerCount).toFixed(2));

  const hierarchy = await resolveLocationHierarchyClient(districtId, mandalId, panchayatId);

  // Translate any blank Telugu fields before saving to RTDB
  const textsToTranslate = [];
  const modes = {};
  const need = (enVal, teVal, mode) => {
    const cleanEn = sanitizeText(enVal, 400);
    const cleanTe = sanitizeText(teVal, 400);
    if (!cleanTe && cleanEn) {
      textsToTranslate.push(cleanEn);
      modes[cleanEn] = mode;
    }
    return { cleanEn, cleanTe };
  };

  need(applicantCategory === 'organization' ? organizationName : '', payload.organizationNameTe, 'name');
  need(applicantName, payload.applicantNameTe, 'name');
  need(guardianName, payload.guardianNameTe, 'name');
  need(address, payload.addressTe, 'address');
  need(proposedLocation, payload.proposedLocationTe, 'location');
  need(purposeNote, payload.purposeNoteTe, 'general');
  need(bannerMaterial === 'other' ? otherMaterialNote : '', payload.otherMaterialNoteTe, 'general');

  const trMap = textsToTranslate.length > 0 ? await translateTextsResilient(textsToTranslate, modes) : {};

  const applicationId = makeClientRandomId('AD');
  const referenceNumber = await generateStructuredRefClient({
    prefix: 'AD',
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
    sourceChannel: 'public_portal',
    enteredByEmployee: null,
    districtId: hierarchy.districtId,
    mandalId: hierarchy.mandalId,
    panchayatId: hierarchy.panchayatId,
    villageId: hierarchy.villageId,
    applicantDetails: {
      applicantCategory,
      organizationName: applicantCategory === 'organization' ? organizationName : '',
      organizationNameTe:
        applicantCategory === 'organization'
          ? sanitizeText(payload.organizationNameTe, 160) || trMap[organizationName] || organizationName
          : '',
      organizationDesignation: applicantCategory === 'organization' ? organizationDesignation : '',
      applicantName,
      applicantNameTe:
        sanitizeText(payload.applicantNameTe, 160) || trMap[applicantName] || applicantName,
      guardianRelation,
      guardianName,
      guardianNameTe: guardianName
        ? sanitizeText(payload.guardianNameTe, 140) || trMap[guardianName] || guardianName
        : '',
      aadhaarNumber,
      aadhaarMasked: `XXXX-XXXX-${aadhaarNumber.slice(-4)}`,
      mobileNumber,
      email,
      address,
      addressTe: sanitizeText(payload.addressTe, 400) || trMap[address] || address,
    },
    bannerDetails: {
      adType,
      bannerMaterial,
      otherMaterialNote: bannerMaterial === 'other' ? otherMaterialNote : '',
      otherMaterialNoteTe:
        bannerMaterial === 'other'
          ? sanitizeText(payload.otherMaterialNoteTe, 120) || trMap[otherMaterialNote] || otherMaterialNote
          : '',
      purposeNote,
      purposeNoteTe: purposeNote
        ? sanitizeText(payload.purposeNoteTe, 240) || trMap[purposeNote] || purposeNote
        : '',
      widthFt,
      heightFt,
      bannerCount,
      areaSqFt,
      totalAreaSqFt,
      proposedLocation,
      proposedLocationTe:
        sanitizeText(payload.proposedLocationTe, 240) || trMap[proposedLocation] || proposedLocation,
      approvedLocation: proposedLocation,
      approvedLocationTe:
        sanitizeText(payload.proposedLocationTe, 240) || trMap[proposedLocation] || proposedLocation,
      fromDate,
      toDate,
      totalDays,
      declarationAccepted: true,
    },
    panchayatDetails: {
      stateId: 'andhra_pradesh',
      districtId: hierarchy.districtId,
      districtName: hierarchy.districtName,
      districtNameTe: hierarchy.districtNameTe,
      mandalId: hierarchy.mandalId,
      mandalName: hierarchy.mandalName,
      mandalNameTe: hierarchy.mandalNameTe,
      panchayatId: hierarchy.panchayatId,
      panchayatName: hierarchy.villageName,
      panchayatNameTe: hierarchy.villageNameTe,
      villageId: hierarchy.villageId,
    },
    applicationStatus: 'pending_verifier',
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
    },
    timestamps: {
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const logId = makeClientRandomId('ADH');
  await Promise.all([
    set(ref(database, `advertisementPermissions/applications/${applicationId}`), record),
    set(ref(database, `certificateManagement/referenceLookup/${referenceNumber}`), `AD:${applicationId}`),
    set(ref(database, `advertisementPermissions/history/${applicationId}/${logId}`), {
      logId,
      applicationId,
      referenceNumber,
      action: 'SUBMITTED',
      previousStatus: null,
      newStatus: 'pending_verifier',
      actorName: applicantName,
      actorRole: 'Citizen',
      panchayatId: hierarchy.panchayatId,
      remarks: 'Submitted online via Mana Ooru Portal',
      timestamp: nowIso,
    }),
  ]);

  return record;
}

export async function submitPublicComplaintRtdb(payload = {}) {
  const fullName = sanitizeText(payload.fullName, 140);
  const guardianRelation = sanitizeText(payload.guardianRelation || 'Father/Guardian', 32);
  const guardianName = sanitizeText(payload.guardianName, 140);
  const aadhaarNumber = String(payload.aadhaarNumber || '').replace(/\D/g, '');
  const mobileNumber = normalizeMobile(payload.mobileNumber);
  const email = sanitizeText(payload.email, 140).toLowerCase();
  const doorNumber = sanitizeText(payload.doorNumber, 40);
  const address = sanitizeText(payload.address, 400);
  const complaintType = sanitizeText(payload.complaintType, 100);
  const incidentDate = sanitizeText(payload.incidentDate, 30) || new Date().toISOString().slice(0, 10);
  const description = sanitizeText(payload.description, 1500);
  const districtId = sanitizeText(payload.districtId, 120);
  const mandalId = sanitizeText(payload.mandalId, 120);
  const panchayatId = sanitizeText(payload.panchayatId, 120);

  if (!complaintType) throw new Error('Please select a complaint category.');
  if (fullName.length < 2) throw new Error('Citizen full name is required.');
  if (guardianName.length < 2) throw new Error('Father / Husband / Guardian name is mandatory.');
  if (!/^\d{12}$/.test(aadhaarNumber)) throw new Error('Valid 12-digit Aadhaar Number is mandatory.');
  if (!/^[6-9]\d{9}$/.test(mobileNumber)) throw new Error('Valid 10-digit mobile number is required.');
  if (description.length < 5) throw new Error('Please enter complaint description.');
  if (!districtId || !mandalId || !panchayatId) {
    throw new Error('District, Mandal, and Gram Panchayat selection is mandatory.');
  }

  const hierarchy = await resolveLocationHierarchyClient(districtId, mandalId, panchayatId);
  const dSlug = toHyphenSlug(hierarchy.districtName || districtId);
  const mSlug = toHyphenSlug(hierarchy.mandalName || mandalId);
  const pSlug = toHyphenSlug(hierarchy.villageName || panchayatId);

  const applicationNumber = await generateStructuredRefClient({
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
    set(ref(database, `grievance-details/${grievancePath}`), record),
    set(ref(database, `certificateManagement/referenceLookup/${applicationNumber}`), `CMP:${grievancePath}`),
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
      address: record.applicantDetails.fullAddress,
    },
    panchayatDetails: hierarchy,
    createdAt: nowIso,
    status: 'submitted',
  };
}

export async function submitCitizenAppointmentRtdb(payload = {}) {
  const fullName = sanitizeText(payload.fullName, 140);
  const mobileNumber = normalizeMobile(payload.mobileNumber);
  const email = sanitizeText(payload.email, 140).toLowerCase();
  const aadhaarNumber = String(payload.aadhaarNumber || '').replace(/\D/g, '');
  const officialRole = sanitizeText(payload.officialRole, 100);
  const preferredDate = sanitizeText(payload.preferredDate, 30);
  const timeSlot = sanitizeText(payload.timeSlot, 60);
  const purpose = sanitizeText(payload.purpose, 400);
  const districtId = sanitizeText(payload.districtId, 120);
  const mandalId = sanitizeText(payload.mandalId, 120);
  const panchayatId = sanitizeText(payload.panchayatId, 120);

  if (fullName.length < 2) throw new Error('Citizen full name is required.');
  if (!/^[6-9]\d{9}$/.test(mobileNumber)) throw new Error('Valid 10-digit mobile number is required.');
  if (!officialRole) throw new Error('Please select official / desk.');
  if (!preferredDate || !timeSlot) throw new Error('Please select preferred date and time slot.');
  if (purpose.length < 4) throw new Error('Please describe visit purpose.');
  if (!districtId || !mandalId || !panchayatId) {
    throw new Error('District, Mandal, and Gram Panchayat selection is mandatory.');
  }

  const hierarchy = await resolveLocationHierarchyClient(districtId, mandalId, panchayatId);
  const appointmentId = makeClientRandomId('APT');
  const appointmentNumber = await generateStructuredRefClient({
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
      districtNameTe: hierarchy.districtNameTe,
      mandalId: hierarchy.mandalId,
      mandalName: hierarchy.mandalName,
      mandalNameTe: hierarchy.mandalNameTe,
      panchayatId: hierarchy.panchayatId,
      panchayatName: hierarchy.villageName,
      panchayatNameTe: hierarchy.villageNameTe,
    },
    status: 'booked',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await Promise.all([
    set(ref(database, `citizenAppointments/${appointmentId}`), record),
    set(ref(database, `certificateManagement/referenceLookup/${appointmentNumber}`), `APT:${appointmentId}`),
  ]);

  return record;
}

export async function submitCitizenFeedbackRtdb(payload = {}) {
  const fullName = sanitizeText(payload.fullName, 140);
  const mobileNumber = normalizeMobile(payload.mobileNumber);
  const email = sanitizeText(payload.email, 140).toLowerCase();
  const category = sanitizeText(payload.category, 80);
  const rating = Math.min(5, Math.max(1, Number(payload.rating || 5)));
  const comments = sanitizeText(payload.comments, 800);
  const districtId = sanitizeText(payload.districtId, 120);
  const mandalId = sanitizeText(payload.mandalId, 120);
  const panchayatId = sanitizeText(payload.panchayatId, 120);

  if (!category) throw new Error('Please select a feedback category.');
  if (fullName.length < 2) throw new Error('Citizen full name is required.');
  if (!/^[6-9]\d{9}$/.test(mobileNumber)) throw new Error('Valid 10-digit mobile number is required.');
  if (comments.length < 5) throw new Error('Please enter your feedback comments.');

  let hierarchy = { districtName: 'AP', mandalName: 'GN', villageName: 'AP' };
  if (districtId && mandalId && panchayatId) {
    hierarchy = await resolveLocationHierarchyClient(districtId, mandalId, panchayatId).catch(
      () => hierarchy
    );
  }

  const feedbackId = makeClientRandomId('FB');
  const feedbackNumber = await generateStructuredRefClient({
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
    set(ref(database, `citizenFeedback/${feedbackId}`), record),
    set(ref(database, `certificateManagement/referenceLookup/${feedbackNumber}`), `FB:${feedbackId}`),
  ]);

  return record;
}

export async function trackCitizenApplicationRtdb(referenceNumber, mobileNumber) {
  const refClean = sanitizeText(referenceNumber, 40).toUpperCase();
  const mobileClean = normalizeMobile(mobileNumber);

  if (!refClean) throw new Error('Application / Request Reference Number is required.');
  if (!/^[6-9]\d{9}$/.test(mobileClean)) {
    throw new Error('Valid 10-digit registered mobile number is required.');
  }

  const lookupSnap = await get(ref(database, `certificateManagement/referenceLookup/${refClean}`));
  const lookupVal = lookupSnap.exists() ? lookupSnap.val() : null;

  if (!lookupVal) {
    throw new Error(`No application found matching Reference Number "${refClean}".`);
  }

  if (typeof lookupVal === 'string' && lookupVal.startsWith('AD:')) {
    const appId = lookupVal.slice(3);
    const [adSnap, histSnap] = await Promise.all([
      get(ref(database, `advertisementPermissions/applications/${appId}`)),
      get(ref(database, `advertisementPermissions/history/${appId}`)).catch(() => null),
    ]);
    if (!adSnap.exists()) {
      throw new Error(`Advertisement Permission "${refClean}" not found.`);
    }
    const ad = adSnap.val();
    const adMobile = normalizeMobile(ad.applicantDetails?.mobileNumber || ad.mobileNumber);
    if (adMobile !== mobileClean) {
      throw new Error('Mobile number does not match this Advertisement Permission application.');
    }

    const rawStatus = ad.applicationStatus || ad.status || 'pending_verifier';
    const mappedStatus =
      rawStatus === 'permission_issued'
        ? 'certificate_issued'
        : rawStatus === 'rejected'
        ? 'rejected'
        : rawStatus === 'verified_pending_secretary'
        ? 'verified_pending_secretary'
        : 'pending_verifier';

    const feeDetails = ad.feeDetails || {
      feeAmount: Number(ad.feeCollected || 0),
      paymentMode: ad.paymentMode || '',
      receiptNumber: ad.receiptNumber || '',
      paymentDate: ad.verifiedAt || '',
      paymentStatus: Number(ad.feeCollected || 0) > 0 ? 'paid' : 'pending',
    };

    const history = histSnap?.exists()
      ? Object.values(histSnap.val()).sort((a, b) => Date.parse(a.timestamp || 0) - Date.parse(b.timestamp || 0))
      : [];

    return {
      recordKind: 'advertisement',
      applicationId: ad.applicationId || appId,
      referenceNumber: ad.referenceNumber || refClean,
      permissionNumber: ad.permissionNumber || null,
      financialYear: ad.financialYear || '',
      applicationStatus: mappedStatus,
      adRawStatus: rawStatus,
      certificateType: {
        name: 'Advertisement / Banner Display Permission',
        category: ad.bannerDetails?.bannerMaterial || ad.bannerMaterial || 'Cloth / Eco Banner',
      },
      applicantDetails: {
        applicantCategory: ad.applicantDetails?.applicantCategory || ad.applicantCategory || 'individual',
        organizationName: ad.applicantDetails?.organizationName || ad.organizationName || '',
        organizationNameTe: ad.applicantDetails?.organizationNameTe || ad.organizationNameTe || '',
        fullName: ad.applicantDetails?.applicantName || ad.applicantName || '',
        applicantNameTe: ad.applicantDetails?.applicantNameTe || ad.applicantNameTe || '',
        guardianRelation: ad.applicantDetails?.guardianRelation || '',
        guardianName: ad.applicantDetails?.guardianName || '',
        mobileNumber: adMobile,
        address: ad.applicantDetails?.address || ad.address || '',
        addressTe: ad.applicantDetails?.addressTe || ad.addressTe || '',
      },
      bannerDetails: ad.bannerDetails || {},
      panchayatDetails: ad.panchayatDetails || {},
      feeDetails,
      verificationSummary:
        ad.verificationDetails ||
        (ad.verifiedAt
          ? {
              verifierEmployeeId: ad.verifierUserId || '',
              verifiedAt: ad.verifiedAt,
              locationApproved: ad.verifiedLocation || ad.bannerDetails?.approvedLocation || '',
            }
          : null),
      approvalSummary:
        ad.approvalDetails ||
        (ad.approvedAt
          ? {
              decision: rawStatus === 'rejected' ? 'rejected' : 'approved',
              secretaryEmployeeId: ad.approverUserId || '',
              remarks: ad.secretaryRemarks || '',
              decidedAt: ad.approvedAt,
            }
          : null),
      removalDetails: ad.removalDetails || null,
      timestamps: ad.timestamps || { createdAt: ad.createdAt, updatedAt: ad.updatedAt },
      history,
      notifications: [],
    };
  }

  if (typeof lookupVal === 'string' && lookupVal.startsWith('CMP:')) {
    const pathStr = lookupVal.slice(4);
    const cs = await get(ref(database, `grievance-details/${pathStr}`));
    if (!cs.exists()) throw new Error(`Complaint "${refClean}" not found.`);
    const comp = cs.val();
    if (normalizeMobile(comp.applicantDetails?.contactNumber) !== mobileClean) {
      throw new Error('Mobile number does not match this Complaint.');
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
      referenceNumber: comp.applicationNumber || refClean,
      applicationStatus: statusLabel,
      complaintStatusText:
        wf.secretary === 'resolved'
          ? 'Resolved & Closed'
          : wf.secretary === 'rejected'
          ? 'Rejected'
          : wf.verifier === 'verified'
          ? 'Verified – Pending Secretary Action'
          : 'Submitted – Pending Verifier Check',
      certificateType: {
        name: `Complaint: ${comp.complaintMeta?.type || 'Grievance'}`,
        category: 'Public Grievance',
      },
      applicantDetails: {
        fullName: comp.applicantDetails?.name,
        guardianRelation: comp.applicantDetails?.guardianRelation,
        guardianName: comp.applicantDetails?.guardianName,
        mobileNumber: mobileClean,
        address: comp.applicantDetails?.fullAddress,
      },
      panchayatDetails: {
        panchayatName: comp.registryLog?.panchayatEnglish,
        mandalName: comp.registryLog?.mandalEnglish,
        districtName: comp.registryLog?.districtEnglish,
      },
      verificationSummary:
        wf.verifier === 'verified'
          ? { verifierEmployeeId: wf.verifierEmployeeId || '', remarks: wf.verifierRemarks || '' }
          : null,
      approvalSummary:
        wf.secretary && wf.secretary !== 'pending'
          ? {
              decision: wf.secretary,
              secretaryEmployeeId: wf.secretaryEmployeeId || '',
              remarks: wf.secretaryRemarks || '',
            }
          : null,
      timestamps: { createdAt: comp.registryLog?.createdTime },
      history: [],
      notifications: [],
    };
  }

  if (typeof lookupVal === 'string' && lookupVal.startsWith('APT:')) {
    const aptId = lookupVal.slice(4);
    const aptSnap = await get(ref(database, `citizenAppointments/${aptId}`));
    if (!aptSnap.exists()) throw new Error(`Appointment "${refClean}" not found.`);
    const apt = aptSnap.val();
    if (normalizeMobile(apt.mobileNumber) !== mobileClean) {
      throw new Error('Mobile number does not match this appointment.');
    }
    return {
      recordKind: 'appointment',
      referenceNumber: apt.appointmentNumber || refClean,
      applicationStatus: apt.status || 'booked',
      certificateType: { name: `Appointment: ${apt.officialRole}`, category: apt.timeSlot },
      applicantDetails: { fullName: apt.fullName, mobileNumber: mobileClean, address: apt.purpose },
      panchayatDetails: apt.panchayatDetails || {},
      appointmentDetails: {
        preferredDate: apt.preferredDate,
        timeSlot: apt.timeSlot,
        officialRole: apt.officialRole,
      },
      timestamps: { createdAt: apt.createdAt, updatedAt: apt.updatedAt },
      history: [],
      notifications: [],
    };
  }

  if (typeof lookupVal === 'string' && lookupVal.startsWith('FB:')) {
    const fbId = lookupVal.slice(3);
    const fbSnap = await get(ref(database, `citizenFeedback/${fbId}`));
    if (!fbSnap.exists()) throw new Error(`Feedback "${refClean}" not found.`);
    const fb = fbSnap.val();
    if (normalizeMobile(fb.mobileNumber) !== mobileClean) {
      throw new Error('Mobile number does not match this feedback record.');
    }
    return {
      recordKind: 'feedback',
      referenceNumber: fb.feedbackNumber || refClean,
      applicationStatus: 'certificate_issued',
      certificateType: { name: `Feedback: ${fb.category}`, category: 'Citizen Feedback' },
      applicantDetails: { fullName: fb.fullName, mobileNumber: mobileClean, address: fb.comments },
      panchayatDetails: fb.panchayatDetails || {},
      timestamps: { createdAt: fb.createdAt, updatedAt: fb.createdAt },
      history: [],
      notifications: [],
    };
  }

  if (typeof lookupVal === 'string' && lookupVal.startsWith('SR:')) {
    const srId = lookupVal.slice(3);
    const srSnap = await get(ref(database, `certificateManagement/serviceRequests/${srId}`));
    if (!srSnap.exists()) throw new Error(`Service Request "${refClean}" not found.`);
    const sr = srSnap.val();
    if (normalizeMobile(sr.citizenDetails?.mobileNumber) !== mobileClean) {
      throw new Error('Mobile number does not match this Service Request.');
    }
    if (!sr.linkedApplicationId) {
      const notifSnap = await get(
        ref(database, `certificateManagement/citizenNotifications/${refClean}`)
      ).catch(() => null);
      const notifs = notifSnap?.exists()
        ? Object.values(notifSnap.val()).sort((a, b) => Date.parse(b.timestamp || 0) - Date.parse(a.timestamp || 0))
        : [];
      return {
        isServiceRequestOnly: true,
        serviceRequestNumber: sr.serviceRequestNumber,
        referenceNumber: sr.serviceRequestNumber,
        applicationStatus: 'service_requested',
        certificateType: sr.certificateType,
        applicantDetails: {
          fullName: sr.citizenDetails?.fullName,
          guardianRelation: sr.citizenDetails?.guardianRelation,
          guardianName: sr.citizenDetails?.guardianName,
          mobileNumber: mobileClean,
          address: sr.citizenDetails?.address,
          ward: sr.citizenDetails?.ward,
        },
        panchayatDetails: sr.panchayatDetails || {},
        timestamps: { createdAt: sr.createdAt, updatedAt: sr.updatedAt },
        history: [],
        notifications: notifs,
      };
    }

    const appSnap = await get(ref(database, `certificateManagement/applications/${sr.linkedApplicationId}`));
    if (appSnap.exists()) {
      const app = appSnap.val();
      const [histSnap, notifSnap] = await Promise.all([
        get(ref(database, `certificateManagement/applicationHistory/${app.applicationId}`)).catch(() => null),
        get(ref(database, `certificateManagement/citizenNotifications/${app.referenceNumber}`)).catch(() => null),
      ]);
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
          mobileNumber: mobileClean,
          ward: app.applicantDetails?.ward,
          address: app.applicantDetails?.address,
        },
        panchayatDetails: app.panchayatDetails || {},
        uploadedDocuments: [],
        verificationSummary: app.verificationDetails || null,
        approvalSummary: app.approvalDetails || null,
        certificateDetails: app.certificateDetails || null,
        timestamps: app.timestamps || { createdAt: app.createdAt, updatedAt: app.updatedAt },
        history: histSnap?.exists()
          ? Object.values(histSnap.val()).sort((a, b) => Date.parse(a.timestamp || 0) - Date.parse(b.timestamp || 0))
          : [],
        notifications: notifSnap?.exists()
          ? Object.values(notifSnap.val()).sort((a, b) => Date.parse(b.timestamp || 0) - Date.parse(a.timestamp || 0))
          : [],
      };
    }
  }

  // Direct Certificate Application lookup
  const appId = String(lookupVal);
  const appSnap = await get(ref(database, `certificateManagement/applications/${appId}`));
  if (!appSnap.exists()) throw new Error(`Application "${refClean}" not found.`);
  const app = appSnap.val();
  if (normalizeMobile(app.applicantDetails?.mobileNumber || app.mobileNumber) !== mobileClean) {
    throw new Error('Mobile number does not match this Application.');
  }
  const [histSnap, notifSnap] = await Promise.all([
    get(ref(database, `certificateManagement/applicationHistory/${app.applicationId || appId}`)).catch(() => null),
    get(ref(database, `certificateManagement/citizenNotifications/${refClean}`)).catch(() => null),
  ]);
  return {
    applicationId: app.applicationId || appId,
    referenceNumber: app.referenceNumber || refClean,
    applicationStatus: app.applicationStatus || 'pending_verifier',
    certificateType: app.certificateType || { name: app.certificateName || 'Certificate' },
    applicantDetails: {
      fullName: app.applicantDetails?.fullName || app.applicantName,
      guardianName: app.applicantDetails?.guardianName,
      guardianRelation: app.applicantDetails?.guardianRelation,
      mobileNumber: mobileClean,
      ward: app.applicantDetails?.ward,
      address: app.applicantDetails?.address,
    },
    panchayatDetails: app.panchayatDetails || {},
    uploadedDocuments: [],
    verificationSummary: app.verificationDetails || null,
    approvalSummary: app.approvalDetails || null,
    certificateDetails: app.certificateDetails || null,
    timestamps: app.timestamps || { createdAt: app.createdAt, updatedAt: app.updatedAt },
    history: histSnap?.exists()
      ? Object.values(histSnap.val()).sort((a, b) => Date.parse(a.timestamp || 0) - Date.parse(b.timestamp || 0))
      : [],
    notifications: notifSnap?.exists()
      ? Object.values(notifSnap.val()).sort((a, b) => Date.parse(b.timestamp || 0) - Date.parse(a.timestamp || 0))
      : [],
  };
}

export async function verifyPublicCertificateNumberRtdb(certificateNumber) {
  const clean = sanitizeText(certificateNumber, 80).toUpperCase();
  if (!clean) throw new Error('Certificate number is required.');
  const snap = await get(ref(database, `certificateManagement/issuedCertificatesIndex/${clean}`));
  if (!snap.exists()) {
    throw new Error(`Certificate "${clean}" was not found in the issued Gram Panchayat registry.`);
  }
  const val = snap.val();
  return {
    valid: true,
    certificateNumber: clean,
    ...val,
  };
}
