import crypto from 'node:crypto';
import { getFirebaseAdmin } from '../config/firebaseAdmin.js';
import { signEmployeeMediaUrl } from '../config/mediaSigning.js';
import { authorizeEmployeeTarget, getRoleDefinition, normalizeRoleKey } from '../config/roles.js';
import { resolveFirebaseLocationHierarchy } from './rtdbLocationResolver.js';
import { appendAuditLog } from './fileManagementService.js';
import { sendEmployeeAlertEmail } from './mailService.js';

export function isValidNineDigitId(value) {
  return /^\d{9}$/.test(String(value || '').trim());
}

export function isPanchayatDepartment(department) {
  return /\bpanchayat\b/i.test(String(department || '').trim());
}

function toLegacySlug(str) {
  return String(str || '').trim().replace(/[.#$\s[\]]/g, '-');
}

function pickValidAddress(...candidates) {
  for (const raw of candidates) {
    const clean = String(raw || '').trim();
    if (clean && !/^update\s*soon$/i.test(clean) && !/^n\/?a$/i.test(clean)) {
      return clean;
    }
  }
  return '';
}

/**
 * Resolves the official Village Panchayat office address from RTDB (`webManagement` overview,
 * `aboutPanchayatProfile`, `panchayatProfiles`, `locations/panchayats`, or legacy `homepage-data`).
 */
export async function resolvePanchayatOfficeAddress(
  db,
  { districtId = null, mandalId = null, villageId = null, panchayatId = null } = {}
) {
  const rawVillage = villageId || panchayatId;
  if (!db || !rawVillage) return '';

  let vid = String(rawVillage).trim();
  let did = districtId ? String(districtId).trim() : '';
  let mid = mandalId ? String(mandalId).trim() : '';

  try {
    const h = await resolveFirebaseLocationHierarchy({
      scopeLevel: 'village',
      districtId: did,
      mandalId: mid,
      villageId: vid,
    });
    if (h?.villageId) vid = h.villageId;
    if (h?.districtId) did = h.districtId;
    if (h?.mandalId) mid = h.mandalId;
  } catch {
    // Fallback to raw IDs
  }

  const candidateIds = Array.from(
    new Set([vid, vid.toLowerCase(), String(rawVillage).trim(), String(rawVillage).trim().toLowerCase()].filter(Boolean))
  );
  const primaryId = candidateIds[0];

  const [ovSnap, aboutSnap, profSnap, locSnap, legSnap] = await Promise.all([
    db.ref(`vms/webManagement/villages/${primaryId}/homepage/overview/officeAddress`).get().catch(() => null),
    db.ref(`vms/webManagement/villages/${primaryId}/aboutPanchayatProfile/officeDetails/officeAddress`).get().catch(() => null),
    db.ref(`vms/panchayatProfiles/${primaryId}/address`).get().catch(() => null),
    db.ref(`locations/panchayats/${primaryId}`).get().catch(() => null),
    did && mid
      ? db.ref(`homepage-data/${toLegacySlug(did)}/${toLegacySlug(mid)}/${toLegacySlug(primaryId)}/contact-us`).get().catch(() => null)
      : Promise.resolve(null),
  ]);

  const locVal = locSnap?.exists() ? locSnap.val() : {};
  const legVal = legSnap?.exists() ? legSnap.val() : {};

  let resolved = pickValidAddress(
    ovSnap?.exists() ? ovSnap.val() : '',
    aboutSnap?.exists() ? aboutSnap.val() : '',
    profSnap?.exists() ? profSnap.val() : '',
    locVal?.officeAddress,
    locVal?.address,
    legVal?.physicalAddress
  );

  // Also check alternative casing keys if normalized lowercase ID differs from raw ID
  if (!resolved && candidateIds.length > 1) {
    for (const altId of candidateIds.slice(1)) {
      const [altOv, altAbout, altProf] = await Promise.all([
        db.ref(`vms/webManagement/villages/${altId}/homepage/overview/officeAddress`).get().catch(() => null),
        db.ref(`vms/webManagement/villages/${altId}/aboutPanchayatProfile/officeDetails/officeAddress`).get().catch(() => null),
        db.ref(`vms/panchayatProfiles/${altId}/address`).get().catch(() => null),
      ]);
      resolved = pickValidAddress(
        altOv?.exists() ? altOv.val() : '',
        altAbout?.exists() ? altAbout.val() : '',
        altProf?.exists() ? altProf.val() : ''
      );
      if (resolved) break;
    }
  }

  return resolved;
}

/**
 * Resolves a 9-digit Employee User ID (e.g. 260150000) or official email to the active account's
 * sign-in email for Firebase Auth `signInWithEmailAndPassword` / `sendPasswordResetEmail`.
 * Only returns the sign-in email string when found and active; never exposes other profile fields.
 */
export async function resolveLoginEmailByIdentifier(identifier) {
  const clean = String(identifier || '').trim();
  if (!clean) {
    const err = new Error('Please enter your 9-digit User ID or Official Email.');
    err.statusCode = 400;
    throw err;
  }

  if (clean.includes('@')) {
    return { email: clean.toLowerCase(), resolvedBy: 'email' };
  }

  if (!isValidNineDigitId(clean)) {
    const err = new Error('Enter a valid 9-digit User ID (e.g., 260150000) or Official Email.');
    err.statusCode = 400;
    throw err;
  }

  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  let matched = null;
  const numSnap = await db.ref(`employeeNumbers/${clean}`).get();
  if (numSnap.exists()) {
    matched = numSnap.val();
  } else {
    const allSnap = await db.ref('employees').get();
    if (allSnap.exists()) {
      matched = Object.values(allSnap.val()).find(
        (v) => v && String(v.employeeId || '').trim() === clean
      );
    }
  }

  if (!matched || !matched.email) {
    const err = new Error(`No employee account found for User ID "${clean}".`);
    err.statusCode = 404;
    throw err;
  }

  if (String(matched.status || 'active').toLowerCase() !== 'active') {
    const err = new Error('This employee account is inactive. Contact your administrator.');
    err.statusCode = 403;
    throw err;
  }

  return {
    email: String(matched.email).trim().toLowerCase(),
    resolvedBy: 'employeeId',
  };
}

function hashDigits(text, digits = 2, min = 1, max = 99) {
  const str = String(text || '').trim().toLowerCase();
  if (!str) return '0'.repeat(digits);
  let sum = 0;
  for (let i = 0; i < str.length; i += 1) {
    sum = (sum * 31 + str.charCodeAt(i)) % 100000;
  }
  const span = Math.max(1, max - min + 1);
  const num = min + (sum % span);
  return String(num).padStart(digits, '0');
}

/**
 * Generates a structured, collision-free 9-digit Employee ID (e.g., 261200011)
 * derived from Region/Year ("26"), District (2 digits), Mandal (2 digits),
 * and Village/Sequence (3 digits).
 */
export function generateNineDigitEmployeeId(
  { districtId = '', mandalId = '', villageId = '' } = {},
  existingNumbersMap = {}
) {
  const prefix = '26';
  const distPart = districtId ? hashDigits(districtId, 2, 1, 28) : '00';
  const mandalPart = mandalId ? hashDigits(mandalId, 2, 1, 99) : '00';
  const seedVillage = Number(hashDigits(villageId || 'ap', 3, 10, 950));

  for (let offset = 0; offset < 990; offset += 1) {
    const seq = ((seedVillage + offset - 1) % 999) + 1;
    const candidate = `${prefix}${distPart}${mandalPart}${String(seq).padStart(3, '0')}`;
    if (!existingNumbersMap || !existingNumbersMap[candidate]) {
      return candidate;
    }
  }

  // Fallback random 9-digit candidate
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const candidate = `26${String(crypto.randomInt(1000000, 9999999))}`;
    if (!existingNumbersMap || !existingNumbersMap[candidate]) {
      return candidate;
    }
  }
  throw new Error('Unable to allocate a unique 9-digit Employee ID.');
}

function buildNumberIndexEntry(uid, profile, employeeId, roleDef) {
  return {
    employeeId,
    uid,
    displayName: profile?.displayName || profile?.name || profile?.email || uid,
    email: profile?.email || '',
    role: roleDef?.key || profile?.role || 'secretary',
    roleLabel: roleDef?.label || profile?.roleLabel || profile?.role || 'Employee',
    department: profile?.department || 'General',
    districtId: profile?.districtId || null,
    mandalId: profile?.mandalId || null,
    villageId: profile?.villageId || profile?.panchayatId || null,
    panchayatId: profile?.panchayatId || profile?.villageId || null,
    officeStatus: profile?.officeStatus || 'posted',
    status: profile?.status || 'active',
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Ensures an employee has a permanent 9-digit numeric ID stored on `employees/{uid}`
 * and indexed under `employeeNumbers/{employeeId}`.
 */
export async function ensureEmployeeNineDigitId(db, uid, profile = {}, roleDef = null) {
  const existing = String(profile?.employeeId || '').trim();
  const officeStatus = profile?.officeStatus || 'posted';

  if (isValidNineDigitId(existing)) {
    const indexSnap = await db.ref(`employeeNumbers/${existing}`).get().catch(() => null);
    if (!indexSnap || !indexSnap.exists() || indexSnap.val()?.uid !== uid) {
      await db
        .ref(`employeeNumbers/${existing}`)
        .set(buildNumberIndexEntry(uid, profile, existing, roleDef))
        .catch(() => null);
    }
    return {
      employeeId: existing,
      officeStatus,
      transferHistory: Array.isArray(profile?.transferHistory) ? profile.transferHistory : [],
    };
  }

  const numbersSnap = await db.ref('employeeNumbers').get().catch(() => null);
  const existingMap = numbersSnap?.exists() ? numbersSnap.val() : {};

  const employeeId = generateNineDigitEmployeeId(
    {
      districtId: profile?.districtId || '',
      mandalId: profile?.mandalId || '',
      villageId: profile?.villageId || profile?.panchayatId || '',
    },
    existingMap
  );

  const now = new Date().toISOString();
  const updates = {
    employeeId,
    officeStatus,
    updatedAt: now,
  };
  await db.ref(`employees/${uid}`).update(updates).catch(() => null);
  await db
    .ref(`employeeNumbers/${employeeId}`)
    .set(buildNumberIndexEntry(uid, { ...profile, ...updates }, employeeId, roleDef))
    .catch(() => null);

  return {
    employeeId,
    officeStatus,
    transferHistory: Array.isArray(profile?.transferHistory) ? profile.transferHistory : [],
  };
}

function toSafeEmployeeDto(uid, profile = {}) {
  const roleDef = getRoleDefinition(profile.role);
  return {
    uid,
    employeeId: profile.employeeId || null,
    displayName: profile.displayName || profile.name || profile.email || uid,
    email: profile.email || '',
    mobileNumber: profile.mobileNumber || '',
    designation: profile.designation || roleDef?.label || '',
    gender: profile.gender || '',
    officeAddress: profile.officeAddress || '',
    photoUrl: signEmployeeMediaUrl(profile.photoUrl || null),
    role: roleDef?.key || profile.role || '',
    roleLabel: roleDef?.label || profile.roleLabel || profile.role || '',
    department: profile.department || 'General',
    districtId: profile.districtId || null,
    mandalId: profile.mandalId || null,
    villageId: profile.villageId || profile.panchayatId || null,
    panchayatId: profile.panchayatId || profile.villageId || null,
    officeStatus: profile.officeStatus || 'posted',
    status: profile.status || 'active',
    relievedFrom: profile.relievedFrom || null,
    relievedAt: profile.relievedAt || null,
    transferHistory: Array.isArray(profile.transferHistory) ? profile.transferHistory : [],
    createdAt: profile.createdAt || null,
    lastLoginAt: profile.lastLoginAt || null,
    updatedAt: profile.updatedAt || profile.createdAt || null,
  };
}

export async function lookupEmployeeByNumber(employeeNumber) {
  const cleanId = String(employeeNumber || '').trim();
  if (!isValidNineDigitId(cleanId)) {
    const err = new Error('Employee ID must be an exact 9-digit number (e.g. 261200011).');
    err.statusCode = 400;
    throw err;
  }

  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  let uid = null;
  const numSnap = await db.ref(`employeeNumbers/${cleanId}`).get();
  if (numSnap.exists()) {
    uid = numSnap.val()?.uid || null;
  }

  if (!uid) {
    const allSnap = await db.ref('employees').get();
    if (allSnap.exists()) {
      for (const [key, val] of Object.entries(allSnap.val())) {
        if (val && String(val.employeeId || '').trim() === cleanId) {
          uid = key;
          break;
        }
      }
    }
  }

  if (!uid) {
    const err = new Error(`No employee found with 9-digit ID "${cleanId}".`);
    err.statusCode = 404;
    throw err;
  }

  const empSnap = await db.ref(`employees/${uid}`).get();
  if (!empSnap.exists()) {
    const err = new Error(`Employee profile missing for ID "${cleanId}".`);
    err.statusCode = 404;
    throw err;
  }

  return toSafeEmployeeDto(uid, empSnap.val());
}

export async function listScopedEmployees(callerEmployee) {
  const { db, configured, error } = getFirebaseAdmin();
  if (!configured || !db) throw new Error(`Firebase Admin SDK unavailable: ${error}`);

  const roleDef = getRoleDefinition(callerEmployee?.role);
  if (!roleDef) {
    const err = new Error('Unrecognized caller role.');
    err.statusCode = 403;
    throw err;
  }

  const snap = await db.ref('employees').get();
  if (!snap.exists()) return [];

  const rows = [];
  for (const [uid, rawProfile] of Object.entries(snap.val())) {
    if (!rawProfile || typeof rawProfile !== 'object') continue;
    const empRoleDef = getRoleDefinition(rawProfile.role);
    const { employeeId } = await ensureEmployeeNineDigitId(db, uid, rawProfile, empRoleDef);
    const dto = toSafeEmployeeDto(uid, { ...rawProfile, employeeId });

    const isSelf = uid === callerEmployee.uid;
    const isRelieved = dto.officeStatus === 'relieved';
    let visible = false;

    if (isSelf || roleDef.scopeLevel === 'state') {
      visible = true;
    } else if (roleDef.canTransferStaff && isRelieved) {
      // Managers can view relieved pool to add an employee to their new office by 9-digit ID
      visible = true;
    } else if (roleDef.scopeLevel === 'district' && dto.districtId === callerEmployee.districtId) {
      visible = true;
    } else if (
      roleDef.scopeLevel === 'mandal' &&
      dto.districtId === callerEmployee.districtId &&
      dto.mandalId === callerEmployee.mandalId
    ) {
      visible = true;
    } else if (
      roleDef.scopeLevel === 'village' &&
      dto.districtId === callerEmployee.districtId &&
      dto.mandalId === callerEmployee.mandalId &&
      (dto.villageId || dto.panchayatId) === (callerEmployee.villageId || callerEmployee.panchayatId)
    ) {
      visible = true;
    }

    if (visible) rows.push(dto);
  }

  return rows.sort((a, b) => String(a.displayName).localeCompare(String(b.displayName)));
}

/**
 * Relieves an employee from their current office using their 9-digit Employee ID.
 * Keeps their 9-digit ID intact and revokes active access to the old office until joined elsewhere.
 */
export async function relieveEmployeeByNumber({
  employeeNumber,
  remarks = '',
  actorEmployee,
}) {
  const actorRole = getRoleDefinition(actorEmployee?.role);
  if (!actorRole?.canTransferStaff) {
    const err = new Error(
      `Role "${actorRole?.label || actorEmployee?.role}" is not authorized to relieve staff.`
    );
    err.statusCode = 403;
    throw err;
  }

  const target = await lookupEmployeeByNumber(employeeNumber);
  if (target.officeStatus === 'relieved') {
    const err = new Error(
      `Employee "${target.displayName}" (ID: ${target.employeeId}) is already relieved and ready to join a new office.`
    );
    err.statusCode = 409;
    throw err;
  }

  // Manager must have authority over the employee's current office
  if (actorRole.scopeLevel !== 'state') {
    const check = authorizeEmployeeTarget(actorEmployee, {
      districtId: target.districtId,
      mandalId: target.mandalId,
      villageId: target.villageId || target.panchayatId,
    });
    if (!check.allowed) {
      const err = new Error(`Cannot relieve employee outside your office scope: ${check.reason}`);
      err.statusCode = 403;
      throw err;
    }
  }

  const { db, auth } = getFirebaseAdmin();
  const empSnap = await db.ref(`employees/${target.uid}`).get();
  const raw = empSnap.val() || {};
  const now = new Date().toISOString();

  const relievedSnapshot = {
    districtId: raw.districtId || null,
    mandalId: raw.mandalId || null,
    villageId: raw.villageId || raw.panchayatId || null,
    panchayatId: raw.panchayatId || raw.villageId || null,
    department: raw.department || 'General',
    role: raw.role || 'secretary',
    relievedAt: now,
    remarks: String(remarks || '').trim() || 'Relieved for transfer',
    relievedByName: actorEmployee.displayName || actorEmployee.email,
    relievedByEmployeeId: actorEmployee.employeeId || null,
  };

  const history = Array.isArray(raw.transferHistory) ? [...raw.transferHistory] : [];
  history.unshift({
    eventId: `trf_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`,
    action: 'relieved',
    employeeId: target.employeeId,
    fromOffice: relievedSnapshot,
    toOffice: null,
    actorName: actorEmployee.displayName || actorEmployee.email,
    actorEmployeeId: actorEmployee.employeeId || null,
    remarks: relievedSnapshot.remarks,
    timestamp: now,
  });

  const nextProfile = {
    ...raw,
    employeeId: target.employeeId,
    officeStatus: 'relieved',
    districtId: null,
    mandalId: null,
    villageId: null,
    panchayatId: null,
    relievedFrom: relievedSnapshot,
    relievedAt: now,
    transferHistory: history,
    updatedAt: now,
  };

  await db.ref(`employees/${target.uid}`).set(nextProfile);
  await db
    .ref(`employeeNumbers/${target.employeeId}`)
    .set(buildNumberIndexEntry(target.uid, nextProfile, target.employeeId, getRoleDefinition(raw.role)));

  // Clear location claims while relieved
  try {
    const authUser = await auth.getUser(target.uid);
    const claims = { ...(authUser.customClaims || {}) };
    delete claims.districtId;
    delete claims.mandalId;
    delete claims.villageId;
    delete claims.panchayatId;
    await auth.setCustomUserClaims(target.uid, claims);
  } catch {
    // Profile in RTDB remains authoritative even if user auth record update is skipped
  }

  await appendAuditLog(db, {
    action: 'employee_relieved',
    fileId: target.employeeId,
    relatedRecordId: target.uid,
    employee: actorEmployee,
    locationInfo: relievedSnapshot,
    details: `Relieved ${target.displayName} (ID: ${target.employeeId}) from ${
      [relievedSnapshot.villageId, relievedSnapshot.mandalId, relievedSnapshot.districtId]
        .filter(Boolean)
        .join(' > ') || 'AP Office'
    }. Remarks: ${relievedSnapshot.remarks}`,
  });

  if (target.email) {
    sendEmployeeAlertEmail({
      to: target.email,
      displayName: target.displayName,
      employeeId: target.employeeId,
      title: 'Relieved for Transfer / Reassignment',
      message: 'Your Employee Portal posting has been marked as Relieved for transfer.',
      details: [
        {
          label: 'Previous Office',
          value:
            [relievedSnapshot.villageId, relievedSnapshot.mandalId, relievedSnapshot.districtId]
              .filter(Boolean)
              .join(' > ') || 'AP Office',
        },
        { label: 'Processed By', value: actorEmployee.displayName || actorEmployee.email },
        { label: 'Remarks', value: relievedSnapshot.remarks },
      ],
    }).catch(() => null);
  }

  return toSafeEmployeeDto(target.uid, nextProfile);
}

/**
 * Adds a relieved employee (or transfers directly by Super Admin) into a new office
 * using the exact same 9-digit Employee ID.
 */
export async function assignEmployeeToNewOfficeByNumber({
  employeeNumber,
  districtId,
  mandalId,
  villageId,
  role,
  department,
  remarks = '',
  actorEmployee,
}) {
  const actorRole = getRoleDefinition(actorEmployee?.role);
  if (!actorRole?.canTransferStaff) {
    const err = new Error(
      `Role "${actorRole?.label || actorEmployee?.role}" is not authorized to add transferred staff.`
    );
    err.statusCode = 403;
    throw err;
  }

  const target = await lookupEmployeeByNumber(employeeNumber);
  if (target.officeStatus !== 'relieved' && actorRole.scopeLevel !== 'state') {
    const err = new Error(
      `Employee "${target.displayName}" (ID: ${target.employeeId}) is still active at "${
        target.villageId || target.mandalId || target.districtId || 'another office'
      }". Relieve them from their current office first.`
    );
    err.statusCode = 409;
    throw err;
  }

  const resolvedLocation = await resolveFirebaseLocationHierarchy({
    districtId,
    mandalId,
    villageId,
  });

  // Verify manager is authorized to add staff into the NEW destination office
  const destAuth = authorizeEmployeeTarget(actorEmployee, {
    districtId: resolvedLocation.districtId,
    mandalId: resolvedLocation.mandalId,
    villageId: resolvedLocation.villageId,
  });
  if (!destAuth.allowed) {
    const err = new Error(`Cannot assign employee outside your destination scope: ${destAuth.reason}`);
    err.statusCode = 403;
    throw err;
  }

  const nextRoleKey = normalizeRoleKey(role || target.role) || 'secretary';
  const nextRoleDef = getRoleDefinition(nextRoleKey);
  if (!nextRoleDef) {
    const err = new Error(`Invalid target role "${role}".`);
    err.statusCode = 400;
    throw err;
  }
  const nextDept = String(department || target.department || 'General').trim();

  const { db, auth } = getFirebaseAdmin();
  const empSnap = await db.ref(`employees/${target.uid}`).get();
  const raw = empSnap.val() || {};
  const now = new Date().toISOString();

  const history = Array.isArray(raw.transferHistory) ? [...raw.transferHistory] : [];
  history.unshift({
    eventId: `trf_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`,
    action: 'joined_new_office',
    employeeId: target.employeeId,
    fromOffice: raw.relievedFrom || {
      districtId: raw.districtId || null,
      mandalId: raw.mandalId || null,
      villageId: raw.villageId || null,
    },
    toOffice: {
      districtId: resolvedLocation.districtId,
      mandalId: resolvedLocation.mandalId,
      villageId: resolvedLocation.villageId,
      panchayatId: resolvedLocation.panchayatId,
      department: nextDept,
      role: nextRoleKey,
    },
    actorName: actorEmployee.displayName || actorEmployee.email,
    actorEmployeeId: actorEmployee.employeeId || null,
    remarks: String(remarks || '').trim() || 'Added to new office by 9-digit Employee ID',
    timestamp: now,
  });

  const nextVillageId = nextRoleDef.scopeLevel === 'village' ? resolvedLocation.villageId : null;
  const resolvedOfficeAddress =
    isPanchayatDepartment(nextDept) && nextVillageId
      ? await resolvePanchayatOfficeAddress(db, {
          districtId: nextRoleDef.scopeLevel === 'state' ? null : resolvedLocation.districtId,
          mandalId: ['mandal', 'village'].includes(nextRoleDef.scopeLevel)
            ? resolvedLocation.mandalId
            : null,
          villageId: nextVillageId,
        })
      : raw.officeAddress || '';

  const nextProfile = {
    ...raw,
    employeeId: target.employeeId,
    role: nextRoleDef.key,
    roleLabel: nextRoleDef.label,
    department: nextDept,
    districtId: nextRoleDef.scopeLevel === 'state' ? null : resolvedLocation.districtId,
    mandalId: ['mandal', 'village'].includes(nextRoleDef.scopeLevel)
      ? resolvedLocation.mandalId
      : null,
    villageId: nextVillageId,
    panchayatId: nextRoleDef.scopeLevel === 'village' ? resolvedLocation.panchayatId : null,
    officeAddress: resolvedOfficeAddress || raw.officeAddress || '',
    officeStatus: 'posted',
    status: 'active',
    relievedFrom: null,
    joinedAt: now,
    transferHistory: history,
    updatedAt: now,
  };

  await db.ref(`employees/${target.uid}`).set(nextProfile);
  await db
    .ref(`employeeNumbers/${target.employeeId}`)
    .set(buildNumberIndexEntry(target.uid, nextProfile, target.employeeId, nextRoleDef));

  try {
    const authUser = await auth.getUser(target.uid);
    const claims = {
      ...(authUser.customClaims || {}),
      role: nextRoleDef.key,
      department: nextDept,
      districtId: nextProfile.districtId,
      mandalId: nextProfile.mandalId,
      villageId: nextProfile.villageId,
      panchayatId: nextProfile.panchayatId,
    };
    await auth.setCustomUserClaims(target.uid, claims);
  } catch {
    // Non-fatal if custom claims cannot be updated
  }

  await appendAuditLog(db, {
    action: 'employee_joined_office',
    fileId: target.employeeId,
    relatedRecordId: target.uid,
    employee: actorEmployee,
    locationInfo: resolvedLocation,
    details: `Posted ${target.displayName} (ID: ${target.employeeId}) as ${nextRoleDef.label} (${nextDept}) at ${resolvedLocation.villageName}, ${resolvedLocation.mandalName}, ${resolvedLocation.districtName}.`,
  });

  if (nextProfile.email) {
    sendEmployeeAlertEmail({
      to: nextProfile.email,
      displayName: nextProfile.displayName,
      employeeId: target.employeeId,
      title: 'New Office Posting Confirmed',
      message: 'Your transfer/posting to a new office jurisdiction is now active on Mana Ooru VMS-AP.',
      details: [
        { label: 'Role', value: `${nextRoleDef.label} (${nextDept})` },
        {
          label: 'Office Jurisdiction',
          value: [resolvedLocation.villageName, resolvedLocation.mandalName, resolvedLocation.districtName]
            .filter(Boolean)
            .join(', '),
        },
        { label: 'Issued By', value: actorEmployee.displayName || actorEmployee.email },
      ],
    }).catch(() => null);
  }

  return toSafeEmployeeDto(target.uid, nextProfile);
}

/**
 * Creates or links a Firebase Auth employee account and assigns their permanent 9-digit Employee ID.
 * Prevents role escalation (managers cannot assign a role higher than their own rank).
 */
export async function assignNewEmployeeByAdmin({
  email,
  displayName,
  gender = '',
  mobileNumber = '',
  designation = '',
  role,
  department = 'General',
  districtId,
  mandalId,
  villageId,
  initialPassword = '',
  actorEmployee,
}) {
  const actorRole = getRoleDefinition(actorEmployee?.role);
  if (!actorRole?.canManageEmployees && !actorRole?.canTransferStaff) {
    const err = new Error('Only authorized administrators can create or onboard staff.');
    err.statusCode = 403;
    throw err;
  }

  const targetRoleDef = getRoleDefinition(role);
  if (!targetRoleDef) {
    const err = new Error(`Invalid employee role "${role}".`);
    err.statusCode = 400;
    throw err;
  }
  if (
    actorRole.scopeLevel !== 'state' &&
    (targetRoleDef.rank || 1) >= (actorRole.rank || 1)
  ) {
    const err = new Error(
      `Hierarchy policy: "${actorRole.label}" can only create or assign lower-tier roles within their jurisdiction.`
    );
    err.statusCode = 403;
    throw err;
  }

  const { db, auth } = getFirebaseAdmin();
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) {
    const err = new Error('Employee email is required.');
    err.statusCode = 400;
    throw err;
  }

  let userRecord = await auth.getUserByEmail(cleanEmail).catch(() => null);
  if (!userRecord) {
    if (!initialPassword || String(initialPassword).length < 6) {
      const err = new Error(
        `No Firebase Auth account exists for "${cleanEmail}". Provide an initial password (min 6 chars) to create the Firebase account automatically.`
      );
      err.statusCode = 400;
      throw err;
    }
    userRecord = await auth.createUser({
      email: cleanEmail,
      password: String(initialPassword),
      displayName: String(displayName || '').trim() || cleanEmail,
      disabled: false,
    });
  }

  let resolvedLoc = { districtId: null, mandalId: null, villageId: null, panchayatId: null };
  if (targetRoleDef.scopeLevel !== 'state') {
    resolvedLoc = await resolveFirebaseLocationHierarchy({
      scopeLevel: targetRoleDef.scopeLevel,
      districtId,
      mandalId,
      villageId,
    });
    const destAuth = authorizeEmployeeTarget(actorEmployee, {
      scopeLevel: targetRoleDef.scopeLevel,
      districtId: resolvedLoc.districtId,
      mandalId: resolvedLoc.mandalId,
      villageId: resolvedLoc.villageId,
    });
    if (!destAuth.allowed) {
      const err = new Error(`Destination office outside your scope: ${destAuth.reason}`);
      err.statusCode = 403;
      throw err;
    }
  }

  const existingSnap = await db.ref(`employees/${userRecord.uid}`).get();
  const existingProfile = existingSnap.exists() ? existingSnap.val() : {};
  const numbersSnap = await db.ref('employeeNumbers').get().catch(() => null);
  const numbersMap = numbersSnap?.exists() ? numbersSnap.val() : {};

  const employeeId = isValidNineDigitId(existingProfile?.employeeId)
    ? existingProfile.employeeId
    : generateNineDigitEmployeeId(resolvedLoc, numbersMap);

  const now = new Date().toISOString();
  const resolvedDept = String(department || 'General').trim();
  const createdVillageId = targetRoleDef.scopeLevel === 'village' ? resolvedLoc.villageId : null;
  const createdOfficeAddress =
    isPanchayatDepartment(resolvedDept) && createdVillageId
      ? await resolvePanchayatOfficeAddress(db, {
          districtId: targetRoleDef.scopeLevel === 'state' ? null : resolvedLoc.districtId,
          mandalId: ['mandal', 'village'].includes(targetRoleDef.scopeLevel)
            ? resolvedLoc.mandalId
            : null,
          villageId: createdVillageId,
        })
      : existingProfile.officeAddress || '';

  const nextProfile = {
    ...existingProfile,
    uid: userRecord.uid,
    employeeId,
    email: userRecord.email || cleanEmail,
    displayName:
      String(displayName || '').trim() || existingProfile.displayName || userRecord.displayName || cleanEmail,
    gender: String(gender || '').trim() || existingProfile.gender || '',
    mobileNumber: String(mobileNumber || '').trim() || existingProfile.mobileNumber || '',
    designation: String(designation || '').trim() || existingProfile.designation || targetRoleDef.label,
    role: targetRoleDef.key,
    roleLabel: targetRoleDef.label,
    department: resolvedDept,
    districtId: targetRoleDef.scopeLevel === 'state' ? null : resolvedLoc.districtId,
    mandalId: ['mandal', 'village'].includes(targetRoleDef.scopeLevel) ? resolvedLoc.mandalId : null,
    villageId: createdVillageId,
    panchayatId: targetRoleDef.scopeLevel === 'village' ? resolvedLoc.panchayatId : null,
    officeAddress: createdOfficeAddress,
    officeStatus: 'posted',
    status: 'active',
    createdAt: existingProfile.createdAt || now,
    updatedAt: now,
  };

  await db.ref(`employees/${userRecord.uid}`).set(nextProfile);
  await db
    .ref(`employeeNumbers/${employeeId}`)
    .set(buildNumberIndexEntry(userRecord.uid, nextProfile, employeeId, targetRoleDef));

  await auth.setCustomUserClaims(userRecord.uid, {
    ...(userRecord.customClaims || {}),
    admin: targetRoleDef.key === 'super_admin' ? true : undefined,
    role: targetRoleDef.key,
    department: nextProfile.department,
    districtId: nextProfile.districtId,
    mandalId: nextProfile.mandalId,
    villageId: nextProfile.villageId,
    panchayatId: nextProfile.panchayatId,
  });

  await appendAuditLog(db, {
    action: 'employee_registered',
    fileId: employeeId,
    relatedRecordId: userRecord.uid,
    employee: actorEmployee,
    locationInfo: resolvedLoc,
    details: `Created/assigned 9-digit Employee ID ${employeeId} to ${nextProfile.displayName} (${targetRoleDef.label}).`,
  });

  if (nextProfile.email) {
    sendEmployeeAlertEmail({
      to: nextProfile.email,
      displayName: nextProfile.displayName,
      employeeId,
      title: 'Employee Portal Account Activated',
      message:
        'Your official Mana Ooru VMS-AP Employee Portal account has been created/linked. You can sign in with your 9-digit User ID or official email.',
      details: [
        { label: '9-Digit User ID', value: employeeId },
        { label: 'Assigned Role', value: `${targetRoleDef.label} (${resolvedDept})` },
        {
          label: 'Jurisdiction',
          value:
            [resolvedLoc.villageId, resolvedLoc.mandalId, resolvedLoc.districtId].filter(Boolean).join(', ') ||
            'Andhra Pradesh (Statewide)',
        },
      ],
    }).catch(() => null);
  }

  return toSafeEmployeeDto(userRecord.uid, nextProfile);
}

/**
 * Updates employee details, role, location scope, or department with strict anti-self-escalation checks.
 */
export async function updateEmployeeAccount({ targetUid, updates = {}, actorEmployee }) {
  const actorRole = getRoleDefinition(actorEmployee?.role);
  if (!actorRole?.canManageEmployees) {
    const err = new Error('Role does not have Manage Employees permission.');
    err.statusCode = 403;
    throw err;
  }

  if (targetUid === actorEmployee.uid && actorRole.key !== 'super_admin') {
    const err = new Error(
      'Security policy: Employees cannot modify their own role, permissions, or assigned location.'
    );
    err.statusCode = 403;
    throw err;
  }

  const { db, auth } = getFirebaseAdmin();
  const snap = await db.ref(`employees/${targetUid}`).get();
  if (!snap.exists()) {
    const err = new Error('Target employee profile not found.');
    err.statusCode = 404;
    throw err;
  }
  const existing = snap.val();
  const existingRoleDef = getRoleDefinition(existing.role);

  if (existingRoleDef && (existingRoleDef.rank || 1) > (actorRole.rank || 1)) {
    const err = new Error('Cannot edit an employee with a higher administrative role.');
    err.statusCode = 403;
    throw err;
  }

  // Verify existing scope if not Super Admin
  if (actorRole.scopeLevel !== 'state' && existing.districtId) {
    const currentCheck = authorizeEmployeeTarget(actorEmployee, {
      scopeLevel: existingRoleDef?.scopeLevel || 'village',
      districtId: existing.districtId,
      mandalId: existing.mandalId,
      villageId: existing.villageId || existing.panchayatId,
    });
    if (!currentCheck.allowed) {
      const err = new Error(`Target employee is outside your scope: ${currentCheck.reason}`);
      err.statusCode = 403;
      throw err;
    }
  }

  const nextRoleKey = normalizeRoleKey(updates.role || existing.role);
  const nextRoleDef = getRoleDefinition(nextRoleKey);
  if (!nextRoleDef) throw new Error(`Invalid role "${updates.role}".`);

  if ((nextRoleDef.rank || 1) > (actorRole.rank || 1)) {
    const err = new Error(
      `Security policy: "${actorRole.label}" cannot escalate role to "${nextRoleDef.label}".`
    );
    err.statusCode = 403;
    throw err;
  }

  const nextDistrictId = updates.districtId !== undefined ? updates.districtId : existing.districtId;
  const nextMandalId = updates.mandalId !== undefined ? updates.mandalId : existing.mandalId;
  const nextVillageId = updates.villageId !== undefined ? updates.villageId : existing.villageId;

  let resolvedLoc = { districtId: null, mandalId: null, villageId: null, panchayatId: null };
  if (nextRoleDef.scopeLevel !== 'state') {
    resolvedLoc = await resolveFirebaseLocationHierarchy({
      scopeLevel: nextRoleDef.scopeLevel,
      districtId: nextDistrictId,
      mandalId: nextMandalId,
      villageId: nextVillageId,
    });
    const destAuth = authorizeEmployeeTarget(actorEmployee, {
      scopeLevel: nextRoleDef.scopeLevel,
      districtId: resolvedLoc.districtId,
      mandalId: resolvedLoc.mandalId,
      villageId: resolvedLoc.villageId,
    });
    if (!destAuth.allowed) {
      const err = new Error(`Destination scope denied: ${destAuth.reason}`);
      err.statusCode = 403;
      throw err;
    }
  }

  const ensured = await ensureEmployeeNineDigitId(db, targetUid, existing, nextRoleDef);
  const now = new Date().toISOString();
  const updatedDept =
    updates.department !== undefined ? String(updates.department).trim() : existing.department || 'General';
  const updatedVillageId = nextRoleDef.scopeLevel === 'village' ? resolvedLoc.villageId : null;
  const updatedDistrictId = nextRoleDef.scopeLevel === 'state' ? null : resolvedLoc.districtId;
  const updatedMandalId = ['mandal', 'village'].includes(nextRoleDef.scopeLevel) ? resolvedLoc.mandalId : null;
  let updatedOfficeAddress =
    updates.officeAddress !== undefined ? String(updates.officeAddress).trim() : existing.officeAddress || '';

  if (isPanchayatDepartment(updatedDept) && updatedVillageId) {
    const panchayatAddr = await resolvePanchayatOfficeAddress(db, {
      districtId: updatedDistrictId,
      mandalId: updatedMandalId,
      villageId: updatedVillageId,
    });
    if (panchayatAddr && (updates.officeAddress === undefined || !updatedOfficeAddress)) {
      updatedOfficeAddress = panchayatAddr;
    }
  }

  const nextProfile = {
    ...existing,
    employeeId: ensured.employeeId,
    displayName:
      updates.displayName !== undefined ? String(updates.displayName).trim() : existing.displayName,
    gender:
      updates.gender !== undefined ? String(updates.gender).trim() : existing.gender || '',
    mobileNumber:
      updates.mobileNumber !== undefined ? String(updates.mobileNumber).trim() : existing.mobileNumber || '',
    designation:
      updates.designation !== undefined ? String(updates.designation).trim() : existing.designation || nextRoleDef.label,
    role: nextRoleDef.key,
    roleLabel: nextRoleDef.label,
    department: updatedDept,
    districtId: updatedDistrictId,
    mandalId: updatedMandalId,
    villageId: updatedVillageId,
    panchayatId: nextRoleDef.scopeLevel === 'village' ? resolvedLoc.panchayatId : null,
    officeAddress: updatedOfficeAddress,
    updatedAt: now,
  };

  await db.ref(`employees/${targetUid}`).set(nextProfile);
  await db
    .ref(`employeeNumbers/${ensured.employeeId}`)
    .set(buildNumberIndexEntry(targetUid, nextProfile, ensured.employeeId, nextRoleDef));

  try {
    const authUser = await auth.getUser(targetUid);
    await auth.setCustomUserClaims(targetUid, {
      ...(authUser.customClaims || {}),
      role: nextRoleDef.key,
      department: nextProfile.department,
      districtId: nextProfile.districtId,
      mandalId: nextProfile.mandalId,
      villageId: nextProfile.villageId,
      panchayatId: nextProfile.panchayatId,
    });
  } catch {
    // Profile RTDB remains authoritative
  }

  const roleChanged = existing.role !== nextRoleDef.key;
  await appendAuditLog(db, {
    action: roleChanged ? 'permission_change' : 'employee_updated',
    fileId: ensured.employeeId,
    relatedRecordId: targetUid,
    employee: actorEmployee,
    locationInfo: resolvedLoc,
    details: `${roleChanged ? 'Updated permissions/role' : 'Updated profile'} for ${
      nextProfile.displayName
    } (ID: ${ensured.employeeId}) -> ${nextRoleDef.label}, Dept: ${nextProfile.department}.`,
  });

  return toSafeEmployeeDto(targetUid, nextProfile);
}

/**
 * Activates or deactivates an employee account in both RTDB and Firebase Auth.
 */
export async function toggleEmployeeAccountStatus({ targetUid, status, actorEmployee }) {
  const actorRole = getRoleDefinition(actorEmployee?.role);
  if (!actorRole?.canManageEmployees) {
    const err = new Error('Not authorized to activate or deactivate employee accounts.');
    err.statusCode = 403;
    throw err;
  }
  if (targetUid === actorEmployee.uid) {
    const err = new Error('Employees cannot deactivate their own active session.');
    err.statusCode = 403;
    throw err;
  }

  const nextStatus = status === 'inactive' ? 'inactive' : 'active';
  const { db, auth } = getFirebaseAdmin();
  const snap = await db.ref(`employees/${targetUid}`).get();
  if (!snap.exists()) {
    const err = new Error('Employee not found.');
    err.statusCode = 404;
    throw err;
  }

  const existing = snap.val();
  const existingRole = getRoleDefinition(existing.role);
  if (existingRole && (existingRole.rank || 1) > (actorRole.rank || 1)) {
    const err = new Error('Cannot change status of a higher-ranking administrator.');
    err.statusCode = 403;
    throw err;
  }

  if (actorRole.scopeLevel !== 'state' && existing.districtId) {
    const check = authorizeEmployeeTarget(actorEmployee, {
      scopeLevel: existingRole?.scopeLevel || 'village',
      districtId: existing.districtId,
      mandalId: existing.mandalId,
      villageId: existing.villageId || existing.panchayatId,
    });
    if (!check.allowed) {
      const err = new Error(check.reason);
      err.statusCode = 403;
      throw err;
    }
  }

  const now = new Date().toISOString();
  await db.ref(`employees/${targetUid}`).update({ status: nextStatus, updatedAt: now });
  if (existing.employeeId) {
    await db
      .ref(`employeeNumbers/${existing.employeeId}`)
      .update({ status: nextStatus, updatedAt: now })
      .catch(() => null);
  }
  await auth.updateUser(targetUid, { disabled: nextStatus !== 'active' }).catch(() => null);

  await appendAuditLog(db, {
    action: nextStatus === 'active' ? 'employee_activated' : 'employee_deactivated',
    fileId: existing.employeeId || targetUid,
    relatedRecordId: targetUid,
    employee: actorEmployee,
    locationInfo: existing,
    details: `Set account status of ${existing.displayName} (ID: ${
      existing.employeeId || 'N/A'
    }) to "${nextStatus}".`,
  });

  if (existing.email) {
    sendEmployeeAlertEmail({
      to: existing.email,
      displayName: existing.displayName,
      employeeId: existing.employeeId || '',
      title: `Employee Account ${nextStatus === 'active' ? 'Activated' : 'Deactivated'}`,
      message: `Your Employee Portal account access has been marked as ${nextStatus.toUpperCase()} by an administrator.`,
      details: [
        { label: 'Account Status', value: nextStatus.toUpperCase() },
        { label: 'Updated By', value: actorEmployee.displayName || actorEmployee.email },
      ],
    }).catch(() => null);
  }

  return toSafeEmployeeDto(targetUid, { ...existing, status: nextStatus, updatedAt: now });
}

/**
 * Generates a secure Firebase Authentication password reset link and logs the administrative action.
 */
export async function initiateEmployeePasswordReset({ targetUid, actorEmployee }) {
  const isSelf = targetUid === actorEmployee.uid;
  const actorRole = getRoleDefinition(actorEmployee?.role);
  if (!isSelf && !actorRole?.canManageEmployees) {
    const err = new Error('Not authorized to reset password for another employee.');
    err.statusCode = 403;
    throw err;
  }

  const { db, auth } = getFirebaseAdmin();
  const snap = await db.ref(`employees/${targetUid}`).get();
  if (!snap.exists()) {
    const err = new Error('Employee not found.');
    err.statusCode = 404;
    throw err;
  }

  const target = snap.val();
  if (!isSelf && actorRole.scopeLevel !== 'state' && target.districtId) {
    const check = authorizeEmployeeTarget(actorEmployee, {
      scopeLevel: getRoleDefinition(target.role)?.scopeLevel || 'village',
      districtId: target.districtId,
      mandalId: target.mandalId,
      villageId: target.villageId || target.panchayatId,
    });
    if (!check.allowed) {
      const err = new Error(check.reason);
      err.statusCode = 403;
      throw err;
    }
  }

  const email = target.email;
  if (!email) throw new Error('Target employee has no email configured.');

  const resetLink = await auth.generatePasswordResetLink(email);
  await appendAuditLog(db, {
    action: 'password_reset_link_generated',
    fileId: target.employeeId || targetUid,
    relatedRecordId: targetUid,
    employee: actorEmployee,
    locationInfo: target,
    details: `Generated Firebase password reset link for ${target.displayName} (${email}).`,
  });

  sendEmployeeAlertEmail({
    to: email,
    displayName: target.displayName,
    employeeId: target.employeeId || '',
    title: 'Administrator Password Reset Notification',
    message:
      'An administrator initiated a password reset for your Employee Portal account. You can use the reset link below or use Forgot Password (6-digit Email OTP) on the login page.',
    details: [
      { label: 'Official Email', value: email },
      { label: 'Initiated By', value: actorEmployee.displayName || actorEmployee.email },
      { label: 'Reset Link', value: resetLink },
    ],
  }).catch(() => null);

  return {
    email,
    resetLink,
    message: `Secure Firebase password reset link generated and alerted for ${email}.`,
  };
}

/**
 * Updates complete personal & official profile details exclusively for Super Admin.
 * Non-Super Admin roles are blocked on the backend (403); their profiles are managed by administrators.
 */
export async function updateSelfEmployeeProfile({ employee, updates = {}, photoFile = null }) {
  if (employee?.role !== 'super_admin') {
    const err = new Error(
      'Profile editing in Settings is restricted to Super Admin only. Contact your administrator for updates.'
    );
    err.statusCode = 403;
    throw err;
  }

  const { db, auth } = getFirebaseAdmin();
  const snap = await db.ref(`employees/${employee.uid}`).get();
  const existing = snap.exists() ? snap.val() : {};
  const now = new Date().toISOString();

  const nextName =
    updates.displayName !== undefined
      ? String(updates.displayName).trim()
      : existing.displayName || employee.displayName || '';
  if (!nextName || nextName.length < 2) {
    const err = new Error('Full Name is required (minimum 2 characters).');
    err.statusCode = 400;
    throw err;
  }

  const nextEmail =
    updates.email !== undefined && String(updates.email).trim()
      ? String(updates.email).trim().toLowerCase()
      : existing.email || employee.email || '';

  let resolvedPhotoUrl =
    updates.photoUrl !== undefined
      ? String(updates.photoUrl || '').trim() || null
      : existing.photoUrl || employee.photoUrl || null;

  if (photoFile) {
    const { ensureHierarchyFolders, uploadFileToDrive } = await import('./googleDriveService.js');
    const folderInfo = await ensureHierarchyFolders(
      { scopeLevel: 'state', districtName: 'Andhra Pradesh', partName: 'General' },
      'Images'
    );
    const uploaded = await uploadFileToDrive({
      drive: folderInfo.drive,
      folderId: folderInfo.categoryFolderId,
      fileName: `employee_profile_${employee.uid}_${Date.now()}_${photoFile.originalname.replace(/\s+/g, '_')}`,
      mimeType: photoFile.mimetype,
      buffer: photoFile.buffer,
      description: `Internal Employee Profile Photo (${employee.employeeId || employee.uid})`,
      appProperties: { visibility: 'internal', module: 'employee_profile' },
    });
    if (uploaded?.id) {
      resolvedPhotoUrl = `/api/drive/employee-media/${encodeURIComponent(uploaded.id)}`;
    }
  }

  const patch = {
    uid: employee.uid,
    employeeId: employee.employeeId || existing.employeeId || null,
    displayName: nextName,
    email: nextEmail,
    mobileNumber:
      updates.mobileNumber !== undefined ? String(updates.mobileNumber).trim() : existing.mobileNumber || '',
    designation:
      updates.designation !== undefined
        ? String(updates.designation).trim() || 'Super Admin'
        : existing.designation || 'Super Admin',
    department:
      updates.department !== undefined
        ? String(updates.department).trim() || 'General'
        : existing.department || 'General',
    gender: updates.gender !== undefined ? String(updates.gender).trim() : existing.gender || '',
    officeAddress:
      updates.officeAddress !== undefined ? String(updates.officeAddress).trim() : existing.officeAddress || '',
    photoUrl: resolvedPhotoUrl,
    role: 'super_admin',
    roleLabel: 'Super Admin',
    officeStatus: existing.officeStatus || 'posted',
    status: 'active',
    createdAt: existing.createdAt || now,
    updatedAt: now,
  };

  await db.ref(`employees/${employee.uid}`).update(patch);
  if (patch.employeeId) {
    await db
      .ref(`employeeNumbers/${patch.employeeId}`)
      .update({
        displayName: patch.displayName,
        email: patch.email,
        department: patch.department,
        updatedAt: now,
      })
      .catch(() => null);
  }

  // Keep Firebase Authentication displayName / email synchronized
  try {
    const authUpdates = { displayName: patch.displayName };
    if (nextEmail && nextEmail !== employee.email) {
      authUpdates.email = nextEmail;
    }
    await auth.updateUser(employee.uid, authUpdates);
  } catch {
    // Profile update in RTDB succeeds even if Auth email change requires recent sign-in
  }

  await appendAuditLog(db, {
    action: 'super_admin_profile_update',
    fileId: patch.employeeId || employee.uid,
    relatedRecordId: employee.uid,
    employee: { ...employee, displayName: patch.displayName },
    details: `Updated Super Admin profile details for ${patch.displayName} (ID: ${patch.employeeId || 'N/A'}).`,
  });

  return toSafeEmployeeDto(employee.uid, { ...existing, ...patch });
}
