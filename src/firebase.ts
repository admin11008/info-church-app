import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export const ADMIN_EMAIL = 'admin11008@gmail.com';
export const SITE_NAME = 'Info';
export const CUSTOM_DOMAIN = 'https://info.sni.org.in';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyAEmQ03h4RLWJzp1lDq_VofJbZBIb3PfTA',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'info-sni-church.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'info-sni-church',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'info-sni-church.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '505191380433',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:505191380433:web:dcd85255696df3422ddcf0',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function isAdminEmail(email: string | null | undefined): boolean {
  return !!email && email.trim().toLowerCase() === ADMIN_EMAIL;
}
