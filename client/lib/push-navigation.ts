import { Capacitor } from "@capacitor/core";
import { APP_URL } from "@/lib/app-config";
import {
  getAssignedServiceNotificationPath,
  isServiceScopedNotificationType,
} from "../../shared/notification-navigation";

export interface ServicePushData {
  type?: string;
  relatedId?: string | number | null;
}

interface ResolveServicePushOptions {
  baseUrl?: string;
  token?: string | null;
  fetcher?: typeof fetch;
  nowMs?: number;
}

export async function resolveAssignedServicePushPath(
  data: ServicePushData,
  options: ResolveServicePushOptions = {},
): Promise<string | null> {
  const type = data.type;
  const relatedId = String(data.relatedId ?? "");
  const serviceId = Number(relatedId);
  if (!type || !isServiceScopedNotificationType(type)
    || !/^\d+$/.test(relatedId)
    || !Number.isSafeInteger(serviceId)
    || serviceId <= 0) {
    return null;
  }

  const token = options.token === undefined
    ? (typeof localStorage === "undefined" ? null : localStorage.getItem("fixgo_token"))
    : options.token;
  const baseUrl = options.baseUrl ?? (Capacitor.isNativePlatform() ? APP_URL : "");
  const fetcher = options.fetcher ?? fetch;

  try {
    const response = await fetcher(`${baseUrl}/api/services/${serviceId}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) return null;
    const service = await response.json();
    return getAssignedServiceNotificationPath(
      serviceId,
      service?.status,
      service?.freeCancelUntil,
      options.nowMs,
      service?.workerId,
    );
  } catch {
    return null;
  }
}
