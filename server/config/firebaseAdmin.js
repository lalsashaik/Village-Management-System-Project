import fs from 'node:fs';
import path from 'node:path';
import { initializeApp, getApps, getApp, cert, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getDatabase } from 'firebase-admin/database';
import { serverConfig } from './env.js';

let adminAppInstance = null;
let initError = null;

function resolveCredential() {
  const { serviceAccountJson, serviceAccountPath } = serverConfig.firebase;

  if (serviceAccountJson) {
    try {
      return cert(JSON.parse(serviceAccountJson));
    } catch (err) {
      throw new Error(`Invalid FIREBASE_SERVICE_ACCOUNT_JSON: ${err.message}`);
    }
  }

  if (serviceAccountPath) {
    const resolved = path.isAbsolute(serviceAccountPath)
      ? serviceAccountPath
      : path.resolve(serverConfig.projectRoot, serviceAccountPath);

    if (!fs.existsSync(resolved)) {
      throw new Error(`Firebase service account file not found at: ${resolved}`);
    }
    return cert(JSON.parse(fs.readFileSync(resolved, 'utf8')));
  }

  const runningInGcp = Boolean(
    process.env.K_SERVICE || process.env.FUNCTION_TARGET || process.env.GOOGLE_CLOUD_PROJECT
  );
  if (runningInGcp) {
    return applicationDefault();
  }

  throw new Error(
    'Firebase Admin credentials not configured. Set GOOGLE_APPLICATION_CREDENTIALS or FIREBASE_SERVICE_ACCOUNT_JSON in .env.'
  );
}

export function getFirebaseAdmin() {
  if (adminAppInstance) {
    return {
      app: adminAppInstance,
      auth: getAuth(adminAppInstance),
      db: getDatabase(adminAppInstance),
      configured: true,
      error: null,
    };
  }

  if (initError) {
    return {
      app: null,
      auth: null,
      db: null,
      configured: false,
      error: initError,
    };
  }

  try {
    adminAppInstance =
      getApps().length > 0
        ? getApp()
        : initializeApp({
            credential: resolveCredential(),
            databaseURL: serverConfig.firebase.databaseURL,
            projectId: serverConfig.firebase.projectId,
          });

    return {
      app: adminAppInstance,
      auth: getAuth(adminAppInstance),
      db: getDatabase(adminAppInstance),
      configured: true,
      error: null,
    };
  } catch (err) {
    initError = err.message;
    return {
      app: null,
      auth: null,
      db: null,
      configured: false,
      error: initError,
    };
  }
}

export default getFirebaseAdmin;
