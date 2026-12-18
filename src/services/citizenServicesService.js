import { ref, get, query, orderByChild, equalTo } from 'firebase/database';
import { database } from '../config/firebase';

export const SERVICE_CATEGORIES = [
  'All',
  'Identity & Civil Registry',
  'Revenue & Certificates',
  'Welfare & Pensions',
  'Civic & Beneficiary Status',
];

export const SCHEME_CATEGORIES = [
  'All',
  'Central Government Schemes',
  'Andhra Pradesh Government Schemes',
  'Agriculture Schemes',
  'Housing Schemes',
  'Education Schemes',
  'Women and Child Welfare Schemes',
  'Social Welfare Schemes',
];

export const NOTIFICATION_CATEGORIES = [
  'All',
  'General',
  'Panchayat',
  'Education',
  'Agriculture',
  'Horticulture',
  'Animal Husbandry',
  'Welfare',
  'Government Schemes',
  'Emergency',
  'Tenders',
];

export const DEPARTMENT_CATEGORIES = [
  'All',
  'Local Governance',
  'Agriculture & Allied',
  'Social & Welfare',
  'Infrastructure & Public Safety',
];

const PUBLISHED_STATUSES = new Set(['published', 'approved', 'active']);

function isPublishedPublicRecord(item, activePanchayatId = null) {
  if (!item) return false;
  const statusOk = PUBLISHED_STATUSES.has(String(item.status || '').toLowerCase());
  const visibilityOk = String(item.visibility || '').toLowerCase() === 'public';
  if (!statusOk || !visibilityOk) return false;

  if (item.panchayatId && activePanchayatId && item.panchayatId !== activePanchayatId) {
    return false;
  }
  if (item.panchayatId && !activePanchayatId) {
    return false;
  }
  return true;
}

async function fetchPublicCollectionFromFirebase(rtdbPath, panchayatId = null) {
  try {
    const q = query(
      ref(database, rtdbPath),
      orderByChild('visibility'),
      equalTo('public')
    );
    const snap = await get(q);
    if (!snap.exists()) {
      return {
        items: [],
        sourceMode: 'firebase-rtdb',
        notice: null,
      };
    }

    const items = Object.values(snap.val()).filter((item) =>
      isPublishedPublicRecord(item, panchayatId)
    );

    return {
      items,
      sourceMode: 'firebase-rtdb',
      notice: null,
    };
  } catch (err) {
    const msg = String(err?.code || err?.message || '').toLowerCase();
    const isPermission = msg.includes('permission_denied') || msg.includes('permission denied');
    return {
      items: [],
      sourceMode: 'firebase-rtdb-error',
      notice: isPermission
        ? `Firebase Realtime Database denied public read access to "${rtdbPath}/". Publish database/database.rules.json in Firebase Console to enable live reads.`
        : `Unable to read "${rtdbPath}/" from Firebase Realtime Database right now.`,
    };
  }
}

/**
 * Fetches Citizen Services directly from Firebase `publicServices/` (and public `forms-applications/common` when readable).
 */
export async function getPublicServices(panchayatId = null) {
  const result = await fetchPublicCollectionFromFirebase('publicServices', panchayatId);
  const items = [...result.items];

  // Also check existing `forms-applications/common` node on `vms-ap` if readable
  try {
    const formsSnap = await get(ref(database, 'forms-applications/common'));
    if (formsSnap.exists()) {
      Object.entries(formsSnap.val()).forEach(([formId, form]) => {
        if (!form || !form.title) return;
        items.push({
          serviceId: `form-${formId}`,
          serviceName: form.title,
          category: 'Revenue & Certificates',
          description: `Official downloadable application form stored in Firebase (${formId}).`,
          eligibility: ['Refer to attached application form guidelines'],
          requiredDocuments: ['See form instructions'],
          applicationProcedure: ['Download the official form and submit at Grama/Ward Sachivalayam.'],
          officialUrl: form.fileUrl || null,
          responsibleDepartment: 'Revenue / Grama Sachivalayam',
          status: 'published',
          visibility: 'public',
        });
      });
    }
  } catch {
    // `forms-applications/common` rule not yet public
  }

  return {
    items,
    sourceMode: items.length > 0 ? 'firebase-rtdb' : result.sourceMode,
    notice: items.length > 0 ? null : result.notice,
  };
}

/**
 * Fetches Government Schemes strictly from Firebase `governmentSchemes/`.
 */
export async function getGovernmentSchemes(panchayatId = null) {
  return fetchPublicCollectionFromFirebase('governmentSchemes', panchayatId);
}

