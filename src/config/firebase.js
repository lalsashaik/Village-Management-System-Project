import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase } from 'firebase/database';

/**
 * Firebase Web Client Configuration for the existing `vms-ap` project.
 * Reads from VITE_FIREBASE_* environment variables when configured,
 * falling back to the public client settings of the existing `vms-ap`
 * Realtime Database project.
 *
 * SECURITY: Only public Firebase Web SDK configuration belongs here.
 * Never place Firebase Admin SDK credentials or private keys in frontend code.
 */
const firebaseConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY ||
    'AIzaSyCHHpoTIAWkS5DY8WN_gvpCdLo5FMoG55k',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'vms-ap.firebaseapp.com',
  databaseURL:
    import.meta.env.VITE_FIREBASE_DATABASE_URL ||
    'https://vms-ap-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'vms-ap',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'vms-ap.firebasestorage.app',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '1060298357666',
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    '1:1060298357666:web:983a68d6b35499439890fb',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-HQWNWN32RW',
};

const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const database = getDatabase(firebaseApp);

export const firebaseProjectInfo = {
  projectId: firebaseConfig.projectId,
  databaseURL: firebaseConfig.databaseURL,
  databaseType: 'Firebase Realtime Database',
};

export { firebaseApp, auth, database };
export default database;
