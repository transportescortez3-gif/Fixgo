import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { BellRing, ShieldAlert } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { useAuth } from "@/hooks/use-auth";
import { getPushRegistrationStatus, setPushRegistrationStatus, subscribePushRegistration } from "@/lib/push-registration-status";
import {
  getServiceRequestAlertPermissionStatus,
  openServiceRequestNotificationSettings,
} from "@/plugins/service-request-alerts";
import { getServiceRequestPermissionCardIssue } from "@/lib/service-request-permission-card-state";

type PermissionStatus = NonNullable<
  Awaited<ReturnType<typeof getServiceRequestAlertPermissionStatus>>
>;

export default function ServiceRequestPermissionCard() {
  const { user } = useAuth();
  const [status, setStatus] = useState<PermissionStatus | null>(null);
  const [checkFailed, setCheckFailed] = useState(false);
  const pushRegistration = useSyncExternalStore(subscribePushRegistration, getPushRegistrationStatus, getPushRegistrationStatus);
  const isAndroid = Capacitor.getPlatform() === "android";

  const refresh = useCallback(async () => {
    try {
      const current = await getServiceRequestAlertPermissionStatus();
      setStatus(current);
      setCheckFailed(false);
      if (current && (!current.notificationsEnabled || current.serviceAlertChannelImportance <= 0)) {
        if (user?.id) setPushRegistrationStatus(user.id, "failed");
      }
    } catch (error) {
      console.warn("Could not check service request alert permissions", error);
      setCheckFailed(true);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!isAndroid) return;
    void refresh();
    const onVisible = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [isAndroid, refresh]);

  const issue = getServiceRequestPermissionCardIssue({
    checkFailed,
    status,
    currentUserId: user?.id,
    pushRegistration,
  });
  if (!isAndroid || !issue) return null;

  const openSettings = async (open: () => Promise<void>) => {
    try {
      await open();
    } catch (error) {
      console.warn("Could not open Android notification settings", error);
    }
  };

  return (
    <section
      aria-label="Permisos para alertas de solicitudes"
      className="rounded-2xl border border-amber-400/40 bg-amber-950/80 p-3 text-white shadow-lg backdrop-blur"
    >
      <div className="flex items-start gap-2.5">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">Revisa los avisos de solicitudes</p>
          <p className="mt-1 text-xs leading-relaxed text-amber-50/85">
            {issue === "permission-check-failed"
              ? "No pudimos comprobar los permisos del teléfono. Revisa los ajustes de Fixgo."
              : issue === "notifications-blocked"
                ? "Las notificaciones o el canal de solicitudes están bloqueados; actívalos para recibir el aviso."
                : issue === "registration-failed"
                  ? "Este teléfono todavía no confirmó su registro para recibir solicitudes. Vuelve a comprobar para reintentarlo."
                  : "Las notificaciones están permitidas, pero su prioridad puede impedir que aparezcan como aviso emergente."}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {issue !== "registration-failed" && (
              <button
                type="button"
                onClick={() => void openSettings(openServiceRequestNotificationSettings)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/25 px-3 py-2 text-xs font-bold text-white"
              >
                <BellRing className="h-3.5 w-3.5" />
                Notificaciones
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              void refresh();
              window.dispatchEvent(new Event("fixgo:retry-push"));
            }}
            className="mt-2 text-xs font-semibold text-amber-200 underline underline-offset-2"
          >
            Volver a comprobar
          </button>
        </div>
      </div>
    </section>
  );
}
