#!/usr/bin/env node
/**
 * Admin CLI helper to provision an active Employee profile under `employees/{uid}`
 * (and set Firebase Auth custom claims) on `vms-ap`.
 *
 * Usage:
 *   node scripts/provisionEmployee.mjs --uid <firebaseUid> --role super_admin
 */
import { getFirebaseAdmin } from '../server/config/firebaseAdmin.js';
import { getRoleDefinition } from '../server/config/roles.js';

const args = process.argv.slice(2);
const getArg = (flag) => {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : null;
};

const uid = getArg('--uid');
const emailArg = getArg('--email');
const nameArg = getArg('--name');
const roleInput = getArg('--role');
const districtId = getArg('--district') || null;
const mandalId = getArg('--mandal') || null;
const villageId = getArg('--village') || null;
const department = getArg('--department') || 'General';

if (!uid || !roleInput) {
  console.error(
    'Usage: node scripts/provisionEmployee.mjs --uid <uid> --role <role> [--email <email>] [--name <name>] [--district <id>] [--mandal <id>] [--village <id>] [--department <dept>]'
  );
  process.exit(1);
}

const roleDef = getRoleDefinition(roleInput);
if (!roleDef) {
  console.error(`Invalid role "${roleInput}".`);
  process.exit(1);
}

const { auth, db, configured, error } = getFirebaseAdmin();
if (!configured || !auth || !db) {
  console.error(`Cannot provision employee: ${error}`);
  process.exit(1);
}

let userInfo = null;
try {
  userInfo = await auth.getUser(uid);
} catch {
  // User lookup optional if custom UID or auth user not fetched
}

const email = emailArg || userInfo?.email || '';
const displayName = nameArg || userInfo?.displayName || email || uid;

const record = {
  uid,
  email,
  displayName,
  role: roleDef.key,
  roleLabel: roleDef.label,
  districtId,
  mandalId,
  villageId,
  panchayatId: villageId,
  department,
  status: 'active',
  updatedAt: new Date().toISOString(),
};

await db.ref(`employees/${uid}`).set(record);

if (roleDef.key === 'super_admin') {
  await auth.setCustomUserClaims(uid, { admin: true, role: 'super_admin' });
} else {
  await auth.setCustomUserClaims(uid, {
    admin: false,
    role: roleDef.key,
    districtId,
    mandalId,
    villageId,
  });
}

console.log('Provisioned employee successfully:', record);
process.exit(0);
