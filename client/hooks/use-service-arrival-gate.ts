import { useEffect, useMemo, useState } from "react";
import { watchPosition, type GeoPosition } from "@/lib/geolocation";
import {
  arrivalBlockMessage,
  evaluateArrivalGate,
  type ArrivalBlockReason,
} from "../../shared/service-arrival-policy";

type ArrivalService = {
  id: number;
  lat?: number | null;
  lng?: number | null;
  freeCancelUntil?: string | Date | null;
};

export function useServiceArrivalGate(service: ArrivalService, enabled: boolean) {
  const [position, setPosition] = useState<GeoPosition | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  const deadline = service.freeCancelUntil == null
    ? null
    : new Date(service.freeCancelUntil).getTime();
  const deadlinePassed = deadline != null && Number.isFinite(deadline) && now >= deadline;

  useEffect(() => {
    setPosition(null);
    setLocationError(null);
    setNow(Date.now());
  }, [service.id]);

  useEffect(() => {
    if (!enabled) return;
    const timer = window.setInterval(() => setNow(Date.now()), deadlinePassed ? 5_000 : 1_000);
    return () => window.clearInterval(timer);
  }, [enabled, deadlinePassed, service.id]);

  useEffect(() => {
    if (!enabled || !deadlinePassed || service.lat == null || service.lng == null) return;
    setLocationError(null);
    const stop = watchPosition((fix) => {
      setPosition({ ...fix, timestamp: fix.timestamp ?? Date.now() });
      setLocationError(null);
    }, (error: any) => {
      const code = String(error?.code ?? "");
      if (code === "1" || code === "OS-PLUG-GLOC-0003" || /denied|permission/i.test(error?.message ?? "")) {
        setLocationError("Permiso de ubicación denegado. Actívalo en los ajustes del teléfono y vuelve a esta pantalla.");
      } else if (code === "2" || code === "OS-PLUG-GLOC-0007" || /location services/i.test(error?.message ?? "")) {
        setLocationError("El GPS está apagado. Actívalo para comprobar tu llegada.");
      } else {
        setLocationError("No se pudo obtener el GPS. Comprueba la señal y vuelve a intentarlo.");
      }
    });
    return stop;
  }, [enabled, deadlinePassed, service.id, service.lat, service.lng]);

  const gate = useMemo(() => {
    const result = evaluateArrivalGate({
      now,
      freeCancelUntil: deadline,
      destinationLat: service.lat ?? null,
      destinationLng: service.lng ?? null,
      location: position && position.timestamp != null
        ? {
            lat: position.lat,
            lng: position.lng,
            accuracy: position.accuracy ?? Number.POSITIVE_INFINITY,
            timestamp: position.timestamp,
          }
        : null,
    });
    if (result.allowed) return { ...result, message: null };
    return {
      ...result,
      message: result.reason === "missing_location" && locationError
        ? locationError
        : arrivalBlockMessage(result.reason as ArrivalBlockReason),
    };
  }, [now, deadline, service.lat, service.lng, position, locationError]);

  return {
    ...gate,
    position,
    deadlinePassed,
    waitingLabel: deadline != null && Number.isFinite(deadline) && now < deadline
      ? `${String(Math.floor((deadline - now) / 60_000)).padStart(2, "0")}:${String(Math.floor(((deadline - now) % 60_000) / 1000)).padStart(2, "0")}`
      : null,
  };
}
