import { useEffect, useRef } from "react";
import { Capacitor } from "@capacitor/core";
import { useAuth } from "./use-auth";
import { registerWebPush, isWebPushConfigured } from "@/lib/firebase-messaging";
import { APP_URL } from "@/lib/app-config";
import { createPushTokenSync, PUSH_TOKEN_RETRY_DELAYS } from "@/lib/push-token-sync";
import { setPushRegistrationStatus } from "@/lib/push-registration-status";
import {
  FREE_CANCEL_EXPIRED_NOTIFICATION_TYPE,
  isServiceScopedNotificationType,
  getServiceNotificationPath,
} from "../../shared/notification-navigation";
import { resolveAssignedServicePushPath, type ServicePushData } from "@/lib/push-navigation";

function reportPushSetupIssue(code: string) {
  const message = `[push] ${code}`;
  console.error(message);
  try {
    void fetch(`${Capacitor.isNativePlatform() ? APP_URL : ""}/api/client-errors`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message,
        url: window.location.pathname,
        userAgent: navigator.userAgent,
      }),
    }).catch(() => {});
  } catch {}
}

async function registerFcmToken(
  token: string,
  platform: "native" | "web" = "native",
  sessionToken?: string,
  isCurrentSession: () => boolean = () => true,
) {
  try {
    const jwt = sessionToken ?? localStorage.getItem("fixgo_token");
    if (!jwt) {
      reportPushSetupIssue("token-save-skipped-no-session");
      return false;
    }
    if (!isCurrentSession()) return false;
    const response = await fetch(`${Capacitor.isNativePlatform() ? APP_URL : ""}/api/notifications/fcm-token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${jwt}`,
      },
      body: JSON.stringify({ token, platform }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!isCurrentSession()) return false;
    if (!response.ok) {
      reportPushSetupIssue(`token-save-http-${response.status}`);
      return false;
    }
    const result = await response.json().catch(() => null);
    if (result?.firebaseConfigured === false) {
      reportPushSetupIssue("server-firebase-not-configured");
      return false;
    }
    return result?.ok === true;
  } catch {
    reportPushSetupIssue("token-save-network-error");
    return false;
  }
}

const INACTIVE_SERVICE_STATUSES = new Set(["completed", "cancelled"]);

const ALWAYS_NAVIGATE_TYPES = new Set([
  "service_completed",
  "service_cancelled",
  "connection_closed",
  "review",
]);

const ACTIVE_PUSH_TYPES = new Set([
  "service_request",
  "worker_arrived",
  "new_message",
  "proposal_received",
  "proposal_accepted",
  "counter_offer",
  "proposal_rejected",
  "service_accepted",
  FREE_CANCEL_EXPIRED_NOTIFICATION_TYPE,
  "agreement",
]);

// No tocar el bridge de permisos durante el primer render nativo. El release
// que produjo el cierre llamaba requestPermissions() desde este hook y el
// plugin Android terminaba en una NullPointerException dentro de Capacitor.
const NATIVE_PUSH_START_DELAY_MS = 1500;

async function navigateFromPushData(data: Record<string, any>) {
  if (!data?.type) return;
  const type = data.type as string;
  const id = data.relatedId as string | undefined;

  if (id && isServiceScopedNotificationType(type)) {
    const currentServicePath = await resolveAssignedServicePushPath(data as ServicePushData);
    if (currentServicePath) {
      window.location.href = currentServicePath;
      return;
    }
  }

  if (type === "subscription_expiry") {
    window.location.href = "/mi-plan";
    return;
  }

  if (!id) return;
  if (type === FREE_CANCEL_EXPIRED_NOTIFICATION_TYPE) {
    window.location.href = getServiceNotificationPath(type, id) ?? "/";
    return;
  }

  if (ALWAYS_NAVIGATE_TYPES.has(type)) {
    window.location.href = `/services/${id}`;
    return;
  }

  if (ACTIVE_PUSH_TYPES.has(type)) {
    try {
      const jwt = localStorage.getItem("fixgo_token");
      const res = await fetch(`${Capacitor.isNativePlatform() ? APP_URL : ""}/api/services/${id}`, {
        headers: jwt ? { Authorization: `Bearer ${jwt}` } : {},
      });
      if (res.ok) {
        const service = await res.json();
        if (!INACTIVE_SERVICE_STATUSES.has(service?.status)) {
          window.location.href = getServiceNotificationPath(type, id, service?.status) ?? `/services/${id}`;
        }
      }
    } catch {
      window.location.href = getServiceNotificationPath(type, id) ?? `/services/${id}`;
    }
    return;
  }

  if (isServiceScopedNotificationType(type)) {
    window.location.href = getServiceNotificationPath(type, id) ?? `/services/${id}`;
  }
}

