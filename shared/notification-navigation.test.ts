import assert from "node:assert/strict";
import {
  canAutoOpenServiceChatFromNotification,
  FREE_CANCEL_EXPIRED_NOTIFICATION_TYPE,
  getServiceNotificationPath,
} from "./notification-navigation";

assert.equal(
  getServiceNotificationPath(FREE_CANCEL_EXPIRED_NOTIFICATION_TYPE, 42),
  "/services/42?openChat=1",
  "the grace-period push carries a chat-opening intent",
);
assert.equal(
  getServiceNotificationPath(FREE_CANCEL_EXPIRED_NOTIFICATION_TYPE, 42, "in_progress"),
  "/services/42?openChat=1",
  "active assigned work can open its chat",
);
assert.equal(
  getServiceNotificationPath(FREE_CANCEL_EXPIRED_NOTIFICATION_TYPE, 42, "completed"),
  "/services/42",
  "closed work falls back to its detail without opening chat",
);
assert.equal(
  getServiceNotificationPath("service_accepted", 42, "in_progress"),
  "/services/42",
  "generic accepted notifications keep their existing destination",
);
assert.equal(getServiceNotificationPath(FREE_CANCEL_EXPIRED_NOTIFICATION_TYPE, "bad/id"), null);
assert.equal(getServiceNotificationPath(FREE_CANCEL_EXPIRED_NOTIFICATION_TYPE, 0), null);

assert.equal(canAutoOpenServiceChatFromNotification("in_progress", true), true);
assert.equal(canAutoOpenServiceChatFromNotification("accepted", true), true);
assert.equal(canAutoOpenServiceChatFromNotification("completed", true), false);
assert.equal(canAutoOpenServiceChatFromNotification("in_progress", false), false);

console.log("Grace-period notification navigation checks passed");
