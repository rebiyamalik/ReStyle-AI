import admin from 'firebase-admin';

function publicError(message, status) {
  return Object.assign(new Error(message), { status });
}

function serviceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (!raw && (!projectId || !clientEmail || !privateKey)) {
    throw publicError('Store backend is not configured', 503);
  }
  try {
    return admin.credential.cert(raw ? JSON.parse(raw) : { projectId, clientEmail, privateKey });
  } catch {
    throw publicError('Store backend credentials are invalid', 503);
  }
}

export function app() {
  if (!admin.apps.length) {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    const local = process.env.NODE_ENV !== 'production' && projectId?.startsWith('demo-') &&
      process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST;
    if (local) admin.initializeApp({ projectId });
    else admin.initializeApp({ credential: serviceAccount() });
  }
  return admin;
}

export async function verify(req, requireAdmin = false) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ') || !header.slice(7).trim()) {
    throw publicError('Sign in required', 401);
  }
  const auth = app().auth();
  let token;
  try {
    token = await auth.verifyIdToken(header.slice(7), true);
  } catch (error) {
    if (['auth/argument-error', 'auth/invalid-argument', 'auth/id-token-expired', 'auth/id-token-revoked', 'auth/user-disabled', 'auth/user-not-found'].includes(error.code)) {
      throw publicError('Sign in again to continue', 401);
    }
    throw error;
  }
  if (requireAdmin && token.admin !== true) throw publicError('Admin permission required', 403);
  return token;
}

export function fail(res, error) {
  res.setHeader('Cache-Control', 'no-store');
  if (error.status) return res.status(error.status).json({ error: error.message });
  if (!error.code) return res.status(400).json({ error: error.message || 'Invalid request' });
  return res.status(503).json({ error: 'The store backend is temporarily unavailable' });
}
