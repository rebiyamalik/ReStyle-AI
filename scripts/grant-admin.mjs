import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const [projectId, email] = process.argv.slice(2);
if (!projectId || !email?.includes('@')) {
  console.error('Usage: node scripts/grant-admin.mjs <project-id> <existing-firebase-user-email>');
  process.exitCode = 1;
} else {
  try {
    const app = initializeApp({ credential: applicationDefault(), projectId });
    const auth = getAuth(app);
    const user = await auth.getUserByEmail(email);
    await auth.setCustomUserClaims(user.uid, { ...user.customClaims, admin: true });
    console.log('Administrator claim updated. Sign out and sign in to refresh the account token.');
  } catch (error) {
    console.error('Could not update the admin claim:', error.code || error.message);
    process.exitCode = 1;
  }
}
