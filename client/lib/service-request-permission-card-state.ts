import type { PushRegistrationState } from "./push-token-sync";

export interface ServiceRequestPermissionStatus {
  notificationsEnabled: boolean;
  serviceAlertChannelImportance: number;
}

export type ServiceRequestPermissionCardIssue =
  | "permission-check-failed"
  | "notifications-blocked"
  | "registration-failed"
  | "priority-insufficient";

export function getServiceRequestPermissionCardIssue(options: {
  checkFailed: boolean;
  status: ServiceRequestPermissionStatus | null;
  currentUserId: number | null | undefined;
  pushRegistration: { userId: number | null; state: PushRegistrationState };
}): ServiceRequestPermissionCardIssue | null {
  const { checkFailed, status, currentUserId, pushRegistration } = options;

  if (checkFailed) return "permission-check-failed";
  if (!status) return null;

  if (!status.notificationsEnabled || status.serviceAlertChannelImportance <= 0) {
    return "notifications-blocked";
  }

  if (status.serviceAlertChannelImportance < 4) {
    return "priority-insufficient";
  }

  if (
    currentUserId != null
    && pushRegistration.userId === currentUserId
    && pushRegistration.state === "failed"
  ) {
    return "registration-failed";
  }

  return null;
}
