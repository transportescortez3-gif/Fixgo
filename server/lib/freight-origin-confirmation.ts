type FreightOriginCandidate = {
  status: string;
  clientId: number;
  workerId: number | null;
  lat: number | null;
  lng: number | null;
  workerArrivedAt: Date | string | null;
};

export function canConfirmFreightOrigin(input: {
  service: FreightOriginCandidate;
  categoryPlatform: string | null | undefined;
  userId: number;
  userRole: string;
}): boolean {
  const { service } = input;
  return input.userRole === "client"
    && service.clientId === input.userId
    && input.categoryPlatform === "fletes"
    && ["accepted", "in_progress"].includes(service.status)
    && service.workerId !== null
    && service.lat === null
    && service.lng === null
    && service.workerArrivedAt === null;
}
