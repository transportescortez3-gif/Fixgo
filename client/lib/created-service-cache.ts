import type { QueryClient } from "@tanstack/react-query";
import type { Service, ServiceListResponse } from "@/api/api.schemas";

const HOME_LISTS = [
  { status: "pending", limit: 5 },
  { status: "alerting", limit: 1 },
  { status: "open", limit: 1 },
] as const;

const ACTIVE_CLIENT_SERVICE_STATUSES: ReadonlySet<string> = new Set([
  "pending",
  "alerting",
  "open",
]);

export function isActiveClientService(service: Pick<Service, "status"> | null | undefined): boolean {
  return !!service && ACTIVE_CLIENT_SERVICE_STATUSES.has(service.status);
}

export async function cacheCreatedService(client: QueryClient, service: Service) {
  // Hidden native Home is still mounted: an older poll must not overwrite
  // the successful mutation with the pre-publication list.
  await client.cancelQueries({ queryKey: ["/api/services"] });
  client.setQueryData([`/api/services/${service.id}`], service);
  for (const params of HOME_LISTS) {
    client.setQueryData<ServiceListResponse>(["/api/services", params], old => {
      const previous = old?.services ?? [];
      const withoutCreated = previous.filter(item => item.id !== service.id);
      const matches = service.status === params.status;
      const services = matches ? [service, ...withoutCreated] : withoutCreated;
      return {
        services: services.slice(0, params.limit),
        total: Math.max(0, (old?.total ?? 0) - (previous.length - withoutCreated.length) + (matches ? 1 : 0)),
        page: old?.page ?? 1,
        limit: params.limit,
      };
    });
  }
  // Refetch in the background; navigation must not wait for another network trip.
  void client.invalidateQueries({ queryKey: ["/api/services"] });
}
