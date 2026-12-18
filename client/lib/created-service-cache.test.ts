import assert from "node:assert/strict";
import { QueryClient } from "@tanstack/react-query";
import { cacheCreatedService, isActiveClientService } from "./created-service-cache";

async function main() {
  assert.equal(isActiveClientService({ status: "pending" } as any), true);
  assert.equal(isActiveClientService({ status: "alerting" } as any), true);
  assert.equal(isActiveClientService({ status: "open" } as any), true);
  assert.equal(isActiveClientService({ status: "cancelled" } as any), false);
  assert.equal(isActiveClientService(null), false);

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const older = { id: 8, status: "pending", title: "Older" } as any;
  const created = { id: 9, status: "pending", title: "Newest" } as any;
  const pendingKey = ["/api/services", { status: "pending", limit: 5 }] as const;
  const alertingKey = ["/api/services", { status: "alerting", limit: 1 }] as const;
  const openKey = ["/api/services", { status: "open", limit: 1 }] as const;

  client.setQueryData(pendingKey, { services: [older], total: 1, page: 1, limit: 5 });
  client.setQueryData(alertingKey, { services: [created], total: 1, page: 1, limit: 1 });
  client.setQueryData(openKey, { services: [], total: 0, page: 1, limit: 1 });

  await cacheCreatedService(client, created);
  assert.equal(client.getQueryData(["/api/services/9"]), created);
  assert.deepEqual(client.getQueryData<any>(pendingKey)?.services.map((service: any) => service.id), [9, 8]);
  assert.deepEqual(client.getQueryData<any>(alertingKey)?.services, [], "remove the new service from obsolete status lists");
  assert.equal(client.getQueryData<any>(pendingKey)?.total, 2);
  client.clear();
  console.log("created-service-cache: immediate create visibility passed");
}

void main();
