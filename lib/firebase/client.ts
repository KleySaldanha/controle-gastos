import { getApp, getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  // Estes valores são identificadores públicos do app Web. Em produção,
  // mantenha-os em variáveis de ambiente no Firebase App Hosting.
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? 'AIzaSyBBsyDDdtTMqnGauVStygImTAre7UkrZ0g',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? 'controle-gastos-48fba.firebaseapp.com',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? 'controle-gastos-48fba',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? 'controle-gastos-48fba.firebasestorage.app',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '252971513565',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? '1:252971513565:web:28ca390461feae8d958d34',
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

if (typeof window !== 'undefined' && firebaseConfig.projectId === 'demo-controle-gastos'
    && window.location.hostname === '127.0.0.1') {
  connectAuthEmulator(auth, 'http://127.0.0.1:19099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 18080);
}
