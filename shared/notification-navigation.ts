export const FREE_CANCEL_EXPIRED_NOTIFICATION_TYPE = "free_cancel_expired";

const CHAT_OPEN_SERVICE_STATUSES = new Set(["accepted", "in_progress"]);
const CHAT_NOTIFICATION_TYPES = new Set([
  "service_request",
  "service_accepted",
  "worker_arrived",
  "new_message",
  "missed_call",
  "incoming_call",
  "proposal_received",
  "proposal_accepted",
  "proposal_rejected",
  "counter_offer",
]);

export function getServiceNotificationPath(
  type: string,
  relatedId: string | number | null | undefined,
  serviceStatus?: string | null,
): string | null {
  const id = String(relatedId ?? "");
  const numericId = Number(id);
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(numericId) || numericId <= 0) return null;

  if (type === FREE_CANCEL_EXPIRED_NOTIFICATION_TYPE) {
    return `/?focusServiceId=${id}`;
  }

  const shouldOpenChat = CHAT_NOTIFICATION_TYPES.has(type)
    && (
      serviceStatus === undefined
      || (serviceStatus !== null && CHAT_OPEN_SERVICE_STATUSES.has(serviceStatus))
    );
  return `/services/${id}${shouldOpenChat ? "?openChat=1" : ""}`;
}

export function canAutoOpenServiceChatFromNotification(
  serviceStatus: string | null | undefined,
  isParticipant: boolean,
): boolean {
  return isParticipant && CHAT_OPEN_SERVICE_STATUSES.has(serviceStatus ?? "");
}
