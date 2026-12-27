import { getFirebaseAdmin } from '../config/firebaseAdmin.js';
import {
  ABOUT_PANCHAYAT_ALLOWED_ROLES,
  authorizeEmployeeTarget,
  getRoleDefinition,
} from '../config/roles.js';
import { resolveFirebaseLocationHierarchy } from './rtdbLocationResolver.js';
import {
  findMatchingConstituencies,
  getPublicAdministrationDirectory,
} from './administrationService.js';

const ALLOWED_ROLE_SET = new Set(ABOUT_PANCHAYAT_ALLOWED_ROLES);

function httpErr(status, msg) {
  const err = new Error(msg);
  err.statusCode = status;
  return err;
}

function cleanStr(val, max = 300) {
  return String(val ?? '').trim().slice(0, max);
}

function cleanVal(val, max = 120) {
  if (val === 0 || val === '0') return '0';
  return String(val ?? '').trim().slice(0, max);
}

function sanitizeArray(arr, mapper) {
  if (!Array.isArray(arr)) return [];
  return arr.map(mapper).filter(Boolean);
}

function sanitizeCensusRow(row = {}) {
  return {
    sc: cleanVal(row.sc, 40),
    st: cleanVal(row.st, 40),
    others: cleanVal(row.others, 40),
    total: cleanVal(row.total, 40),
  };
}

