/**
 * Configuración pública de Firebase para el cliente.
 *
 * Antes ambos servicios importaban `../../firebase-applet-config.json`, una ruta
 * que se sale del root de Vercel cuando el Root Directory es `src`. La config
 * web de Firebase no es secreta: vive aquí dentro del repositorio y además
 * puede sobrescribirse con variables `VITE_FIREBASE_*` en Vercel.
 */
export interface FirebaseAppletConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
  storageBucket: string;
  messagingSenderId: string;
  measurementId?: string;
  oAuthClientId?: string;
  recaptchaSiteKey?: string;
}

const env = import.meta.env as Record<string, string | undefined>;

const fromEnv = (key: string, fallback: string): string => {
  const value = env[key];
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
};

export const firebaseConfig: FirebaseAppletConfig = {
  projectId: fromEnv('VITE_FIREBASE_PROJECT_ID', 'gen-lang-client-0881513154'),
  appId: fromEnv(
    'VITE_FIREBASE_APP_ID',
    '1:14181697880:web:5a12156f318b75a2d33d2d'
  ),
  apiKey: fromEnv('VITE_FIREBASE_API_KEY', 'AIzaSyBjop0TP5s9RQSZlTo4JrF_cWJQOLnALV8'),
  authDomain: fromEnv(
    'VITE_FIREBASE_AUTH_DOMAIN',
    'gen-lang-client-0881513154.firebaseapp.com'
  ),
  firestoreDatabaseId: fromEnv(
    'VITE_FIREBASE_FIRESTORE_DATABASE_ID',
    'ai-studio-gabeenailarttend-747e3ac0-553e-4e6d-9038-d25d60224553'
  ),
  storageBucket: fromEnv(
    'VITE_FIREBASE_STORAGE_BUCKET',
    'gen-lang-client-0881513154.firebasestorage.app'
  ),
  messagingSenderId: fromEnv('VITE_FIREBASE_MESSAGING_SENDER_ID', '14181697880'),
  measurementId: fromEnv('VITE_FIREBASE_MEASUREMENT_ID', ''),
  oAuthClientId: fromEnv(
    'VITE_FIREBASE_OAUTH_CLIENT_ID',
    '14181697880-oktdghopgad9upkt3tn1mbbg11bgf9ji.apps.googleusercontent.com'
  ),
  recaptchaSiteKey: fromEnv('VITE_FIREBASE_RECAPTCHA_SITE_KEY', ''),
};

export default firebaseConfig;
