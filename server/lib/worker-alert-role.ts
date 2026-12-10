/** An explicit saved mode wins over live sockets, including when offline. */
export function resolveWorkerAlertMode(
  savedRole: string | null | undefined,
  databaseRole: string,
  hasWorkerSocket: boolean,
): boolean {
  if (savedRole != null) return savedRole === "worker";
  return databaseRole === "worker" || hasWorkerSocket;
}
