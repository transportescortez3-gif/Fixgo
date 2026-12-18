import assert from "node:assert/strict";
import { getServiceRequestPermissionCardIssue } from "./service-request-permission-card-state";

const permissionsAllowed = {
  notificationsEnabled: true,
  serviceAlertChannelImportance: 4,
};

function getIssue(overrides: Partial<Parameters<typeof getServiceRequestPermissionCardIssue>[0]> = {}) {
  return getServiceRequestPermissionCardIssue({
    checkFailed: false,
    status: permissionsAllowed,
    currentUserId: 42,
    pushRegistration: { userId: 42, state: "pending" },
    ...overrides,
  });
}

assert.equal(getIssue(), null, "pending registration should not show a warning");
assert.equal(
  getIssue({ pushRegistration: { userId: null, state: "pending" } }),
  null,
  "an unknown registration should not show a warning",
);
assert.equal(
  getIssue({ pushRegistration: { userId: 42, state: "registered" } }),
  null,
  "successful registration should not show a warning",
);
assert.equal(
  getIssue({ pushRegistration: { userId: 42, state: "failed" } }),
  "registration-failed",
  "a confirmed failure for this user should show a warning",
);
assert.equal(
  getIssue({ pushRegistration: { userId: 7, state: "failed" } }),
  null,
  "a failure from another user should not show a warning",
);
assert.equal(
  getIssue({
    currentUserId: undefined,
    pushRegistration: { userId: 42, state: "failed" },
  }),
  null,
  "a failure should not show until the current user is known",
);
assert.equal(
  getIssue({
    status: { notificationsEnabled: false, serviceAlertChannelImportance: 4 },
  }),
  "notifications-blocked",
  "blocked notifications should remain visible",
);
assert.equal(
  getIssue({
    status: { notificationsEnabled: true, serviceAlertChannelImportance: 0 },
  }),
  "notifications-blocked",
  "a disabled service channel should remain visible",
);
assert.equal(
  getIssue({
    status: { notificationsEnabled: true, serviceAlertChannelImportance: 3 },
  }),
  "priority-insufficient",
  "a low-priority channel should remain visible while registration is pending",
);
assert.equal(
  getIssue({
    status: { notificationsEnabled: true, serviceAlertChannelImportance: 3 },
    pushRegistration: { userId: 42, state: "failed" },
  }),
  "priority-insufficient",
  "channel priority should be diagnosed before a simultaneous registration failure",
);
assert.equal(
  getIssue({ checkFailed: true, status: null }),
  "permission-check-failed",
  "a failed Android permission check should remain visible",
);
assert.equal(
  getIssue({ status: null }),
  null,
  "an unfinished permission check should not show a card",
);

console.log("service-request-permission-card-state: startup and failure states passed");
