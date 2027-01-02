import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { google } from 'googleapis';
import { serverConfig } from '../config/env.js';
import { getFirebaseAdmin } from '../config/firebaseAdmin.js';
import { sanitizeDriveFolderName, sanitizeFirebaseKey } from './validationService.js';

const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive'];

let cachedTokens = null;

function readStoredOAuthTokens() {
  if (cachedTokens?.refresh_token || cachedTokens?.access_token) {
    return cachedTokens;
  }
  if (!fs.existsSync(serverConfig.drive.tokenStorePath)) {
    return null;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(serverConfig.drive.tokenStorePath, 'utf8'));
    cachedTokens = parsed;
    return parsed;
  } catch {
    return null;
  }
}

function persistRefreshTokenToEnv(refreshToken) {
  if (!refreshToken) return;
  try {
    serverConfig.drive.refreshToken = refreshToken;
    const envPath = path.join(serverConfig.projectRoot, '.env');
    if (!fs.existsSync(envPath)) return;
    const content = fs.readFileSync(envPath, 'utf8');
    const updatedLine = `GOOGLE_DRIVE_REFRESH_TOKEN=${refreshToken}`;
    const nextContent = /^GOOGLE_DRIVE_REFRESH_TOKEN=.*$/m.test(content)
      ? content.replace(/^GOOGLE_DRIVE_REFRESH_TOKEN=.*$/m, updatedLine)
      : `${content.replace(/\s*$/, '')}\n${updatedLine}\n`;
    if (nextContent !== content) {
      fs.writeFileSync(envPath, nextContent, 'utf8');
    }
  } catch {
    // Non-fatal in read-only environments; RTDB + token file retain tokens
  }
}

function saveStoredOAuthTokens(tokens) {
  const existing = readStoredOAuthTokens() || {};
  const merged = {
    ...existing,
    ...tokens,
    refresh_token: tokens.refresh_token || existing.refresh_token || serverConfig.drive.refreshToken,
    updatedAt: new Date().toISOString(),
  };
  cachedTokens = merged;
  if (merged.refresh_token) {
    persistRefreshTokenToEnv(merged.refresh_token);
  }
  fs.mkdirSync(path.dirname(serverConfig.drive.tokenStorePath), { recursive: true });
  fs.writeFileSync(serverConfig.drive.tokenStorePath, JSON.stringify(merged, null, 2), 'utf8');

  // Persist site-wide token set in server-only RTDB node so restarts/other instances stay connected
  const { db, configured } = getFirebaseAdmin();
  if (configured && db && merged.refresh_token) {
    db.ref('systemConfig/driveOAuthTokens').set(merged).catch(() => null);
  }
  return merged;
}

export async function hydrateDriveTokensFromFirebase() {
  if (serverConfig.drive.refreshToken) return true;
  const local = readStoredOAuthTokens();
  if (local?.refresh_token) {
    persistRefreshTokenToEnv(local.refresh_token);
    return true;
  }
  try {
    const { db, configured } = getFirebaseAdmin();
    if (!configured || !db) return false;
    const snap = await db.ref('systemConfig/driveOAuthTokens').get();
    if (snap.exists()) {
      const val = snap.val();
      if (val?.refresh_token || val?.access_token) {
        cachedTokens = val;
        if (val.refresh_token) {
          persistRefreshTokenToEnv(val.refresh_token);
        }
        return true;
      }
    }
  } catch {
    // Ignore RTDB hydration errors during startup
  }
  return false;
}

