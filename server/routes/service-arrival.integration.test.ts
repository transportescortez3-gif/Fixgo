import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import express from "express";
import { and, eq } from "drizzle-orm";
import { db, pool, categoriesTable, messagesTable, notificationsTable, servicesTable, usersTable } from "../db";
import { signToken } from "../lib/auth";
import { clearArrivalAutoStartTimer } from "../lib/service-motor";
import servicesRouter from "./services";

if (process.env.NODE_ENV === "production" || !process.env.REPL_ID) {
  throw new Error("Run service-arrival integration tests only in the development workspace");
}

async function main() {
  const app = express();
  app.use(express.json());
  app.use("/api", servicesRouter);
  const server = createServer(app);
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Missing test server address");

  let serviceId: number | null = null;
  const userIds: number[] = [];
  const request = (route: string, token: string, body?: unknown) => fetch(
    `http://127.0.0.1:${address.port}/api/${route}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    },
  );

  try {
    const [category] = await db.select({ id: categoriesTable.id }).from(categoriesTable).limit(1);
    assert.ok(category, "development database needs at least one category");
    const suffix = randomUUID();
    const [client] = await db.insert(usersTable).values({
      name: "Arrival test client",
      email: `arrival-client-${suffix}@example.invalid`,
      password: "not-a-login-password",
      role: "client",
    }).returning({ id: usersTable.id });
    userIds.push(client.id);
    const [worker] = await db.insert(usersTable).values({
      name: "Arrival test worker",
      email: `arrival-worker-${suffix}@example.invalid`,
      password: "not-a-login-password",
      role: "worker",
    }).returning({ id: usersTable.id });
    userIds.push(worker.id);
    const [service] = await db.insert(servicesTable).values({
      title: "Arrival GPS integration fixture",
      description: "Synthetic request for route regression checks",
      status: "in_progress",
      clientId: client.id,
      workerId: worker.id,
      categoryId: category.id,
      lat: -33.45,
      lng: -70.66,
      freeCancelUntil: new Date(Date.now() + 60_000),
    }).returning({ id: servicesTable.id });
    serviceId = service.id;
    const token = signToken({ id: worker.id, email: `arrival-worker-${suffix}@example.invalid`, role: "worker" });
    const location = {
      lat: -33.45,
      lng: -70.66,
      accuracy: 8,
      timestamp: Date.now(),
    };

    let response = await request(`services/${service.id}/arrive`, token, location);
    assert.equal(response.status, 409);
    assert.match((await response.json()).error, /10 minutos/);

    await db.update(servicesTable).set({ workerArrivedAt: new Date(Date.now() - 1_000) })
      .where(eq(servicesTable.id, service.id));
    response = await request(`services/${service.id}/start`, token);
    assert.equal(response.status, 409);
    assert.match((await response.json()).error, /10 minutos/);

    await db.update(servicesTable).set({ freeCancelUntil: new Date(Date.now() - 1) })
      .where(eq(servicesTable.id, service.id));
    response = await request(`services/${service.id}/start`, token);
    assert.equal(response.status, 409);
    assert.match((await response.json()).error, /Vuelve a confirmar/);
    response = await request(`services/${service.id}/worker-complete`, token);
    assert.equal(response.status, 409);
    assert.match((await response.json()).error, /Vuelve a confirmar/);

    response = await request(`services/${service.id}/arrive`, token, { ...location, accuracy: 101 });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /precisión/);

    response = await request(`services/${service.id}/arrive`, token, { ...location, timestamp: Date.now() - 121_000 });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /actual/);

    response = await request(`services/${service.id}/arrive`, token, { ...location, lat: 0, lng: 0 });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /250 m/);

    response = await request(`services/${service.id}/arrive`, token, location);
    assert.equal(response.status, 200, await response.text());

    // Direct API calls cannot start while the free-cancellation window remains.
    await db.update(servicesTable).set({ freeCancelUntil: new Date(Date.now() + 60_000) })
      .where(eq(servicesTable.id, service.id));
    response = await request(`services/${service.id}/start`, token);
    assert.equal(response.status, 409);
    assert.match((await response.json()).error, /10 minutos/);

    response = await request(`services/${service.id}/worker-complete`, token);
    assert.equal(response.status, 409);
    assert.match((await response.json()).error, /10 minutos/);

    await db.update(servicesTable).set({ freeCancelUntil: new Date(Date.now() - 1) })
      .where(eq(servicesTable.id, service.id));
    response = await request(`services/${service.id}/arrive`, token, { ...location, timestamp: Date.now() });
    assert.equal(response.status, 200, await response.text());
    response = await request(`services/${service.id}/worker-complete`, token);
    assert.equal(response.status, 409);
    assert.match((await response.json()).error, /iniciado/);

    response = await request(`services/${service.id}/start`, token);
    assert.equal(response.status, 200, await response.text());
    response = await request(`services/${service.id}/worker-complete`, token);
    assert.equal(response.status, 200, await response.text());

    console.log("Arrival/start/completion HTTP guards passed with synthetic development fixtures");
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    if (serviceId != null) {
      clearArrivalAutoStartTimer(serviceId);
      await db.delete(messagesTable).where(eq(messagesTable.serviceId, serviceId));
      await db.delete(notificationsTable).where(eq(notificationsTable.relatedId, serviceId));
      await db.delete(servicesTable).where(eq(servicesTable.id, serviceId));
    }
    for (const userId of userIds) await db.delete(usersTable).where(eq(usersTable.id, userId));
    await pool.end();
  }
}

void main().catch(error => { console.error(error); process.exitCode = 1; });
