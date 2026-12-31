import express from 'express';
import cors from 'cors';
import { serverConfig } from './config/env.js';
import { getFirebaseAdmin } from './config/firebaseAdmin.js';
import driveRoutes from './routes/driveRoutes.js';
import contentRoutes from './routes/contentRoutes.js';
import employeeRoutes from './routes/employeeRoutes.js';
import administrationRoutes from './routes/administrationRoutes.js';
import portalRoutes from './routes/portalRoutes.js';
import certificateRoutes from './routes/certificateRoutes.js';
import advertisementRoutes from './routes/advertisementRoutes.js';
import {
  getDriveConnectionStatus,
  hydrateDriveTokensFromFirebase,
} from './services/googleDriveService.js';
import { hydrateMailConfigFromFirebase } from './services/mailService.js';

export function createApp() {
  const app = express();
  const extraOrigins = String(process.env.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const allowedOrigins = Array.from(
    new Set([
      serverConfig.frontendOrigin,
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      `https://${serverConfig.firebase.projectId}.web.app`,
      `https://${serverConfig.firebase.projectId}.firebaseapp.com`,
      ...extraOrigins,
    ])
  );

  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', (_req, res) => {
    const { configured, error } = getFirebaseAdmin();
    res.json({
      service: 'vms-ap-drive-server',
      status: 'ok',
      firebaseProjectId: serverConfig.firebase.projectId,
      firebaseAdminConfigured: configured,
      firebaseAdminError: configured ? null : error,
      driveAuthMode: serverConfig.drive.authMode,
      rootFolderConfigured: Boolean(serverConfig.drive.rootFolderId),
    });
  });

  app.use('/api', driveRoutes);
  app.use('/api', contentRoutes);
  app.use('/api', employeeRoutes);
  app.use('/api', administrationRoutes);
  app.use('/api', portalRoutes);
  app.use('/api', certificateRoutes);
  app.use('/api', advertisementRoutes);

  return app;
}

const isMainModule =
  process.argv[1] && process.argv[1].toLowerCase().endsWith('server\\index.js') ||
  (process.argv[1] && process.argv[1].toLowerCase().endsWith('server/index.js'));

if (isMainModule) {
  Promise.allSettled([
    hydrateDriveTokensFromFirebase().then(() => getDriveConnectionStatus().catch(() => null)),
    hydrateMailConfigFromFirebase(),
  ]).finally(() => {
    const app = createApp();
    app.listen(serverConfig.port, () => {
      console.log(
        `[VMS-AP Drive API] Listening on http://localhost:${serverConfig.port} (Firebase: ${serverConfig.firebase.projectId})`
      );
    });
  });
}

export default createApp;
