import assert from "node:assert/strict";
import { canConfirmFreightOrigin } from "./freight-origin-confirmation";

const eligible = {
  service: {
    status: "accepted",
    clientId: 12,
    workerId: 24,
    lat: null,
    lng: null,
    workerArrivedAt: null,
  },
  categoryPlatform: "fletes",
  userId: 12,
  userRole: "client",
};

assert.equal(canConfirmFreightOrigin(eligible), true);
assert.equal(canConfirmFreightOrigin({ ...eligible, userRole: "worker" }), false);
assert.equal(canConfirmFreightOrigin({ ...eligible, userId: 99 }), false);
assert.equal(canConfirmFreightOrigin({ ...eligible, categoryPlatform: "expertos" }), false);
assert.equal(canConfirmFreightOrigin({ ...eligible, service: { ...eligible.service, status: "completed" } }), false);
assert.equal(canConfirmFreightOrigin({ ...eligible, service: { ...eligible.service, workerId: null } }), false);
assert.equal(canConfirmFreightOrigin({ ...eligible, service: { ...eligible.service, lat: -33.4 } }), false);
assert.equal(canConfirmFreightOrigin({ ...eligible, service: { ...eligible.service, lng: -70.6 } }), false);
assert.equal(canConfirmFreightOrigin({
  ...eligible,
  service: { ...eligible.service, workerArrivedAt: new Date() },
}), false);

console.log("Freight pickup confirmation authorization checks passed");