export function sanitizeAboutPanchayatPayload(body = {}, fallbackName = '') {
  const basic = body.basicInfo || {};
  const census = body.census2011 || {};
  const office = body.officeDetails || {};
  const infra = body.infrastructure || {};
  const agri = body.agricultureEmployment || {};
  const social = body.socialCultural || {};

  return {
    basicInfo: {
      panchayatName: cleanStr(basic.panchayatName || fallbackName, 160),
      geographicalAreaSqKm: cleanVal(basic.geographicalAreaSqKm, 40),
      numberOfHouseholds: cleanVal(basic.numberOfHouseholds, 40),
      aboutNarrative: cleanStr(basic.aboutNarrative, 3000),
      highlights: cleanStr(basic.highlights, 1200),
    },
    revenueVillages: sanitizeArray(body.revenueVillages, (item, idx) => {
      const name = cleanStr(item?.villageName, 160);
      const code = cleanVal(item?.villageCode, 40);
      if (!name && !code) return null;
      return {
        sno: Number(item?.sno) || idx + 1,
        villageCode: code,
        villageName: name,
        confirmRevenueVillage: cleanStr(item?.confirmRevenueVillage || 'Yes', 40),
        statusOfRevenueVillage: cleanStr(item?.statusOfRevenueVillage || 'Full', 60),
      };
    }),
    habitations: sanitizeArray(body.habitations, (item, idx) => {
      const name = cleanStr(item?.habitationName || item, 160);
      if (!name) return null;
      return {
        sno: Number(item?.sno) || idx + 1,
        habitationName: name,
      };
    }),
    census2011: {
      male: sanitizeCensusRow(census.male),
      female: sanitizeCensusRow(census.female),
      othersGender: sanitizeCensusRow(census.othersGender),
      total: sanitizeCensusRow(census.total),
    },
    officeDetails: {
      officeAddress: cleanStr(office.officeAddress, 400),
      phoneNumber: cleanStr(office.phoneNumber, 60),
      emailId: cleanStr(office.emailId, 160),
      tanNumber: cleanStr(office.tanNumber, 60),
      ddoCode: cleanStr(office.ddoCode, 60),
      gpBuildingName: cleanStr(office.gpBuildingName, 200),
      gpOfficeLatitude: cleanVal(office.gpOfficeLatitude, 40),
      gpOfficeLongitude: cleanVal(office.gpOfficeLongitude, 40),
      ownershipType: cleanStr(office.ownershipType, 60),
    },
    secretariatDetails: sanitizeArray(body.secretariatDetails, (item, idx) => {
      const code = cleanVal(item?.secretariatCode, 40);
      const name = cleanStr(item?.secretariatName, 180);
      if (!code && !name) return null;
      return {
        sno: Number(item?.sno) || idx + 1,
        secretariatCode: code,
        secretariatName: name,
        buildingOwnership: cleanStr(item?.buildingOwnership || 'Own', 60),
        rentPerMonth: cleanVal(item?.rentPerMonth ?? '0', 40),
      };
    }),
    infrastructure: {
      educationalInstitutions: sanitizeArray(infra.educationalInstitutions, (item, idx) => {
        const inst = cleanStr(item?.institutionName, 200);
        const cat = cleanStr(item?.category, 100);
        if (!inst && !cat) return null;
        return {
          sno: Number(item?.sno) || idx + 1,
          category: cat,
          maintainedBy: cleanStr(item?.maintainedBy || 'Government', 100),
          institutionName: inst,
        };
      }),
      healthcareFacilities: sanitizeArray(infra.healthcareFacilities, (item, idx) => {
        const name = cleanStr(item?.facilityName, 200);
        const fType = cleanStr(item?.facilityType, 100);
        if (!name && !fType) return null;
        return {
          sno: Number(item?.sno) || idx + 1,
          facilityType: fType,
          maintainedBy: cleanStr(item?.maintainedBy || 'Government', 100),
          facilityName: name,
        };
      }),
      waterSupply: {
        wells: cleanVal(infra.waterSupply?.wells, 40),
        borewellsHandpumps: cleanVal(infra.waterSupply?.borewellsHandpumps, 40),
        pipelinesKm: cleanVal(infra.waterSupply?.pipelinesKm, 40),
        ohsr: cleanVal(infra.waterSupply?.ohsr, 40),
        cpws: cleanVal(infra.waterSupply?.cpws, 40),
        pws: cleanVal(infra.waterSupply?.pws, 40),
      },
      sanitation: {
        individualToilets: cleanVal(infra.sanitation?.individualToilets, 40),
        communityToilets: cleanVal(infra.sanitation?.communityToilets, 40),
        solidWasteProcessingCentre: cleanVal(infra.sanitation?.solidWasteProcessingCentre, 40),
        nonOperational: cleanVal(infra.sanitation?.nonOperational, 40),
        drainsKm: cleanVal(infra.sanitation?.drainsKm, 40),
      },
      transportation: {
        ccRoads: cleanVal(infra.transportation?.ccRoads, 40),
        btRoads: cleanVal(infra.transportation?.btRoads, 40),
        earthenMetalRoads: cleanVal(infra.transportation?.earthenMetalRoads, 40),
        publicTransportationAvailability: cleanStr(
          infra.transportation?.publicTransportationAvailability,
          40
        ),
      },
      electricity: {
        electricPoles: cleanVal(infra.electricity?.electricPoles, 40),
        streetLights: cleanVal(infra.electricity?.streetLights, 40),
        thirdWireStreetLighting: cleanVal(infra.electricity?.thirdWireStreetLighting, 40),
        ccmsBox: cleanVal(infra.electricity?.ccmsBox, 40),
      },
      communication: {
        postOffice: cleanVal(infra.communication?.postOffice, 40),
        mobileNetworkCoverage: cleanVal(infra.communication?.mobileNetworkCoverage, 40),
        internetAccess: cleanVal(infra.communication?.internetAccess, 40),
        cellTowers: cleanVal(infra.communication?.cellTowers, 40),
      },
    },
    agricultureEmployment: {
      majorCrops: cleanStr(agri.majorCrops, 200),
      totalWageSeekers: cleanVal(agri.totalWageSeekers, 40),
      numberOfJobCards: cleanVal(agri.numberOfJobCards, 40),
    },
    socialCultural: {
      hindu: cleanVal(social.hindu, 40),
      muslim: cleanVal(social.muslim, 40),
      christian: cleanVal(social.christian, 40),
      othersReligion: cleanVal(social.othersReligion, 40),
      communityCentres: cleanVal(social.communityCentres, 40),
      historicSites: cleanVal(social.historicSites, 40),
      festivalsCelebrated: cleanStr(social.festivalsCelebrated, 240),
      languagesSpoken: cleanStr(social.languagesSpoken, 160),
      selfHelpGroups: cleanVal(social.selfHelpGroups, 40),
      registeredWomen: cleanVal(social.registeredWomen, 40),
      youthClubs: cleanVal(social.youthClubs, 40),
      forestAreaSqKm: cleanVal(social.forestAreaSqKm, 40),
      riversWaterBodiesSqKm: cleanVal(social.riversWaterBodiesSqKm, 40),
    },
  };
}

