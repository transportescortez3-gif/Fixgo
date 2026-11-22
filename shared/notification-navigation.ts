export const FREE_CANCEL_EXPIRED_NOTIFICATION_TYPE = "free_cancel_expired";

const CHAT_OPEN_SERVICE_STATUSES = new Set(["accepted", "in_progress"]);

export function getServiceNotificationPath(
  type: string,
  relatedId: string | number | null | undefined,
  serviceStatus?: string | null,
): string | null {
  const id = String(relatedId ?? "");
  if (!/^\d+$/.test(id) || Number(id) <= 0) return null;

  const shouldOpenChat = type === FREE_CANCEL_EXPIRED_NOTIFICATION_TYPE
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
