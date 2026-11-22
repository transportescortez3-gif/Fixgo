export const ARRIVAL_RADIUS_METERS = 250;
export const ARRIVAL_MAX_ACCURACY_METERS = 100;
export const ARRIVAL_MAX_FIX_AGE_MS = 2 * 60 * 1000;
export const ARRIVAL_MAX_FUTURE_SKEW_MS = 5 * 1000;

export type ArrivalBlockReason =
  | "missing_deadline"
  | "waiting"
  | "missing_destination"
  | "missing_location"
  | "stale_location"
  | "inaccurate_location"
  | "outside_radius";

export type WorkStartBlockReason = "missing_deadline" | "waiting" | "missing_arrival" | "arrival_too_early";
export type WorkerCompletionBlockReason = WorkStartBlockReason | "missing_start";

export interface ArrivalLocation {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: number;
}

export interface ArrivalGateInput {
  now: number;
  freeCancelUntil: number | null;
  destinationLat: number | null;
  destinationLng: number | null;
  location: ArrivalLocation | null;
}

export type ArrivalGateResult =
  | { allowed: true; distanceMeters: number }
  | { allowed: false; reason: ArrivalBlockReason; distanceMeters?: number };

export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const radians = Math.PI / 180;
  const dLat = (lat2 - lat1) * radians;
  const dLng = (lng2 - lng1) * radians;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * radians) * Math.cos(lat2 * radians) * Math.sin(dLng / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function hasValidServiceArrival(
  freeCancelUntil: number | null,
  workerArrivedAt: number | null,
): boolean {
  return freeCancelUntil != null &&
    Number.isFinite(freeCancelUntil) &&
    workerArrivedAt != null &&
    Number.isFinite(workerArrivedAt) &&
    workerArrivedAt >= freeCancelUntil;
}

export function evaluateArrivalGate(input: ArrivalGateInput): ArrivalGateResult {
  const { now, freeCancelUntil, destinationLat, destinationLng, location } = input;
  if (freeCancelUntil == null || !Number.isFinite(freeCancelUntil)) {
    return { allowed: false, reason: "missing_deadline" };
  }
  if (now < freeCancelUntil) return { allowed: false, reason: "waiting" };
  if (
    destinationLat == null || destinationLng == null ||
    !Number.isFinite(destinationLat) || !Number.isFinite(destinationLng) ||
    Math.abs(destinationLat) > 90 || Math.abs(destinationLng) > 180
  ) return { allowed: false, reason: "missing_destination" };
  if (!location) return { allowed: false, reason: "missing_location" };
  if (
    !Number.isFinite(location.lat) || !Number.isFinite(location.lng) ||
    Math.abs(location.lat) > 90 || Math.abs(location.lng) > 180 ||
    !Number.isFinite(location.accuracy) || location.accuracy < 0
  ) return { allowed: false, reason: "missing_location" };
  if (!Number.isFinite(location.timestamp) ||
    location.timestamp > now + ARRIVAL_MAX_FUTURE_SKEW_MS ||
    now - location.timestamp > ARRIVAL_MAX_FIX_AGE_MS) {
    return { allowed: false, reason: "stale_location" };
  }
  if (location.accuracy > ARRIVAL_MAX_ACCURACY_METERS) {
    return { allowed: false, reason: "inaccurate_location" };
  }
  const distance = distanceMeters(location.lat, location.lng, destinationLat, destinationLng);
  if (distance > ARRIVAL_RADIUS_METERS) {
    return { allowed: false, reason: "outside_radius", distanceMeters: distance };
  }
  return { allowed: true, distanceMeters: distance };
}

export function evaluateWorkStart(input: {
  now: number;
  freeCancelUntil: number | null;
  workerArrivedAt: number | null;
}): { allowed: true } | { allowed: false; reason: WorkStartBlockReason } {
  if (input.freeCancelUntil == null || !Number.isFinite(input.freeCancelUntil)) {
    return { allowed: false, reason: "missing_deadline" };
  }
  if (input.now < input.freeCancelUntil) return { allowed: false, reason: "waiting" };
  if (input.workerArrivedAt == null || !Number.isFinite(input.workerArrivedAt)) {
    return { allowed: false, reason: "missing_arrival" };
  }
  if (input.workerArrivedAt < input.freeCancelUntil) {
    return { allowed: false, reason: "arrival_too_early" };
  }
  return { allowed: true };
}

export function evaluateWorkerCompletion(input: {
  now: number;
  freeCancelUntil: number | null;
  workerArrivedAt: number | null;
  workStartedAt: number | null;
}): { allowed: true } | { allowed: false; reason: WorkerCompletionBlockReason } {
  const startGate = evaluateWorkStart(input);
  if (!startGate.allowed) return startGate;
  if (input.workStartedAt == null || !Number.isFinite(input.workStartedAt)) {
    return { allowed: false, reason: "missing_start" };
  }
  return { allowed: true };
}

export function arrivalBlockMessage(reason: ArrivalBlockReason): string {
  switch (reason) {
    case "missing_deadline": return "No se encontró la hora de confirmación del acuerdo. Actualiza la pantalla o contacta a soporte.";
    case "waiting": return "Espera a que terminen los 10 minutos de cancelación gratuita.";
    case "missing_destination": return "La ubicación del cliente no está disponible; pídele que revise la dirección de la solicitud.";
    case "missing_location": return "Activa el GPS del teléfono para registrar tu llegada.";
    case "stale_location": return "Obteniendo una ubicación GPS actual. Mantén esta pantalla abierta.";
    case "inaccurate_location": return "La precisión del GPS debe ser de 100 m o mejor. Espera una señal más precisa.";
    case "outside_radius": return "Podrás registrar la llegada cuando estés a menos de 250 m del domicilio del cliente.";
  }
}

export function serviceActionBlockMessage(
  reason: WorkStartBlockReason | WorkerCompletionBlockReason,
): string {
  switch (reason) {
    case "missing_deadline": return "No se encontró la hora de confirmación del acuerdo. Actualiza la pantalla o contacta a soporte.";
    case "waiting": return "Espera a que terminen los 10 minutos de cancelación gratuita.";
    case "missing_arrival": return "Primero registra tu llegada en el domicilio del cliente.";
    case "arrival_too_early": return "La llegada se registró antes de terminar la espera. Vuelve a confirmar tu ubicación cerca del cliente.";
    case "missing_start": return "El trabajo debe estar iniciado antes de marcarlo como realizado.";
  }
}
