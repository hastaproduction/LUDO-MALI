import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  getAuth,
  getReactNativePersistence,
  initializeAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from 'firebase/auth';

// Configuration Web du projet Firebase LUDO MALI.
// Ces identifiants sont destinés à l'application cliente.
// Ne place jamais ici une clé privée ou un fichier de compte de service.
const firebaseConfig = {
  apiKey: 'AIzaSyCJm14Ar700Sg4BgPho_F7bBs_cYQe_pgg',
  authDomain: 'ludo-mali.firebaseapp.com',
  projectId: 'ludo-mali',
  storageBucket: 'ludo-mali.firebasestorage.app',
  messagingSenderId: '353263540026',
  appId: '1:353263540026:web:847d2366cac18a8adfe203'
};

export const firebaseConfigured = Object.values(firebaseConfig).every(
  value => typeof value === 'string' && value.length > 0 && !value.startsWith('YOUR_')
);

let auth = null;
let db = null;
if (firebaseConfigured) {
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  db = getFirestore(app);
  try {
    auth = initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage)
    });
  } catch (error) {
    // En développement, l'instance peut déjà exister après un rechargement.
    auth = getAuth(app);
  }
}

export { auth, db, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut };
