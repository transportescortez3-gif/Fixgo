export const FREE_CANCEL_EXPIRED_NOTIFICATION_TYPE = "free_cancel_expired";

const CHAT_OPEN_SERVICE_STATUSES = new Set(["accepted", "in_progress"]);
const ASSIGNED_SERVICE_STATUSES = new Set(["accepted", "in_progress"]);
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

export const SERVICE_SCOPED_NOTIFICATION_TYPES = new Set([
  "account_suspension",
  "account_warning",
  "agreement",
  "cancellation_charge",
  "connection_closed",
  "counter_offer",
  "direct_rejected",
  "free_cancel_expired",
  "missed_call",
  "new_message",
  "new_review",
  "payment",
  "proposal_accepted",
  "proposal_received",
  "proposal_rejected",
  "review",
  "service_accepted",
  "service_cancelled",
  "service_completed",
  "service_request",
  "worker_arrived",
  "work_done_confirm",
]);

export function isServiceScopedNotificationType(type: string): boolean {
  return SERVICE_SCOPED_NOTIFICATION_TYPES.has(type);
}

/**
 * Route a notification for an assigned service using its state at tap time.
 * Before an agreement deadline exists, the chat is the destination. Once the
 * deadline expires, send every related notification to Home.
 */
export function getAssignedServiceNotificationPath(
  relatedId: string | number | null | undefined,
  serviceStatus: string | null | undefined,
  freeCancelUntil: number | string | Date | null | undefined,
  nowMs = Date.now(),
  workerId?: string | number | null,
): string | null {
  const id = String(relatedId ?? "");
  const numericId = Number(id);
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(numericId) || numericId <= 0) return null;

  if (freeCancelUntil != null) {
    const deadline = freeCancelUntil instanceof Date
      ? freeCancelUntil.getTime()
      : typeof freeCancelUntil === "number"
        ? freeCancelUntil
        : Date.parse(freeCancelUntil);
    if (!Number.isFinite(deadline)) return null;
    if (nowMs >= deadline) return "/";
  }

  const numericWorkerId = workerId == null ? NaN : Number(workerId);
  const hasAssignedWorker = Number.isSafeInteger(numericWorkerId) && numericWorkerId > 0;
  if (!ASSIGNED_SERVICE_STATUSES.has(serviceStatus ?? "") && !hasAssignedWorker) return null;
  return `/mis-trabajos?chatServiceId=${id}`;
}

export function getDeferredServiceNotificationLink(
  type: string,
  relatedId: string | number | null | undefined,
  fallbackPath: string,
): string | null {
  const id = String(relatedId ?? "");
  const numericId = Number(id);
  if (!isServiceScopedNotificationType(type)
    || !/^\d+$/.test(id)
    || !Number.isSafeInteger(numericId)
    || numericId <= 0) {
    return null;
  }

  const params = new URLSearchParams({
    pushType: type,
    pushRelatedId: id,
    pushFallback: fallbackPath,
  });
  return `/?${params.toString()}`;
}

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
