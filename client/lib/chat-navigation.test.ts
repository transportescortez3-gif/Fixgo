import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { closeChatAndNavigate } from "./chat-navigation";

function expectNavigation(destination: string) {
  const calls: string[] = [];
  closeChatAndNavigate(
    destination,
    (open) => calls.push(`chat:${open ? "open" : "closed"}`),
    (path) => calls.push(`route:${path}`),
  );
  assert.deepEqual(calls, ["chat:closed", `route:${destination}`]);
}

expectNavigation("/mis-trabajos");
expectNavigation("/mis-trabajos?securitySelfieServiceId=42");

const chatSource = readFileSync(
  new URL("../components/proposal-chat-sheet.tsx", import.meta.url),
  "utf8",
);
const jobsLinks = [...chatSource.matchAll(/<Link\b[\s\S]*?href="\/mis-trabajos"[\s\S]*?>/g)];
assert.equal(jobsLinks.length, 3, "all chat links to Mis Trabajos must be covered");
assert.equal(
  (chatSource.match(/navigateToMisTrabajos\(\);/g) ?? []).length,
  3,
  "each jobs link must close the chat before navigating",
);
assert.equal(
  (chatSource.match(/navigateToMisTrabajos\(`\/mis-trabajos\?securitySelfieServiceId=\$\{serviceId\}`\)/g) ?? []).length,
  2,
  "both security-selfie destinations must preserve their service ID",
);

console.log("Chat navigation closes the sheet and preserves the Mis Trabajos destinations");
