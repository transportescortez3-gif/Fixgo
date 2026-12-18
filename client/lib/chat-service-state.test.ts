import assert from "node:assert/strict";
import {
  applyChatProposalRejectionEvent,
  applyChatServiceStatusEvent,
  createChatServiceLiveState,
  isServiceCancellationMessage,
  reconcileCancelledServiceIds,
  reconcileChatServiceWithServer,
  resolveChatServiceStatus,
  shouldShowServiceMessage,
} from "./chat-service-state";

const initial = createChatServiceLiveState(42);
const cancelled = applyChatServiceStatusEvent(
  initial,
  42,
  { serviceId: 42, status: "cancelled" },
  100,
);

const accepted = applyChatServiceStatusEvent(
  cancelled,
  42,
  { serviceId: 42, status: "in_progress", freeCancelUntil: "2026-12-17T12:00:00Z" },
  200,
);
assert.equal(accepted.status, "in_progress", "an active event replaces a stale cancellation");
assert.equal(accepted.freeCancelUntil, "2026-12-17T12:00:00Z");

const unrelated = applyChatServiceStatusEvent(
  accepted,
  42,
  { serviceId: 99, status: "cancelled" },
  300,
);
assert.equal(unrelated, accepted, "events from another service are ignored");

const staleFetch = reconcileChatServiceWithServer(
  cancelled,
  42,
  { status: "cancelled" },
  99,
);
assert.equal(staleFetch.status, "cancelled", "an older request cannot overwrite a newer event");

const freshFetch = reconcileChatServiceWithServer(
  cancelled,
  42,
  { status: "in_progress" },
  101,
);
assert.equal(freshFetch.status, "in_progress", "a newer server response replaces a stale event");
assert.equal(
  resolveChatServiceStatus({
    state: cancelled,
    serviceId: 42,
    serverStatus: "in_progress",
    serverFetchedAt: 101,
    serverIsFresh: true,
    chatIsOpen: true,
    fallbackStatus: "cancelled",
  }),
  "in_progress",
  "a fresh active service status replaces a stale cancellation",
);
assert.equal(
  resolveChatServiceStatus({
    state: initial,
    serviceId: 42,
    serverStatus: "cancelled",
    serverFetchedAt: 99,
    serverIsFresh: false,
    chatIsOpen: true,
    fallbackStatus: "cancelled",
  }),
  null,
  "an unverified terminal prop is not shown as the current chat state",
);
assert.equal(
  resolveChatServiceStatus({
    state: accepted,
    serviceId: 42,
    serverStatus: "cancelled",
    serverFetchedAt: 99,
    serverIsFresh: false,
    chatIsOpen: true,
  }),
  "in_progress",
  "a newer live event wins while the server refresh is still pending",
);

const rejected = applyChatProposalRejectionEvent(accepted, 42, 42, 250);
assert.equal(rejected.rejected, true, "proposal rejection remains a separate read-only state");
assert.equal(
  applyChatProposalRejectionEvent(accepted, 42, 99, 250),
  accepted,
  "rejection events from another service are ignored",
);

const cancellationMessage = {
  messageType: "system",
  content: "⛔ El cliente canceló este servicio. La conversación quedó cerrada.",
};
assert.equal(isServiceCancellationMessage(cancellationMessage), true);
assert.equal(shouldShowServiceMessage(cancellationMessage, "in_progress"), false);
assert.equal(shouldShowServiceMessage(cancellationMessage, "cancelled"), true);
assert.equal(shouldShowServiceMessage(cancellationMessage, null), false);
assert.equal(
  isServiceCancellationMessage({ messageType: "system", content: "⛔ El cliente eligió a otro profesional." }),
  false,
  "a proposal rejection is not treated as a cancellation",
);

const retained = new Set([42, 43]);
const reconciled = reconcileCancelledServiceIds(retained, [
  { id: 42, status: "in_progress" },
  { id: 43, status: "cancelled" },
]);
assert.deepEqual([...reconciled], [43], "fresh service state clears only stale retained cancellations");
assert.deepEqual([...retained], [42, 43], "reconciliation does not mutate the existing set");

console.log("Chat service state reconciles events, server refreshes, and stale cancellation notices");
