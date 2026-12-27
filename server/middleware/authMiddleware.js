import { getFirebaseAdmin } from '../config/firebaseAdmin.js';
import { signEmployeeMediaUrl } from '../config/mediaSigning.js';
import { getRoleDefinition, normalizeRoleKey } from '../config/roles.js';
import {
  ensureEmployeeNineDigitId,
  isPanchayatDepartment,
  resolvePanchayatOfficeAddress,
} from '../services/employeeDirectoryService.js';

/**
 * Verifies the caller's Firebase ID token using Firebase Admin SDK and resolves
 * their active Employee profile & role/location binding from `employees/{uid}` + custom claims.
 */
export async function requireAuthenticatedEmployee(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing Firebase authentication token.' });
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    return res.status(401).json({ error: 'Empty authentication token.' });
  }

  const { auth, db, configured, error } = getFirebaseAdmin();
  if (!configured || !auth || !db) {
    return res.status(503).json({
      error: `Backend Firebase Admin SDK is not configured: ${error}`,
    });
  }

  try {
    const decoded = await auth.verifyIdToken(idToken);
    const empSnap = await db.ref(`employees/${decoded.uid}`).get();
    const profile = empSnap.exists() ? empSnap.val() : null;

    // Combine RTDB employee profile with verified token custom claims
    const rawRole = profile?.role || (decoded.admin === true ? 'super_admin' : decoded.role);
    const roleKey = normalizeRoleKey(rawRole);
    const roleDef = getRoleDefinition(roleKey);

    if (!roleDef) {
      return res.status(403).json({
        error:
          'No authorized Employee role found for your account. Contact Super Admin to provision employees/{uid}.',
      });
    }

    const status = String(profile?.status || (decoded.admin ? 'active' : 'inactive')).toLowerCase();
    if (status !== 'active') {
      return res.status(403).json({
        error: 'Your employee account is not active.',
      });
    }

    const ensuredId = await ensureEmployeeNineDigitId(db, decoded.uid, profile || {}, roleDef);
    const nowIso = new Date().toISOString();

    if (req.path === '/employee/me') {
      db.ref(`employees/${decoded.uid}`).update({ lastLoginAt: nowIso }).catch(() => null);
    }

    const resolvedDepartment = profile?.department || decoded.department || null;
    const resolvedDistrictId = profile?.districtId || decoded.districtId || null;
    const resolvedMandalId = profile?.mandalId || decoded.mandalId || null;
    const resolvedVillageId =
      profile?.villageId || profile?.panchayatId || decoded.villageId || null;
    const resolvedPanchayatId =
      profile?.panchayatId || profile?.villageId || decoded.panchayatId || null;

    let resolvedOfficeAddress = profile?.officeAddress || '';
    if (
      req.path === '/employee/me' &&
      isPanchayatDepartment(resolvedDepartment) &&
      (resolvedVillageId || resolvedPanchayatId)
    ) {
      const panchayatAddr = await resolvePanchayatOfficeAddress(db, {
        districtId: resolvedDistrictId,
        mandalId: resolvedMandalId,
        villageId: resolvedVillageId,
        panchayatId: resolvedPanchayatId,
      }).catch(() => '');
      if (panchayatAddr) {
        resolvedOfficeAddress = panchayatAddr;
      }
    }

    req.employee = {
      uid: decoded.uid,
      employeeId: ensuredId.employeeId,
      email: decoded.email || profile?.email || '',
      displayName: profile?.displayName || decoded.name || decoded.email || decoded.uid,
      mobileNumber: profile?.mobileNumber || '',
      designation: profile?.designation || roleDef.label,
      gender: profile?.gender || '',
      officeAddress: resolvedOfficeAddress,
      photoUrl: signEmployeeMediaUrl(profile?.photoUrl || decoded.picture || null),
      role: roleDef.key,
      roleLabel: roleDef.label,
      roleDef,
      officeStatus: ensuredId.officeStatus || profile?.officeStatus || 'posted',
      transferHistory: ensuredId.transferHistory || [],
      relievedFrom: profile?.relievedFrom || null,
      districtId: resolvedDistrictId,
      mandalId: resolvedMandalId,
      villageId: resolvedVillageId,
      panchayatId: resolvedPanchayatId,
      partId: profile?.partId || null,
      department: resolvedDepartment,
      createdAt: profile?.createdAt || null,
      lastLoginAt: profile?.lastLoginAt || nowIso,
      status,
    };

    return next();
  } catch (err) {
    return res.status(401).json({
      error: `Invalid or expired Firebase session: ${err.message}`,
    });
  }
}