function createOAuth2Client() {
  const { clientId, clientSecret, redirectUri, refreshToken } = serverConfig.drive;
  if (!clientId || !clientSecret) {
    return null;
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  const stored = readStoredOAuthTokens();
  const effectiveRefreshToken = refreshToken || stored?.refresh_token;

  if (effectiveRefreshToken || stored?.access_token) {
    oauth2Client.setCredentials({
      refresh_token: effectiveRefreshToken || undefined,
      access_token: stored?.access_token || undefined,
      expiry_date: stored?.expiry_date || undefined,
    });
  }

  oauth2Client.on('tokens', (newTokens) => {
    saveStoredOAuthTokens(newTokens);
  });

  return oauth2Client;
}

function getServiceAccountAuth() {
  const rawKey = serverConfig.drive.serviceAccountKey || serverConfig.firebase.serviceAccountPath;
  if (!rawKey) return null;

  let credentials;
  if (rawKey.trim().startsWith('{')) {
    credentials = JSON.parse(rawKey);
  } else {
    const resolved = path.isAbsolute(rawKey)
      ? rawKey
      : path.resolve(serverConfig.projectRoot, rawKey);
    if (!fs.existsSync(resolved)) {
      return null;
    }
    credentials = JSON.parse(fs.readFileSync(resolved, 'utf8'));
  }

  return new google.auth.GoogleAuth({
    credentials,
    scopes: DRIVE_SCOPES,
  });
}

function getServiceAccountDriveClient() {
  const saAuth = getServiceAccountAuth();
  if (!saAuth) return null;
  return google.drive({ version: 'v3', auth: saAuth });
}

export function getAuthorizedDriveClient() {
  const authMode = serverConfig.drive.authMode;

  if (authMode === 'service_account') {
    const saAuth = getServiceAccountAuth();
    if (!saAuth) {
      throw new Error(
        'Google Drive Service Account is not configured. Set GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY.'
      );
    }
    return google.drive({ version: 'v3', auth: saAuth });
  }

  const oauthClient = createOAuth2Client();
  if (!oauthClient) {
    throw new Error(
      'Google OAuth 2.0 is not configured on the server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.'
    );
  }

  const creds = oauthClient.credentials || {};
  if (!creds.refresh_token && !creds.access_token) {
    throw new Error(
      'Site Google Drive is awaiting one-time OAuth connection. Connect Google Drive once or set GOOGLE_DRIVE_REFRESH_TOKEN in .env so all employees stay connected.'
    );
  }

  return google.drive({ version: 'v3', auth: oauthClient });
}

export function generateGoogleOAuthConsentUrl(stateToken = '') {
  const oauthClient = createOAuth2Client();
  if (!oauthClient) {
    throw new Error(
      'Cannot start OAuth flow: GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are missing in server .env.'
    );
  }

  return oauthClient.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: [
      ...DRIVE_SCOPES,
      'https://www.googleapis.com/auth/userinfo.email',
    ],
    state: stateToken,
  });
}

export async function exchangeOAuthCodeForTokens(code) {
  const oauthClient = createOAuth2Client();
  if (!oauthClient) {
    throw new Error('OAuth client is not configured on the server.');
  }

  const { tokens } = await oauthClient.getToken(code);
  oauthClient.setCredentials(tokens);

  const drive = google.drive({ version: 'v3', auth: oauthClient });
  const about = await drive.about.get({ fields: 'user(emailAddress,displayName)' });
  const email = about?.data?.user?.emailAddress || null;
  const displayName = about?.data?.user?.displayName || null;

  saveStoredOAuthTokens({
    ...tokens,
    connectedAccountEmail: email,
    connectedAccountName: displayName,
  });
  fileMetaMemoryCache.clear();

  return {
    connected: true,
    email,
    displayName,
  };
}

