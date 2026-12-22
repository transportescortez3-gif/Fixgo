import assert from "node:assert/strict";
import {
  canAutoOpenServiceChatFromNotification,
  getAssignedServiceNotificationPath,
  getDeferredServiceNotificationLink,
  FREE_CANCEL_EXPIRED_NOTIFICATION_TYPE,
  getServiceNotificationPath,
} from "./notification-navigation";

assert.equal(
  getServiceNotificationPath(FREE_CANCEL_EXPIRED_NOTIFICATION_TYPE, 42),
  "/?focusServiceId=42",
  "the grace-period push opens Home focused on the service",
);
assert.equal(
  getServiceNotificationPath(FREE_CANCEL_EXPIRED_NOTIFICATION_TYPE, 42, "in_progress"),
  "/?focusServiceId=42",
  "active work stays focused on Home without opening chat",
);
assert.equal(
  getServiceNotificationPath(FREE_CANCEL_EXPIRED_NOTIFICATION_TYPE, 42, "completed"),
  "/?focusServiceId=42",
  "closed work still returns to Home without opening an unrelated chat",
);
assert.equal(
  getServiceNotificationPath("service_accepted", 42, "in_progress"),
  "/services/42?openChat=1",
  "accepted work opens its active chat",
);
assert.equal(
  getServiceNotificationPath("proposal_accepted", 42, "accepted"),
  "/services/42?openChat=1",
  "selection notifications open the assigned chat",
);
assert.equal(
  getServiceNotificationPath("proposal_accepted", 42),
  "/services/42?openChat=1",
  "push links request a chat and let the service page validate its status",
);
assert.equal(
  getServiceNotificationPath("new_message", 42, "in_progress"),
  "/services/42?openChat=1",
  "message notifications open the conversation",
);
assert.equal(
  getServiceNotificationPath("worker_arrived", 42, "in_progress"),
  "/services/42?openChat=1",
  "arrival notifications open the conversation",
);
assert.equal(
  getServiceNotificationPath("service_request", 42, "pending"),
  "/services/42",
  "unassigned requests keep opening their detail",
);
assert.equal(
  getServiceNotificationPath("service_request", 42, "in_progress"),
  "/services/42?openChat=1",
  "an old request alert can open chat if the assigned participant taps it",
);
assert.equal(
  getServiceNotificationPath("service_cancelled", 42, "in_progress"),
  "/services/42",
  "closure notifications keep their detail destination",
);
assert.equal(
  getServiceNotificationPath("service_completed", 42, "in_progress"),
  "/services/42",
  "completed notifications never gain a chat intent",
);
assert.equal(
  getServiceNotificationPath("payment", 42, "in_progress"),
  "/services/42",
  "payment notifications do not gain a chat intent",
);
assert.equal(getServiceNotificationPath(FREE_CANCEL_EXPIRED_NOTIFICATION_TYPE, "bad/id"), null);
assert.equal(getServiceNotificationPath(FREE_CANCEL_EXPIRED_NOTIFICATION_TYPE, 0), null);
assert.equal(getServiceNotificationPath("proposal_accepted", "bad/id"), null);
assert.equal(getServiceNotificationPath("proposal_accepted", "9007199254740992"), null);

const agreementStart = 1_800_000_000_000;
const agreementDeadline = agreementStart + 10 * 60 * 1000;
assert.equal(
  getAssignedServiceNotificationPath(42, "in_progress", null, agreementStart),
  "/mis-trabajos?chatServiceId=42",
  "an assigned job opens the chat before the agreement starts the timer",
);
assert.equal(
  getAssignedServiceNotificationPath(42, "in_progress", agreementDeadline, agreementDeadline - 1),
  "/mis-trabajos?chatServiceId=42",
  "notifications tapped during the ten-minute grace period open the chat",
);
assert.equal(
  getAssignedServiceNotificationPath(42, "in_progress", agreementDeadline, agreementDeadline),
  "/",
  "the route changes to Home exactly when the grace period expires",
);
assert.equal(
  getAssignedServiceNotificationPath(42, "completed", agreementDeadline, agreementDeadline + 1),
  "/",
  "a delayed notification opens Home after its service deadline",
);
assert.equal(
  getAssignedServiceNotificationPath(42, "cancelled", null, agreementStart, 91),
  "/mis-trabajos?chatServiceId=42",
  "notifications for an assigned service still open its chat before the deadline",
);
assert.equal(
  getAssignedServiceNotificationPath(42, "pending", null, agreementStart),
  null,
  "unassigned requests keep their existing notification destination",
);
assert.equal(
  getAssignedServiceNotificationPath(42, "in_progress", "invalid-date", agreementStart),
  null,
  "an invalid deadline keeps the existing safe fallback",
);
assert.equal(
  getAssignedServiceNotificationPath("bad/id", "in_progress", null, agreementStart),
  null,
);
assert.equal(
  getDeferredServiceNotificationLink("new_message", 42, "/services/42?openChat=1"),
  "/?pushType=new_message&pushRelatedId=42&pushFallback=%2Fservices%2F42%3FopenChat%3D1",
);
assert.equal(getDeferredServiceNotificationLink("kyc_approved", 42, "/notifications"), null);

assert.equal(canAutoOpenServiceChatFromNotification("in_progress", true), true);
assert.equal(canAutoOpenServiceChatFromNotification("accepted", true), true);
assert.equal(canAutoOpenServiceChatFromNotification("completed", true), false);
assert.equal(canAutoOpenServiceChatFromNotification("in_progress", false), false);

console.log("Service notification navigation checks passed");
