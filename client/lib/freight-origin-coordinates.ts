export type FreightOriginCoordinates = { lat: number; lng: number };

export function getValidFreightOriginCoordinates(
  value: FreightOriginCoordinates | null | undefined,
): FreightOriginCoordinates | null {
  if (!value) return null;
  if (!Number.isFinite(value.lat) || !Number.isFinite(value.lng)) return null;
  if (value.lat < -90 || value.lat > 90 || value.lng < -180 || value.lng > 180) return null;
  return value;
}