/**
 * Dynamically fetches Panchayat Sarpanch, Panchayat Secretary, and Ward Members directly
 * from the Local Administration module (`local-admin-data` & `vms/administration/village`).
 */
async function fetchLiveLocalAdministrationForAbout(
  { districtId, mandalId, panchayatId },
  { includeCaste = false } = {}
) {
  try {
    const adminData = await getPublicAdministrationDirectory({
      districtId,
      mandalId,
      panchayatId,
    });
    const pa = adminData?.panchayatAdministration || {};
    const governingBody = Array.isArray(pa.governingBody) ? pa.governingBody : [];
    const wardMembersRaw = Array.isArray(pa.wardMembers) ? pa.wardMembers : [];

    let casteByRecordId = {};
    if (includeCaste && districtId && mandalId && panchayatId) {
      const { db } = getFirebaseAdmin();
      if (db) {
        const dashDist = String(districtId).trim().replace(/[.#$\s[\]]+/g, '-');
        const snap = await db
          .ref(`local-admin-data/${dashDist}/${mandalId}/${panchayatId}`)
          .get()
          .catch(() => null);
        if (snap?.exists()) {
          const val = snap.val();
          if (val?.sarpanch?.details) {
            casteByRecordId.sarpanch =
              val.sarpanch.details.casteCategory || val.sarpanch.details.castCategory || '';
          }
          if (val?.upa_sarpanch?.details) {
            casteByRecordId.upa_sarpanch =
              val.upa_sarpanch.details.casteCategory || val.upa_sarpanch.details.castCategory || '';
          }
          if (val?.wards) {
            Object.entries(val.wards).forEach(([wk, wv]) => {
              const d = wv?.['direct-details'] || wv?.details || wv;
              casteByRecordId[`wards/${wk}`] = d?.casteCategory || d?.castCategory || '';
            });
          }
        }
      }
    }

    const sarpanch =
      governingBody.find(
        (g) =>
          g.roleKey === 'sarpanch' ||
          (/sarpanch/i.test(g.designationTitle || '') && !/upa|vice/i.test(g.designationTitle || ''))
      ) || null;

    const upaSarpanch =
      governingBody.find(
        (g) => g.roleKey === 'upa_sarpanch' || /upa|vice/i.test(g.designationTitle || '')
      ) || null;

    const secretary =
      governingBody.find(
        (g) => g.roleKey === 'secretary' || /secretary/i.test(g.designationTitle || '')
      ) || null;

    const wardMembers = wardMembersRaw.map((w, idx) => ({
      sno: idx + 1,
      recordId: w.recordId || `ward_${idx + 1}`,
      wardNumber:
        w.assignedWard ||
        String(w.constituency || '')
          .replace(/^Ward\s*/i, '')
          .trim() ||
        String(idx + 1),
      fullName: w.fullName || '',
      gender: w.gender || '',
      ...(includeCaste ? { casteCategory: casteByRecordId[w.recordId] || '' } : {}),
      qualification: w.educationQualification || '',
      phoneNumber: w.mobileNumber || '',
      photoUrl: w.photoUrl || null,
    }));

    return {
      sarpanch: sarpanch
        ? {
            fullName: sarpanch.fullName || '',
            designationTitle: sarpanch.designationTitle || 'Panchayat Sarpanch',
            gender: sarpanch.gender || '',
            ...(includeCaste ? { casteCategory: casteByRecordId.sarpanch || '' } : {}),
            educationQualification: sarpanch.educationQualification || '',
            phoneNumber: sarpanch.mobileNumber || '',
            emailId: sarpanch.emailId || '',
            photoUrl: sarpanch.photoUrl || null,
          }
        : null,
      upaSarpanch: upaSarpanch
        ? {
            fullName: upaSarpanch.fullName || '',
            designationTitle: upaSarpanch.designationTitle || 'Upa-Sarpanch',
            assignedWard: upaSarpanch.assignedWard || '',
            gender: upaSarpanch.gender || '',
            ...(includeCaste ? { casteCategory: casteByRecordId.upa_sarpanch || '' } : {}),
            educationQualification: upaSarpanch.educationQualification || '',
            phoneNumber: upaSarpanch.mobileNumber || '',
            emailId: upaSarpanch.emailId || '',
            photoUrl: upaSarpanch.photoUrl || null,
          }
        : null,
      secretary: secretary
        ? {
            fullName: secretary.fullName || '',
            designationTitle: secretary.designationTitle || 'Panchayat Secretary',
            gender: secretary.gender || '',
            educationQualification: secretary.educationQualification || '',
            phoneNumber: secretary.mobileNumber || '',
            emailId: secretary.emailId || '',
            photoUrl: secretary.photoUrl || null,
          }
        : null,
      wardMembers,
      source: 'local-administration',
    };
  } catch {
    return {
      sarpanch: null,
      upaSarpanch: null,
      secretary: null,
      wardMembers: [],
      source: 'local-administration',
    };
  }
}

function authorizeAboutPanchayatAccess(employee, rawScope = {}) {
  const roleDef = getRoleDefinition(employee?.role);
  if (!roleDef || !ALLOWED_ROLE_SET.has(roleDef.key)) {
    throw httpErr(
      403,
      `Role "${roleDef?.label || employee?.role}" is not permitted to edit About Panchayat. Only Super Admin, Verifier, Computer Operator, and Digital Assistant have edit access.`
    );
  }

  const districtId = rawScope.districtId || employee.districtId || null;
  const mandalId = rawScope.mandalId || employee.mandalId || null;
  const villageId =
    rawScope.villageId || rawScope.panchayatId || employee.villageId || employee.panchayatId || null;

  const check = authorizeEmployeeTarget(employee, {
    scopeLevel: 'village',
    districtId,
    mandalId,
    villageId,
  });
  if (!check.allowed) {
    throw httpErr(403, check.reason);
  }

  return { districtId, mandalId, villageId };
}

/**
 * Public reader: returns stored `aboutPanchayatProfile` + custom `pages/about` + live Local Administration reps.
 */
export async function getPublicAboutPanchayatData({ districtId = '', mandalId = '', panchayatId = '' }) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw httpErr(503, error);
  if (!panchayatId) throw httpErr(400, 'panchayatId is required.');

  let resolvedIds = { districtId, mandalId, villageId: panchayatId, villageName: panchayatId };
  try {
    resolvedIds = await resolveFirebaseLocationHierarchy({
      scopeLevel: 'village',
      districtId,
      mandalId,
      villageId: panchayatId,
    });
  } catch {
    // Keep caller IDs if partial
  }

  const vid = resolvedIds.villageId || panchayatId;
  const distName = resolvedIds.districtName || districtId;
  const mndName = resolvedIds.mandalName || mandalId;
  const vilName = resolvedIds.villageName || vid;

  const [aboutSnap, legacyPageSnap, localAdministration, geoMapSnap] = await Promise.all([
    db.ref(`vms/webManagement/villages/${vid}/aboutPanchayatProfile`).get().catch(() => null),
    db.ref(`vms/webManagement/villages/${vid}/pages/about`).get().catch(() => null),
    fetchLiveLocalAdministrationForAbout({
      districtId: resolvedIds.districtId || districtId,
      mandalId: resolvedIds.mandalId || mandalId,
      panchayatId: vid,
    }),
    db.ref('geography-constituency-map').get().catch(() => null),
  ]);

  const geoMap = geoMapSnap?.exists() ? geoMapSnap.val() : {};
  const matchedConst = findMatchingConstituencies(geoMap, {
    districtId: resolvedIds.districtId || districtId,
    districtName: distName,
    mandalId: resolvedIds.mandalId || mandalId,
    mandalName: mndName,
    panchayatId: vid,
    panchayatName: vilName,
  });

  return {
    aboutProfile: aboutSnap?.exists() ? aboutSnap.val() : null,
    aboutPageOverride: legacyPageSnap?.exists() ? legacyPageSnap.val() : null,
    localAdministration,
    constituencies: {
      assembly: matchedConst.assemblyMatches || [],
      parliamentary: matchedConst.parliamentaryMatches || [],
    },
  };
}

/**
 * Employee Web Management reader for About Panchayat Editor.
 */
export async function getEmployeeAboutPanchayatData(employee, query = {}) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw httpErr(503, error);

  const scope = authorizeAboutPanchayatAccess(employee, query);
  const hierarchy = await resolveFirebaseLocationHierarchy({
    scopeLevel: 'village',
    districtId: scope.districtId,
    mandalId: scope.mandalId,
    villageId: scope.villageId,
  });

  if (!hierarchy.villageId) {
    throw httpErr(400, 'Select a valid District, Mandal, and Village / Gram Panchayat.');
  }

  const [aboutSnap, localAdministration, geoMapSnap] = await Promise.all([
    db.ref(`vms/webManagement/villages/${hierarchy.villageId}/aboutPanchayatProfile`).get().catch(() => null),
    fetchLiveLocalAdministrationForAbout(
      {
        districtId: hierarchy.districtId,
        mandalId: hierarchy.mandalId,
        panchayatId: hierarchy.villageId,
      },
      { includeCaste: true }
    ),
    db.ref('geography-constituency-map').get().catch(() => null),
  ]);

  const geoMap = geoMapSnap?.exists() ? geoMapSnap.val() : {};
  const matchedConst = findMatchingConstituencies(geoMap, {
    districtId: hierarchy.districtId,
    districtName: hierarchy.districtName,
    mandalId: hierarchy.mandalId,
    mandalName: hierarchy.mandalName,
    panchayatId: hierarchy.villageId,
    panchayatName: hierarchy.villageName,
  });

  return {
    hierarchy,
    aboutProfile: aboutSnap?.exists() ? aboutSnap.val() : null,
    localAdministration,
    constituencies: {
      assembly: matchedConst.assemblyMatches || [],
      parliamentary: matchedConst.parliamentaryMatches || [],
    },
  };
}