function consumeDeferredWebPush(): (ServicePushData & { fallbackPath: string | null }) | null {
  const url = new URL(window.location.href);
  const type = url.searchParams.get("pushType");
  const relatedId = url.searchParams.get("pushRelatedId");
  if (!type || !relatedId) return null;

  const requestedFallback = url.searchParams.get("pushFallback");
  let fallbackPath: string | null = null;
  if (requestedFallback?.startsWith("/") && !requestedFallback.startsWith("//")) {
    try {
      const parsedFallback = new URL(requestedFallback, window.location.origin);
      if (parsedFallback.origin === window.location.origin) {
        fallbackPath = parsedFallback.pathname + parsedFallback.search + parsedFallback.hash;
      }
    } catch {}
  }
  url.searchParams.delete("pushType");
  url.searchParams.delete("pushRelatedId");
  url.searchParams.delete("pushFallback");
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  return { type, relatedId, fallbackPath };
}

export function usePushNotifications() {
  const { user } = useAuth();
  const sessionToken = typeof window === "undefined" ? null : localStorage.getItem("fixgo_token");
  const hasRequestedNativePermission = useRef(false);

  useEffect(() => {
    if (!user || !sessionToken) return;
    let cancelled = false;
    const userId = user.id;
    const isCurrentSession = () => !cancelled
      && localStorage.getItem("fixgo_token") === sessionToken;

    const deferredPush = consumeDeferredWebPush();
    if (deferredPush) {
      void resolveAssignedServicePushPath(deferredPush).then((destination) => {
        if (cancelled) return;
        const fallback = deferredPush.fallbackPath
          ?? getServiceNotificationPath(deferredPush.type ?? "", deferredPush.relatedId);
        window.location.href = destination ?? fallback ?? "/notifications";
      });
    }

    if (Capacitor.isNativePlatform()) {
      let cleanup: (() => void) | undefined;
      let retryRegistration: ReturnType<typeof setTimeout> | undefined;
      let registrationWatchdog: ReturnType<typeof setTimeout> | undefined;
      let registrationAttempts = 0;
      let registering = false;
      let pushModule: typeof import("@capacitor/push-notifications").PushNotifications | undefined;
      const tokenSync = createPushTokenSync({
        save: (value) => registerFcmToken(value, "native", sessionToken, isCurrentSession),
        status: (state) => setPushRegistrationStatus(userId, state),
      });
      const clearRegistrationRetry = () => {
        if (retryRegistration) clearTimeout(retryRegistration);
        retryRegistration = undefined;
      };
      const clearRegistrationWatchdog = () => {
        if (registrationWatchdog) clearTimeout(registrationWatchdog);
        registrationWatchdog = undefined;
      };
      const scheduleRegistrationRetry = () => {
        clearRegistrationWatchdog();
        if (cancelled || retryRegistration || registrationAttempts >= PUSH_TOKEN_RETRY_DELAYS.length) return;
        const delay = PUSH_TOKEN_RETRY_DELAYS[registrationAttempts++];
        retryRegistration = setTimeout(() => {
          retryRegistration = undefined;
          void recoverRegistration();
        }, delay);
      };
      const recoverRegistration = async (requestPermission = false) => {
        if (cancelled || !isCurrentSession() || !pushModule || registering) return;
        registering = true;
        setPushRegistrationStatus(userId, "pending");
        try {
          let permission = await pushModule.checkPermissions();
          if (requestPermission && permission.receive !== "granted") {
            permission = await pushModule.requestPermissions();
          }
          if (cancelled || !isCurrentSession()) return;
          if (permission.receive !== "granted") {
            setPushRegistrationStatus(userId, "failed");
            reportPushSetupIssue("native-notification-permission-not-granted");
            return;
          }
          clearRegistrationRetry();
          tokenSync.retry();
          clearRegistrationWatchdog();
          // register() resolves before Firebase returns the token. Recover if
          // neither the registration nor error callback ever arrives.
          registrationWatchdog = setTimeout(() => {
            registrationWatchdog = undefined;
            if (isCurrentSession()) setPushRegistrationStatus(userId, "failed");
            reportPushSetupIssue("native-registration-token-timeout");
            scheduleRegistrationRetry();
          }, 15_000);
          await pushModule.register();
        } catch {
          if (isCurrentSession()) setPushRegistrationStatus(userId, "failed");
          reportPushSetupIssue("native-registration-retry-failed");
          scheduleRegistrationRetry();
        } finally {
          registering = false;
        }
      };
      const timer = window.setTimeout(() => {
        (async () => {
          try {
            const [{ PushNotifications }, { App }] = await Promise.all([
              import("@capacitor/push-notifications"),
              import("@capacitor/app"),
            ]);
            if (cancelled || !isCurrentSession()) return;
            pushModule = PushNotifications;

            // Instalar los listeners antes de registrar para no perder el
            // token inicial ni una acción de una notificación pendiente.
            const regHandler = await PushNotifications.addListener("registration", async (token) => {
              if (!isCurrentSession()) return;
              clearRegistrationWatchdog();
              registrationAttempts = 0;
              clearRegistrationRetry();
              tokenSync.setToken(token.value);
            });

            const errorHandler = await PushNotifications.addListener("registrationError", () => {
              if (!isCurrentSession()) return;
              setPushRegistrationStatus(userId, "failed");
              reportPushSetupIssue("native-registration-error");
              scheduleRegistrationRetry();
            });

            const actionHandler = await PushNotifications.addListener("pushNotificationActionPerformed", async (action) => {
              await navigateFromPushData(action.notification.data || {});
            });
            const appStateHandler = await App.addListener("appStateChange", ({ isActive }) => {
              if (isActive) void recoverRegistration();
            });
            const onOnline = () => { void recoverRegistration(); };
            const onRetry = () => { void recoverRegistration(); };
            window.addEventListener("online", onOnline);
            window.addEventListener("fixgo:retry-push", onRetry);

            cleanup = () => {
              void regHandler.remove();
              void errorHandler.remove();
              void actionHandler.remove();
              void appStateHandler.remove();
              window.removeEventListener("online", onOnline);
              window.removeEventListener("fixgo:retry-push", onRetry);
              clearRegistrationRetry();
              clearRegistrationWatchdog();
              tokenSync.dispose();
            };

            // Ask once during startup. App resume and manual retry only check;
            // they never repeat the Android permission dialog.
            const shouldRequestPermission = !hasRequestedNativePermission.current;
            hasRequestedNativePermission.current = true;
            await recoverRegistration(shouldRequestPermission);
          } catch {
            reportPushSetupIssue("native-push-initialization-failed");
            setPushRegistrationStatus(userId, "failed");
          }
        })();
      }, NATIVE_PUSH_START_DELAY_MS);

      return () => {
        cancelled = true;
        window.clearTimeout(timer);
        tokenSync.dispose();
        cleanup?.();
      };
    }

    if (isWebPushConfigured()) {
      registerWebPush().then((token) => {
        if (token) void registerFcmToken(token, "web", sessionToken, isCurrentSession);
        else reportPushSetupIssue("web-token-unavailable");
      }).catch(() => reportPushSetupIssue("web-registration-failed"));

      const onSwMessage = (event: MessageEvent) => {
        if (event.data?.type === "NOTIFICATION_CLICK" && event.data.link) {
          const notificationData = event.data.data as ServicePushData | undefined;
          if (notificationData?.type && notificationData.relatedId
            && isServiceScopedNotificationType(notificationData.type)) {
            void resolveAssignedServicePushPath(notificationData).then((destination) => {
              if (destination) window.location.href = destination;
              else window.location.href = event.data.link;
            });
          } else {
            window.location.href = event.data.link;
          }
        }
      };
      navigator.serviceWorker?.addEventListener("message", onSwMessage);
      return () => navigator.serviceWorker?.removeEventListener("message", onSwMessage);
    }
  }, [user?.id, user?.role, sessionToken]);
}