export async function getDriveConnectionStatus() {
  await hydrateDriveTokensFromFirebase();
  const authMode = serverConfig.drive.authMode;
  const rootFolderId = serverConfig.drive.rootFolderId;

  const baseStatus = {
    authMode,
    oauthConfigured: Boolean(serverConfig.drive.clientId && serverConfig.drive.clientSecret),
    serviceAccountConfigured: Boolean(
      serverConfig.drive.serviceAccountKey || serverConfig.firebase.serviceAccountPath
    ),
    rootFolderIdConfigured: Boolean(rootFolderId),
    rootFolderName: serverConfig.drive.rootFolderName,
    connected: false,
    connectedAccount: null,
    rootFolder: null,
    error: null,
  };

  try {
    const drive = getAuthorizedDriveClient();
    const about = await drive.about.get({
      fields: 'user(emailAddress,displayName),storageQuota(limit,usage)',
    });

    let rootFolder = null;
    if (rootFolderId) {
      const folderResp = await drive.files.get({
        fileId: rootFolderId,
        fields: 'id, name, mimeType, trashed, capabilities(canAddChildren,canEdit)',
        supportsAllDrives: true,
      });
      rootFolder = {
        id: folderResp.data.id,
        name: folderResp.data.name,
        trashed: Boolean(folderResp.data.trashed),
        canEdit: Boolean(
          folderResp.data.capabilities?.canAddChildren || folderResp.data.capabilities?.canEdit
        ),
      };
    }

    const connectedResult = {
      ...baseStatus,
      connected: true,
      connectedAccount: {
        email: about.data?.user?.emailAddress || null,
        displayName: about.data?.user?.displayName || null,
      },
      rootFolder,
    };

    try {
      const { db, configured } = getFirebaseAdmin();
      if (configured && db) {
        db.ref('vms/driveConnectionMeta')
          .set({
            connected: true,
            authMode,
            oauthConfigured: baseStatus.oauthConfigured,
            rootFolderIdConfigured: baseStatus.rootFolderIdConfigured,
            rootFolderName: baseStatus.rootFolderName,
            connectedAccount: connectedResult.connectedAccount,
            rootFolder,
            updatedAt: new Date().toISOString(),
          })
          .catch(() => null);
      }
    } catch {
      // Ignore non-fatal metadata sync
    }

    return connectedResult;
  } catch (err) {
    return {
      ...baseStatus,
      connected: false,
      error: err.message,
    };
  }
}