/**
 * Employee Web Management saver: validates role (Super Admin, Verifier, Computer Operator, Digital Assistant)
 * and persists the complete Panchayat Profile View to Firebase RTDB.
 */
export async function saveEmployeeAboutPanchayatData(employee, body = {}) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw httpErr(503, error);

  const scope = authorizeAboutPanchayatAccess(employee, body);
  const hierarchy = await resolveFirebaseLocationHierarchy({
    scopeLevel: 'village',
    districtId: scope.districtId,
    mandalId: scope.mandalId,
    villageId: scope.villageId,
  });

  if (!hierarchy.villageId) {
    throw httpErr(400, 'districtId, mandalId, and villageId are required.');
  }

  const nowIso = new Date().toISOString();
  const sanitized = sanitizeAboutPanchayatPayload(body, hierarchy.villageName);

  const record = {
    ...sanitized,
    panchayatId: hierarchy.villageId,
    districtId: hierarchy.districtId,
    mandalId: hierarchy.mandalId,
    updatedByUid: employee.uid,
    updatedByEmployeeId: employee.employeeId || null,
    updatedByName: employee.displayName || employee.email,
    updatedByRole: employee.role,
    updatedAt: nowIso,
  };

  await db
    .ref(`vms/webManagement/villages/${hierarchy.villageId}/aboutPanchayatProfile`)
    .set(record);

  // Sync non-destructive summary metadata into `vms/panchayatProfiles/{villageId}`
  const firstSecretariatCode = record.secretariatDetails?.[0]?.secretariatCode || null;
  const profilePatch = {
    panchayatId: hierarchy.villageId,
    name: record.basicInfo.panchayatName || hierarchy.villageName,
    status: 'published',
    updatedAt: nowIso,
  };
  if (firstSecretariatCode) profilePatch.panchayatCode = firstSecretariatCode;
  if (record.basicInfo.aboutNarrative) profilePatch.description = record.basicInfo.aboutNarrative;
  if (record.officeDetails.emailId) profilePatch.supportEmail = record.officeDetails.emailId;
  if (record.officeDetails.phoneNumber) profilePatch.helpdeskPhone = record.officeDetails.phoneNumber;

  await db.ref(`vms/panchayatProfiles/${hierarchy.villageId}`).update(profilePatch);

  const localAdministration = await fetchLiveLocalAdministrationForAbout({
    districtId: hierarchy.districtId,
    mandalId: hierarchy.mandalId,
    panchayatId: hierarchy.villageId,
  });

  return {
    hierarchy,
    aboutProfile: record,
    localAdministration,
  };
}