/**
 * Fetches Public Grievance Channels strictly from Firebase `grievanceInformation/`.
 */
export async function getGrievanceInformation(panchayatId = null) {
  return fetchPublicCollectionFromFirebase('grievanceInformation', panchayatId);
}

/**
 * Fetches live public notifications strictly from Firebase `vms/notifications`
 * and live `homepage-data` scrolling announcements already present in `vms-ap`.
 */
export async function getPublicNotifications() {
  const items = [];
  let notice = null;

  try {
    const notifQuery = query(
      ref(database, 'vms/notifications'),
      orderByChild('visibility'),
      equalTo('public')
    );
    const snap = await get(notifQuery);
    if (snap.exists()) {
      Object.entries(snap.val()).forEach(([key, val]) => {
        if (!val) return;
        if (!PUBLISHED_STATUSES.has(String(val.status || '').toLowerCase())) return;
        items.push({
          id: val.notificationId || key,
          title: val.title || 'Public Notice',
          category: val.category || 'General',
          date: val.publishedAt ? new Date(val.publishedAt).toLocaleDateString() : 'Published',
          shortDescription: val.description || '',
          details: val.details || val.description || '',
        });
      });
    }
  } catch (err) {
    const msg = String(err?.code || err?.message || '').toLowerCase();
    if (msg.includes('permission')) {
      notice =
        'Publish database/database.rules.json to enable public reads on "vms/notifications/". Showing any live notices from "homepage-data/".';
    }
  }

  // Also read live Panchayat scrolling announcements from `homepage-data` on `vms-ap`
  try {
    const homeSnap = await get(ref(database, 'homepage-data'));
    if (homeSnap.exists()) {
      const distMap = homeSnap.val();
      Object.entries(distMap).forEach(([distKey, mandalMap]) => {
        if (!mandalMap || typeof mandalMap !== 'object') return;
        Object.entries(mandalMap).forEach(([mandalKey, panchayatMap]) => {
          if (!panchayatMap || typeof panchayatMap !== 'object') return;
          Object.entries(panchayatMap).forEach(([pKey, node]) => {
            const msgObj = node?.data?.['Scrolling-message'];
            if (msgObj?.messageStatement) {
              items.push({
                id: `home-scroll-${distKey}-${mandalKey}-${pKey}`,
                title: `${pKey} (${mandalKey}) Announcement`,
                category: 'Panchayat',
                date: msgObj.lastUpdated
                  ? new Date(msgObj.lastUpdated).toLocaleDateString()
                  : 'Live Update',
                shortDescription: msgObj.messageStatement,
                details: `${msgObj.messageStatement}${
                  msgObj.operatorName ? ` — Updated by ${msgObj.operatorName}` : ''
                }`,
              });
            }
          });
        });
      });
    }
  } catch {
    // Ignore if homepage-data unavailable
  }

  return { items, notice };
}

/**
 * Fetches Government Departments strictly from Firebase `departments/`.
 */
export async function getPublicDepartments() {
  return fetchPublicCollectionFromFirebase('departments', null);
}

/**
 * Pure filter helper for Citizen Services.
 */
export function filterServices(items = [], { category = 'All', searchTerm = '' } = {}) {
  const q = searchTerm.trim().toLowerCase();
  return items.filter((svc) => {
    const matchesCategory = category === 'All' || svc.category === category;
    if (!matchesCategory) return false;
    if (!q) return true;
    const haystack = [
      svc.serviceName,
      svc.description,
      svc.responsibleDepartment,
      svc.category,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Pure filter helper for Government Schemes (supports multi-category tags).
 */
export function filterSchemes(items = [], { category = 'All', searchTerm = '' } = {}) {
  const q = searchTerm.trim().toLowerCase();
  return items.filter((sch) => {
    const matchesCategory =
      category === 'All' ||
      sch.category === category ||
      (Array.isArray(sch.categories) && sch.categories.includes(category));
    if (!matchesCategory) return false;
    if (!q) return true;
    const haystack = [
      sch.schemeName,
      sch.description,
      sch.benefits,
      sch.department,
      sch.governmentLevel,
      sch.category,
      ...(Array.isArray(sch.categories) ? sch.categories : []),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Pure filter helper for Grievance channels.
 */
export function filterGrievances(items = [], { searchTerm = '' } = {}) {
  const q = searchTerm.trim().toLowerCase();
  if (!q) return items;
  return items.filter((item) => {
    const haystack = [
      item.title,
      item.level,
      item.description,
      item.departmentContact,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}
