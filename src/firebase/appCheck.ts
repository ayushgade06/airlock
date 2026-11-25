import { getToken, initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { app } from './app';

declare global {
  // eslint-disable-next-line no-var
  var FIREBASE_APPCHECK_DEBUG_TOKEN: string | boolean | undefined;
}

// Dev only: localhost is deliberately NOT an allowed reCAPTCHA domain, so local
// builds attest with a registered debug token. Stripped from production builds.
if (import.meta.env.DEV) {
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN || true;
}

/** Must run before any AI Logic / Firestore call: both are App Check-enforced. */
export const appCheck = initializeAppCheck(app, {
  provider: new ReCaptchaEnterpriseProvider(import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY ?? ''),
  isTokenAutoRefreshEnabled: true,
});

export async function checkAppCheck(): Promise<{ ok: boolean; error?: string }> {
  try {
    const { token } = await getToken(appCheck);
    return { ok: Boolean(token) };
  } catch (e) {
    console.warn('[airlock] App Check failed', e);
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
