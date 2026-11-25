import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULTS } from './lib/policyDefaults';
import { ENTITY_TYPES, type DeviceStatus, type Policy } from './core/types';
import { log } from './lib/log';

/**
 * Firebase modules are imported lazily so the shell paints before the SDK
 * initialises; App Check is initialised by ai.ts/db.ts before any call.
 */
const fb = () => Promise.all([import('./firebase/ai'), import('./firebase/appCheck'), import('./firebase/auth'), import('./firebase/remoteConfig')]);

export type Check = 'pending' | 'ok' | 'error';

interface AppState {
  device: DeviceStatus | 'checking';
  downloadProgress: number | null;
  enableShield: () => Promise<void>;
  shieldError: string | null;
  online: boolean;
  policy: Policy;
  appCheck: Check;
  appCheckError?: string;
  uid: string | null;
  toast: (msg: string, tone?: Tone) => void;
  toasts: ToastItem[];
  dismissToast: (id: number) => void;
}

export type Tone = 'info' | 'device' | 'cloud' | 'review' | 'blocked';
interface ToastItem {
  id: number;
  msg: string;
  tone: Tone;
}

const defaultPolicy: Policy = {
  cloudModelName: DEFAULTS.cloud_model_name,
  onDeviceMaxInputTokens: DEFAULTS.ondevice_max_input_tokens,
  requireReviewWithoutDevice: DEFAULTS.require_review_without_device,
  detectorChunkChars: DEFAULTS.detector_chunk_chars,
  enabledEntityTypes: ENTITY_TYPES,
  version: 'default',
};

const Ctx = createContext<AppState | null>(null);
export const useApp = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('AppProvider missing');
  return c;
};

export function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    addEventListener('online', on);
    addEventListener('offline', off);
    return () => {
      removeEventListener('online', on);
      removeEventListener('offline', off);
    };
  }, []);
  return online;
}

let toastSeq = 0;

export function AppProvider({ children }: { children: ReactNode }) {
  const online = useOnline();
  const [device, setDevice] = useState<DeviceStatus | 'checking'>('checking');
  const [downloadProgress, setProgress] = useState<number | null>(null);
  const [shieldError, setShieldError] = useState<string | null>(null);
  const [policy, setPolicy] = useState<Policy>(defaultPolicy);
  const [appCheck, setAppCheck] = useState<Check>('pending');
  const [appCheckError, setAppCheckError] = useState<string>();
  const [uid, setUid] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback(
    (msg: string, tone: Tone = 'info') => {
      const id = ++toastSeq;
      setToasts((t) => [...t.slice(-2), { id, msg, tone }]);
      setTimeout(() => dismissToast(id), 5000);
    },
    [dismissToast],
  );

  const refreshDevice = useCallback(async () => {
    const [{ getDeviceStatus }] = await fb();
    const s = await getDeviceStatus();
    setDevice((prev) => {
      if (prev !== s) log('device.status', s);
      return s;
    });
    return s;
  }, []);

  // Boot: device status, App Check, anonymous auth, Remote Config policy.
  useEffect(() => {
    let alive = true;
    fb().then(async ([, appCheckMod, authMod, rcMod]) => {
      refreshDevice();
      appCheckMod.checkAppCheck().then((r) => {
        if (!alive) return;
        setAppCheck(r.ok ? 'ok' : 'error');
        setAppCheckError(r.error);
        log('appcheck', r.ok ? 'ok' : r.error);
      });
      authMod.userReady.then((u) => alive && setUid(u.uid)).catch(() => {});
      const p = await rcMod.loadPolicy((next) => {
        setPolicy(next);
        log('policy.update', next.version);
        toast(`Policy updated from Remote Config (model: ${next.cloudModelName})`, 'info');
      });
      if (alive) setPolicy(p);
      log('policy', p.version);
    });
    return () => {
      alive = false;
    };
  }, [refreshDevice, toast]);

  // Poll while a download is in flight; re-check when the tab regains focus.
  useEffect(() => {
    if (device !== 'downloading') return;
    const t = setInterval(refreshDevice, 2000);
    return () => clearInterval(t);
  }, [device, refreshDevice]);
  useEffect(() => {
    const f = () => refreshDevice();
    addEventListener('focus', f);
    return () => removeEventListener('focus', f);
  }, [refreshDevice]);

  // Back online (or on boot): run any heavy tasks that were queued while offline.
  useEffect(() => {
    if (!online || policy.version === 'default') return;
    import('./queue').then(({ processQueue }) =>
      processQueue(policy.cloudModelName, policy.version).then((done) => done.forEach((label) => toast(`Queued ${label} completed. Open History to view it.`, 'cloud'))),
    );
  }, [online, policy.cloudModelName, policy.version, toast]);

  const enableShield = useCallback(async () => {
    setShieldError(null);
    setProgress(0);
    try {
      const [{ enableShield: enable, describeAIError }] = await fb();
      setDevice('downloading');
      try {
        await enable((p) => setProgress(p));
      } catch (e) {
        throw new Error(describeAIError(e));
      }
      await refreshDevice();
      toast('On-device shield ready. Gemini Nano now runs on this machine.', 'device');
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setShieldError(msg);
      log('shield.error', msg);
      await refreshDevice();
    } finally {
      setProgress(null);
    }
  }, [refreshDevice, toast]);

  const value = useMemo<AppState>(
    () => ({ device, downloadProgress, enableShield, shieldError, online, policy, appCheck, appCheckError, uid, toast, toasts, dismissToast }),
    [device, downloadProgress, enableShield, shieldError, online, policy, appCheck, appCheckError, uid, toast, toasts, dismissToast],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