function escapeDriveQueryString(str) {
  return String(str || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function normalizeFolderMatchKey(str) {
  return String(str || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, ' ');
}

export function extractDriveFolderId(urlOrId) {
  const raw = String(urlOrId || '').trim();
  if (!raw) return null;
  const match = raw.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (match) return match[1];
  if (/^[a-zA-Z0-9_-]{12,}$/.test(raw)) return raw;
  return null;
}

const folderMemoryCache = new Map();
const fileMetaMemoryCache = new Map();

/**
 * Finds or creates a subfolder inside `parentFolderId` directly via Google Drive API
 * + in-memory process cache (no `driveFolders` collection stored in Firebase RTDB).
 */
async function findOrCreateFolder({
  drive,
  parentFolderId,
  folderName,
  cacheKey,
  level,
  fullPath,
  allowCreate = true,
}) {
  const safeName = sanitizeDriveFolderName(folderName);
  const safeCacheKey = sanitizeFirebaseKey(cacheKey);
  const targetNorm = normalizeFolderMatchKey(safeName);

  // 1. Check fast in-memory folder cache
  const memCached = folderMemoryCache.get(safeCacheKey);
  if (memCached?.driveFolderId) {
    return memCached.driveFolderId;
  }

  // 2. Query ALL non-trashed subfolders in `parentFolderId` and match normalized name (prevents duplicates across casing/hyphens)
  const parentClause = parentFolderId ? `'${escapeDriveQueryString(parentFolderId)}' in parents and ` : '';
  const q = `${parentClause}mimeType = 'application/vnd.google-apps.folder' and trashed = false`;

  const listRes = await drive.files.list({
    q,
    fields: 'files(id, name)',
    pageSize: 200,
    includeItemsFromAllDrives: true,
    supportsAllDrives: true,
  });

  const children = listRes.data?.files || [];
  const exactMatch = children.find((f) => f.name === safeName);
  const normalizedMatch =
    exactMatch || children.find((f) => normalizeFolderMatchKey(f.name) === targetNorm);

  let folderId = normalizedMatch?.id || null;

  // 3. Create only if missing & allowed
  if (!folderId && allowCreate) {
    const createRes = await drive.files.create({
      requestBody: {
        name: safeName,
        mimeType: 'application/vnd.google-apps.folder',
        parents: parentFolderId ? [parentFolderId] : undefined,
      },
      fields: 'id, name',
      supportsAllDrives: true,
    });
    folderId = createRes.data.id;
  }

  if (folderId) {
    folderMemoryCache.set(safeCacheKey, {
      cacheKey: safeCacheKey,
      driveFolderId: folderId,
      parentFolderId: parentFolderId || null,
      folderName: normalizedMatch?.name || safeName,
      level,
      fullPath,
    });
  }

  return folderId;
}

async function getRootChain() {
  const drive = getAuthorizedDriveClient();
  const rootName = sanitizeDriveFolderName(serverConfig.drive.rootFolderName, 'VMS-AP');
  let rootFolderId = serverConfig.drive.rootFolderId;

  if (!rootFolderId) {
    rootFolderId = await findOrCreateFolder({
      drive,
      parentFolderId: null,
      folderName: rootName,
      cacheKey: `root__${rootName}`,
      level: 'root',
      fullPath: rootName,
    });
  } else {
    folderMemoryCache.set(`root__${sanitizeFirebaseKey(rootName)}`, {
      cacheKey: `root__${sanitizeFirebaseKey(rootName)}`,
      driveFolderId: rootFolderId,
      parentFolderId: null,
      folderName: rootName,
      level: 'root',
      fullPath: rootName,
    });
  }

  return { drive, db: null, rootName, rootFolderId };
}

/**
 * Resolves existing/normalized Google Drive base folder for any administrative level:
 * - state / higher_admin: VMS-AP / State Administration
 * - constituency: VMS-AP / Constituencies / {ConstituencyName}
 * - district: VMS-AP / {District}
 * - mandal: VMS-AP / {District} / {Mandal}
 * - village / panchayat: VMS-AP / {District} / {Mandal} / {Village}
 */
async function ensureAdminLevelBaseChain(locationInfo) {
  const { drive, db, rootName, rootFolderId } = await getRootChain();
  const scopeLevel = String(locationInfo.scopeLevel || 'village').toLowerCase();

  if (scopeLevel === 'state' || scopeLevel === 'higher_admin') {
    const stateFolderPath = `${rootName}/State Administration`;
    const baseFolderId = await findOrCreateFolder({
      drive,
      db,
      parentFolderId: rootFolderId,
      folderName: 'State Administration',
      cacheKey: 'state__andhra_pradesh',
      level: 'state',
      fullPath: stateFolderPath,
    });
    return { drive, db, rootFolderId, baseFolderId, basePath: stateFolderPath };
  }

  if (scopeLevel === 'constituency') {
    const cRootPath = `${rootName}/Constituencies`;
    const cRootId = await findOrCreateFolder({
      drive,
      db,
      parentFolderId: rootFolderId,
      folderName: 'Constituencies',
      cacheKey: 'const_root__ap',
      level: 'constituency_root',
      fullPath: cRootPath,
    });
    const cName = sanitizeDriveFolderName(
      locationInfo.constituencyName || locationInfo.constituencyId,
      'Constituency'
    );
    const cPath = `${cRootPath}/${cName}`;
    const baseFolderId = await findOrCreateFolder({
      drive,
      db,
      parentFolderId: cRootId,
      folderName: cName,
      cacheKey: `const__${locationInfo.constituencyId}`,
      level: 'constituency',
      fullPath: cPath,
    });
    return { drive, db, rootFolderId, baseFolderId, basePath: cPath };
  }

  const dName = sanitizeDriveFolderName(locationInfo.districtName, locationInfo.districtId);
  const dPath = `${rootName}/${dName}`;
  const districtFolderId = await findOrCreateFolder({
    drive,
    db,
    parentFolderId: rootFolderId,
    folderName: dName,
    cacheKey: `dist__${locationInfo.districtId}`,
    level: 'district',
    fullPath: dPath,
  });

  if (scopeLevel === 'district') {
    return { drive, db, rootFolderId, baseFolderId: districtFolderId, basePath: dPath };
  }

  const mName = sanitizeDriveFolderName(locationInfo.mandalName, locationInfo.mandalId);
  const mPath = `${dPath}/${mName}`;
  const mandalFolderId = await findOrCreateFolder({
    drive,
    db,
    parentFolderId: districtFolderId,
    folderName: mName,
    cacheKey: `mnd__${locationInfo.districtId}__${locationInfo.mandalId}`,
    level: 'mandal',
    fullPath: mPath,
  });

  if (scopeLevel === 'mandal') {
    return { drive, db, rootFolderId, baseFolderId: mandalFolderId, basePath: mPath };
  }

  const vName = sanitizeDriveFolderName(locationInfo.villageName, locationInfo.villageId);
  const vPath = `${mPath}/${vName}`;
  const villageFolderId = await findOrCreateFolder({
    drive,
    db,
    parentFolderId: mandalFolderId,
    folderName: vName,
    cacheKey: `vil__${locationInfo.districtId}__${locationInfo.mandalId}__${locationInfo.villageId}`,
    level: 'village',
    fullPath: vPath,
  });

  return { drive, db, rootFolderId, baseFolderId: villageFolderId, basePath: vPath };
}

/**
 * Resolves an already-created Drive folder directly by its ID (so ZERO duplicate folders are created).
 */
export async function resolveExistingDriveFolder(folderIdOrUrl) {
  const drive = getAuthorizedDriveClient();
  const { db } = getFirebaseAdmin();
  const targetId = extractDriveFolderId(folderIdOrUrl);
  if (!targetId) {
    const err = new Error('Invalid Google Drive folder ID.');
    err.statusCode = 400;
    throw err;
  }

  const resp = await drive.files
    .get({
      fileId: targetId,
      fields: 'id, name, mimeType, trashed',
      supportsAllDrives: true,
    })
    .catch(() => null);

  if (!resp?.data?.id || resp.data.trashed || resp.data.mimeType !== 'application/vnd.google-apps.folder') {
    const err = new Error(`Target Google Drive folder (${targetId}) was not found or is trashed.`);
    err.statusCode = 404;
    throw err;
  }

  let knownPath = resp.data.name;
  for (const cached of folderMemoryCache.values()) {
    if (cached?.driveFolderId === targetId && cached?.fullPath) {
      knownPath = cached.fullPath;
      break;
    }
  }

  return {
    drive,
    categoryFolderId: targetId,
    targetFolderId: targetId,
    folderPath: knownPath,
  };
}

/**
 * Lists live folders inside the connected VMS-AP root folder + in-memory cache.
 */
export async function listKnownDriveFolders() {
  const folders = [];
  const seenIds = new Set();

  for (const item of folderMemoryCache.values()) {
    if (item?.driveFolderId && !seenIds.has(item.driveFolderId)) {
      seenIds.add(item.driveFolderId);
      folders.push({
        driveFolderId: item.driveFolderId,
        folderName: item.folderName,
        fullPath: item.fullPath || item.folderName,
        level: item.level || 'folder',
      });
    }
  }

  // Also include live top-level existing folders inside VMS-AP root
  try {
    const drive = getAuthorizedDriveClient();
    const rootId = serverConfig.drive.rootFolderId;
    if (rootId) {
      const q = `'${escapeDriveQueryString(
        rootId
      )}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
      const res = await drive.files.list({
        q,
        fields: 'files(id, name)',
        pageSize: 100,
        includeItemsFromAllDrives: true,
        supportsAllDrives: true,
      });
      (res.data?.files || []).forEach((f) => {
        if (f.id && !seenIds.has(f.id)) {
          seenIds.add(f.id);
          folders.push({
            driveFolderId: f.id,
            folderName: f.name,
            fullPath: `${serverConfig.drive.rootFolderName || 'VMS-AP'}/${f.name}`,
            level: 'existing_root_child',
          });
        }
      });
    }
  } catch {
    // Return cached RTDB folder paths if Drive API isn't authorized yet
  }

  return folders.sort((a, b) => String(a.fullPath).localeCompare(String(b.fullPath)));
}

/**
 * Ensures/reuses the existing Google Drive path without creating duplicates.
 * Checks if an existing `existingFolderId` was provided OR reuses already-created paths first.
 */
export async function ensureHierarchyFolders(locationInfo, category) {
  if (locationInfo.existingFolderId) {
    const existing = await resolveExistingDriveFolder(locationInfo.existingFolderId);
    return {
      drive: existing.drive,
      rootFolderId: serverConfig.drive.rootFolderId,
      categoryFolderId: existing.categoryFolderId,
      folderPath: existing.folderPath,
    };
  }

  const { drive, db, rootFolderId, baseFolderId, basePath } =
    await ensureAdminLevelBaseChain(locationInfo);

  const scopeLevel = String(locationInfo.scopeLevel || 'village').toLowerCase();
  const cName = sanitizeDriveFolderName(category, 'Other');
  const pName = sanitizeDriveFolderName(locationInfo.partName, 'General');

  // For State, District, Constituency, or Mandal level uploads, put directly inside {basePath}/{Category}
  // (or reuse Administration/Category if already present) without creating duplicate village/part wrappers
  if (scopeLevel !== 'village' && scopeLevel !== 'panchayat') {
    const targetPath = `${basePath}/${cName}`;
    const targetId = await findOrCreateFolder({
      drive,
      db,
      parentFolderId: baseFolderId,
      folderName: cName,
      cacheKey: `cat__${scopeLevel}__${locationInfo.scopeKey || locationInfo.districtId || 'ap'}__${cName}`,
      level: 'category',
      fullPath: targetPath,
    });
    return { drive, rootFolderId, categoryFolderId: targetId, folderPath: targetPath };
  }

  // Village level: check if an existing `{basePath}/{Category}` OR `{basePath}/General/{Category}` folder already exists!
  if (normalizeFolderMatchKey(pName) === 'general') {
    const directExisting = await findOrCreateFolder({
      drive,
      db,
      parentFolderId: baseFolderId,
      folderName: cName,
      cacheKey: `cat__${locationInfo.villageId}__direct__${cName}`,
      level: 'category',
      fullPath: `${basePath}/${cName}`,
      allowCreate: false,
    });
    if (directExisting) {
      return {
        drive,
        rootFolderId,
        categoryFolderId: directExisting,
        folderPath: `${basePath}/${cName}`,
      };
    }

    const legacyGenId = await findOrCreateFolder({
      drive,
      db,
      parentFolderId: baseFolderId,
      folderName: 'General',
      cacheKey: `part__${locationInfo.villageId}__general`,
      level: 'part',
      fullPath: `${basePath}/General`,
      allowCreate: false,
    });
    if (legacyGenId) {
      const catId = await findOrCreateFolder({
        drive,
        db,
        parentFolderId: legacyGenId,
        folderName: cName,
        cacheKey: `cat__${locationInfo.villageId}__general__${cName}`,
        level: 'category',
        fullPath: `${basePath}/General/${cName}`,
      });
      return {
        drive,
        rootFolderId,
        categoryFolderId: catId,
        folderPath: `${basePath}/General/${cName}`,
      };
    }

    // If neither exists yet, create clean `{basePath}/{Category}` (no redundant General/ wrapper)
    const cleanId = await findOrCreateFolder({
      drive,
      db,
      parentFolderId: baseFolderId,
      folderName: cName,
      cacheKey: `cat__${locationInfo.villageId}__${cName}`,
      level: 'category',
      fullPath: `${basePath}/${cName}`,
    });
    return { drive, rootFolderId, categoryFolderId: cleanId, folderPath: `${basePath}/${cName}` };
  }

  // Named Ward / Habitation / Part
  const pPath = `${basePath}/${pName}`;
  const partFolderId = await findOrCreateFolder({
    drive,
    db,
    parentFolderId: baseFolderId,
    folderName: pName,
    cacheKey: `part__${locationInfo.villageId}__${locationInfo.partId}`,
    level: 'part',
    fullPath: pPath,
  });

  const cPath = `${pPath}/${cName}`;
  const categoryFolderId = await findOrCreateFolder({
    drive,
    db,
    parentFolderId: partFolderId,
    folderName: cName,
    cacheKey: `cat__${locationInfo.villageId}__${locationInfo.partId}__${cName}`,
    level: 'category',
    fullPath: cPath,
  });

  return {
    drive,
    rootFolderId,
    categoryFolderId,
    folderPath: cPath,
  };
}

/**
 * Resolves module media folder cleanly across State, District, Constituency, Mandal, or Village levels,
 * OR directly into a provided `existingFolderId`.
 */
export async function ensureModuleMediaFolder(locationInfo, moduleFolder, mediaSubfolder) {
  if (locationInfo.existingFolderId) {
    return resolveExistingDriveFolder(locationInfo.existingFolderId);
  }

  const { drive, db, rootFolderId, baseFolderId, basePath } =
    await ensureAdminLevelBaseChain(locationInfo);

  const modName = sanitizeDriveFolderName(moduleFolder, 'Announcements');
  const subName = sanitizeDriveFolderName(mediaSubfolder, 'Documents');
  const scopeKey =
    locationInfo.scopeKey ||
    locationInfo.villageId ||
    locationInfo.mandalId ||
    locationInfo.constituencyId ||
    locationInfo.districtId ||
    'ap';

  const modPath = `${basePath}/${modName}`;
  const modFolderId = await findOrCreateFolder({
    drive,
    db,
    parentFolderId: baseFolderId,
    folderName: modName,
    cacheKey: `mod__${scopeKey}__${modName}`,
    level: 'module',
    fullPath: modPath,
  });

  const subPath = `${modPath}/${subName}`;
  const targetFolderId = await findOrCreateFolder({
    drive,
    db,
    parentFolderId: modFolderId,
    folderName: subName,
    cacheKey: `modsub__${scopeKey}__${modName}__${subName}`,
    level: 'moduleMedia',
    fullPath: subPath,
  });

  return {
    drive,
    rootFolderId,
    targetFolderId,
    folderPath: subPath,
  };
}

/**
 * Ensures/reuses the Google Drive folder hierarchy for Citizen Certificate Applications:
 * VMS-AP / District / Mandal / Gram Panchayat / Application ID
 */
export async function ensureCertificateApplicationFolder({
  districtId,
  districtName,
  mandalId,
  mandalName,
  panchayatId,
  panchayatName,
  applicationId,
}) {
  const { drive, db, rootFolderId, baseFolderId, basePath } = await ensureAdminLevelBaseChain({
    scopeLevel: 'village',
    districtId,
    districtName: districtName || districtId,
    mandalId,
    mandalName: mandalName || mandalId,
    villageId: panchayatId,
    villageName: panchayatName || panchayatId,
  });

  const appFolderName = sanitizeDriveFolderName(applicationId, 'Application');
  const appFolderPath = `${basePath}/${appFolderName}`;
  const targetFolderId = await findOrCreateFolder({
    drive,
    db,
    parentFolderId: baseFolderId,
    folderName: appFolderName,
    cacheKey: `certapp__${panchayatId}__${appFolderName}`,
    level: 'certificate_application',
    fullPath: appFolderPath,
  });

  return {
    drive,
    rootFolderId,
    targetFolderId,
    folderPath: appFolderPath,
  };
}

/**
 * Checks if a file with the same name already exists in the destination folder.
 */
export async function findDuplicateInDriveFolder(drive, folderId, fileName) {
  const q = `'${escapeDriveQueryString(folderId)}' in parents and name = '${escapeDriveQueryString(
    fileName
  )}' and trashed = false`;
  const res = await drive.files.list({
    q,
    fields: 'files(id, name, md5Checksum)',
    pageSize: 1,
    includeItemsFromAllDrives: true,
    supportsAllDrives: true,
  });
  return res.data?.files?.[0] || null;
}

export async function uploadFileToDrive({
  drive,
  folderId,
  fileName,
  mimeType,
  buffer,
  description = '',
  appProperties = null,
}) {
  const mediaStream = Readable.from(buffer);
  const requestBody = {
    name: fileName,
    parents: [folderId],
    description,
  };
  if (appProperties && typeof appProperties === 'object') {
    requestBody.appProperties = appProperties;
  }
  const res = await drive.files.create({
    requestBody,
    media: {
      mimeType,
      body: mediaStream,
    },
    fields: 'id, name, mimeType, size, md5Checksum, parents, webViewLink, appProperties',
    supportsAllDrives: true,
  });

  if (res.data?.id) {
    fileMetaMemoryCache.set(res.data.id, { data: res.data, ts: Date.now() });
    if (
      appProperties?.visibility === 'public' ||
      appProperties?.module === 'employee_profile'
    ) {
      await drive.permissions
        .create({
          fileId: res.data.id,
          requestBody: { role: 'reader', type: 'anyone' },
          supportsAllDrives: true,
        })
        .catch(() => null);
    }
  }

  return res.data;
}

export function isInvalidGrantError(err) {
  const msg = String(err?.message || err?.response?.data?.error || '').toLowerCase();
  return msg.includes('invalid_grant') || msg.includes('token has been expired or revoked');
}

export async function getDriveFileMetadata(driveFileId) {
  const cleanId = String(driveFileId || '').trim();
  if (!cleanId) return null;
  const cached = fileMetaMemoryCache.get(cleanId);
  if (cached && Date.now() - cached.ts < 5 * 60 * 1000) {
    return cached.data;
  }

  const fetchMeta = async (driveClient) =>
    driveClient.files.get({
      fileId: cleanId,
      fields: 'id, name, mimeType, size, trashed, appProperties',
      supportsAllDrives: true,
    });

  let res = null;
  try {
    res = await fetchMeta(getAuthorizedDriveClient());
  } catch (err) {
    if (isInvalidGrantError(err)) {
      const saDrive = serverConfig.drive.authMode !== 'service_account' ? getServiceAccountDriveClient() : null;
      if (saDrive) {
        try {
          res = await fetchMeta(saDrive);
        } catch {
          res = null;
        }
      }
      if (!res) {
        const authErr = new Error(
          'Google Drive OAuth token expired or revoked (invalid_grant). Reconnect Google Drive in Employee Portal -> Google Drive Storage.'
        );
        authErr.statusCode = 503;
        throw authErr;
      }
    } else {
      res = null;
    }
  }

  if (res?.data?.id) {
    fileMetaMemoryCache.set(cleanId, { data: res.data, ts: Date.now() });
    return res.data;
  }
  return null;
}

export async function setDriveFileAppProperties(driveFileId, appProperties = {}) {
  const drive = getAuthorizedDriveClient();
  const res = await drive.files.update({
    fileId: driveFileId,
    requestBody: { appProperties },
    fields: 'id, name, mimeType, appProperties',
    supportsAllDrives: true,
  });
  if (res?.data?.id) {
    fileMetaMemoryCache.set(res.data.id, { data: res.data, ts: Date.now() });
  }
  return res.data;
}

export async function replaceFileInDrive({
  driveFileId,
  fileName,
  mimeType,
  buffer,
  description,
}) {
  const drive = getAuthorizedDriveClient();
  const mediaStream = Readable.from(buffer);
  const res = await drive.files.update({
    fileId: driveFileId,
    requestBody: {
      name: fileName,
      description,
    },
    media: {
      mimeType,
      body: mediaStream,
    },
    fields: 'id, name, mimeType, size, md5Checksum, parents, webViewLink',
    supportsAllDrives: true,
  });

  return res.data;
}

export async function deleteFileFromDrive(driveFileId) {
  const drive = getAuthorizedDriveClient();
  try {
    await drive.files.delete({
      fileId: driveFileId,
      supportsAllDrives: true,
    });
    return { deleted: true };
  } catch (err) {
    if (Number(err?.code) === 404 || Number(err?.status) === 404) {
      return { deleted: true, alreadyMissing: true };
    }
    throw err;
  }
}

export async function streamFileFromDrive(driveFileId, res, { fileName, mimeType, inline = true }) {
  const fetchStream = async (driveClient) =>
    driveClient.files.get(
      {
        fileId: driveFileId,
        alt: 'media',
        supportsAllDrives: true,
      },
      { responseType: 'stream' }
    );

  let driveResponse;
  try {
    driveResponse = await fetchStream(getAuthorizedDriveClient());
  } catch (err) {
    if (isInvalidGrantError(err)) {
      const saDrive = serverConfig.drive.authMode !== 'service_account' ? getServiceAccountDriveClient() : null;
      if (saDrive) {
        try {
          driveResponse = await fetchStream(saDrive);
        } catch {
          driveResponse = null;
        }
      }
      if (!driveResponse) {
        const authErr = new Error(
          'Google Drive OAuth token expired or revoked (invalid_grant). Reconnect Google Drive in Employee Portal -> Google Drive Storage.'
        );
        authErr.statusCode = 503;
        throw authErr;
      }
    } else {
      throw err;
    }
  }

  res.setHeader('Content-Type', mimeType || 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Content-Disposition',
    `${inline ? 'inline' : 'attachment'}; filename="${sanitizeDriveFolderName(fileName, 'file')}"`
  );
  res.setHeader('Cache-Control', inline ? 'public, max-age=300' : 'private, no-store');

  driveResponse.data.on('error', (streamErr) => {
    if (!res.headersSent) {
      res.status(502).json({ error: `Failed to stream file from Google Drive: ${streamErr.message}` });
    }
  });

  driveResponse.data.pipe(res);
}
