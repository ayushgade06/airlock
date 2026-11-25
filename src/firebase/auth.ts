import { getAuth, onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth';
import { app } from './app';

export const auth = getAuth(app);

/** Anonymous identity: scopes Firestore data to this browser without collecting anything personal. */
export const userReady: Promise<User> = new Promise((resolve, reject) => {
  const stop = onAuthStateChanged(auth, (user) => {
    if (user) {
      stop();
      resolve(user);
    }
  });
  signInAnonymously(auth).catch((e) => {
    console.warn('[airlock] anonymous sign-in failed', e);
    reject(e);
  });
});
userReady.catch(() => {}); // surfaced by callers
