export interface LogEvent {
  t: number;
  event: string;
  data?: unknown;
}

const events: LogEvent[] = [];
const listeners = new Set<() => void>();

/** Local diagnostics only: never sent anywhere. Never log raw note text here. */
export function log(event: string, data?: unknown) {
  events.push({ t: Date.now(), event, data });
  if (events.length > 50) events.shift();
  console.debug('[airlock]', event, data ?? '');
  listeners.forEach((l) => l());
}

export const getEvents = () => events;
export const subscribeLog = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
