import type { PushRegistrationState } from "./push-token-sync";

let snapshot: { userId: number | null; state: PushRegistrationState } = { userId: null, state: "pending" };
const listeners = new Set<() => void>();
export const getPushRegistrationStatus = () => snapshot;
export function subscribePushRegistration(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function setPushRegistrationStatus(userId: number, state: PushRegistrationState) {
  snapshot = { userId, state };
  listeners.forEach(listener => listener());
}
