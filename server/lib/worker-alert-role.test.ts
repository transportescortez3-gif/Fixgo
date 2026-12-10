import assert from "node:assert/strict";
import { resolveWorkerAlertMode } from "./worker-alert-role";

assert.equal(resolveWorkerAlertMode("worker", "client", false), true, "switched client account stays eligible offline");
assert.equal(resolveWorkerAlertMode("client", "client", true), false, "stale socket cannot override an explicit client mode");
assert.equal(resolveWorkerAlertMode("worker", "worker", false), true, "worker remains eligible without a socket");
assert.equal(resolveWorkerAlertMode(null, "client", false), false, "legacy client defaults to its base role until selected");
assert.equal(resolveWorkerAlertMode(null, "client", true), true, "legacy active worker socket remains eligible");
console.log("worker-alert-role: saved mode and offline eligibility passed");
