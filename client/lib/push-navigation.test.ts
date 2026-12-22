import assert from "node:assert/strict";
import { resolveAssignedServicePushPath } from "./push-navigation";

const deadline = 1_800_000_000_000;
const calls: Array<{ url: string; authorization: string | null }> = [];
const fetcher: typeof fetch = async (input, init) => {
  calls.push({
    url: String(input),
    authorization: new Headers(init?.headers).get("Authorization"),
  });
  return new Response(JSON.stringify({
    status: "in_progress",
    freeCancelUntil: deadline,
  }), { status: 200, headers: { "Content-Type": "application/json" } });
};

assert.equal(
  await resolveAssignedServicePushPath(
    { type: "new_message", relatedId: 42 },
    { baseUrl: "https://app.example", token: "session-token", fetcher, nowMs: deadline - 1 },
  ),
  "/mis-trabajos?chatServiceId=42",
);
assert.equal(calls[0]?.url, "https://app.example/api/services/42");
assert.equal(calls[0]?.authorization, "Bearer session-token");

assert.equal(
  await resolveAssignedServicePushPath(
    { type: "service_completed", relatedId: 42 },
    {
      fetcher: async () => new Response(JSON.stringify({
        status: "completed",
        freeCancelUntil: deadline,
      }), { status: 200 }),
      nowMs: deadline,
    },
  ),
  "/",
);

let unrelatedFetches = 0;
assert.equal(
  await resolveAssignedServicePushPath(
    { type: "kyc_approved", relatedId: 42 },
    { fetcher: async () => { unrelatedFetches++; throw new Error("unexpected request"); } },
  ),
  null,
);
assert.equal(unrelatedFetches, 0);

assert.equal(
  await resolveAssignedServicePushPath(
    { type: "new_message", relatedId: 42 },
    { fetcher: async () => new Response("{}", { status: 404 }) },
  ),
  null,
);

console.log("Push notification routing checks passed");
