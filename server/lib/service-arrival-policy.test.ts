import assert from "node:assert/strict";
import {
  ARRIVAL_MAX_ACCURACY_METERS,
  ARRIVAL_MAX_FIX_AGE_MS,
  ARRIVAL_RADIUS_METERS,
  evaluateArrivalGate,
  evaluateWorkerCompletion,
  evaluateWorkStart,
} from "../../shared/service-arrival-policy";

const now = Date.parse("2026-11-21T12:00:00.000Z");
const destinationLat = -33.45;
const destinationLng = -70.66;
const deadline = now - 1;
const near = { lat: destinationLat, lng: destinationLng, accuracy: 8, timestamp: now };
const base = { now, freeCancelUntil: deadline, destinationLat, destinationLng, location: near };

assert.deepEqual(evaluateArrivalGate({ ...base, freeCancelUntil: now + 1 }), {
  allowed: false, reason: "waiting",
});
assert.deepEqual(evaluateArrivalGate({ ...base, freeCancelUntil: null }), {
  allowed: false, reason: "missing_deadline",
});
assert.deepEqual(evaluateArrivalGate({ ...base, destinationLat: null }), {
  allowed: false, reason: "missing_destination",
});
assert.deepEqual(evaluateArrivalGate({ ...base, location: null }), {
  allowed: false, reason: "missing_location",
});
assert.deepEqual(evaluateArrivalGate({ ...base, location: { ...near, timestamp: now - ARRIVAL_MAX_FIX_AGE_MS - 1 } }), {
  allowed: false, reason: "stale_location",
});
assert.deepEqual(evaluateArrivalGate({ ...base, location: { ...near, accuracy: ARRIVAL_MAX_ACCURACY_METERS + 0.01 } }), {
  allowed: false, reason: "inaccurate_location",
});
const outsideRadius = evaluateArrivalGate({ ...base, location: { ...near, lat: 0, lng: 0 } });
assert.equal(outsideRadius.allowed, false);
if (!outsideRadius.allowed) assert.equal(outsideRadius.reason, "outside_radius");
const futureFix = evaluateArrivalGate({ ...base, location: { ...near, timestamp: now + 10_000 } });
assert.equal(futureFix.allowed, false);
if (!futureFix.allowed) assert.equal(futureFix.reason, "stale_location");
assert.deepEqual(evaluateArrivalGate(base), { allowed: true, distanceMeters: 0 });

const exactRadiusLat = destinationLat + ARRIVAL_RADIUS_METERS / 111_195;
assert.equal(evaluateArrivalGate({ ...base, location: { ...near, lat: exactRadiusLat } }).allowed, true);
assert.equal(evaluateArrivalGate({ ...base, location: { ...near, lat: destinationLat + (ARRIVAL_RADIUS_METERS + 2) / 111_195 } }).allowed, false);
const invalidFix = evaluateArrivalGate({ ...base, location: { ...near, lat: 91 } });
assert.equal(invalidFix.allowed, false);
if (!invalidFix.allowed) assert.equal(invalidFix.reason, "missing_location");

assert.deepEqual(evaluateWorkStart({ now, freeCancelUntil: now + 1, workerArrivedAt: now }), {
  allowed: false, reason: "waiting",
});
assert.deepEqual(evaluateWorkStart({ now, freeCancelUntil: null, workerArrivedAt: now }), {
  allowed: false, reason: "missing_deadline",
});
assert.deepEqual(evaluateWorkStart({ now, freeCancelUntil: now - 1, workerArrivedAt: null }), {
  allowed: false, reason: "missing_arrival",
});
assert.deepEqual(evaluateWorkStart({ now, freeCancelUntil: now - 1, workerArrivedAt: now - 2 }), {
  allowed: false, reason: "arrival_too_early",
});
assert.deepEqual(evaluateWorkStart({ now, freeCancelUntil: now - 1, workerArrivedAt: now }), { allowed: true });

assert.deepEqual(evaluateWorkerCompletion({
  now, freeCancelUntil: now - 1, workerArrivedAt: now, workStartedAt: null,
}), { allowed: false, reason: "missing_start" });
assert.deepEqual(evaluateWorkerCompletion({
  now, freeCancelUntil: now - 1, workerArrivedAt: null, workStartedAt: now,
}), { allowed: false, reason: "missing_arrival" });
assert.deepEqual(evaluateWorkerCompletion({
  now, freeCancelUntil: now - 1, workerArrivedAt: now - 1, workStartedAt: now,
}), { allowed: true });
console.log("Service arrival, work-start and worker-completion policy tests passed");
