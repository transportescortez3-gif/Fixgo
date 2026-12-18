import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const serviceDetail = readFileSync(new URL("../pages/services/detail.tsx", import.meta.url), "utf8");
const profile = readFileSync(new URL("../pages/profile.tsx", import.meta.url), "utf8");
const checkout = readFileSync(new URL("../pages/checkout.tsx", import.meta.url), "utf8");
const myJobs = readFileSync(new URL("../pages/mis-trabajos.tsx", import.meta.url), "utf8");
const workerHome = readFileSync(new URL("../components/worker-home.tsx", import.meta.url), "utf8");
const activeServiceCard = readFileSync(new URL("../components/active-service-quick-card.tsx", import.meta.url), "utf8");
const layout = readFileSync(new URL("../components/layout.tsx", import.meta.url), "utf8");
const keyboardViewport = readFileSync(new URL("../hooks/use-keyboard-viewport.ts", import.meta.url), "utf8");
const globalStyles = readFileSync(new URL("../index.css", import.meta.url), "utf8");

assert.match(
  serviceDetail,
  /w-full min-w-0 max-w-full px-4[\s\S]*?<div className="grid min-w-0 max-w-full md:grid-cols-3/,
  "the service page and its responsive columns must be width-constrained",
);
assert.match(
  serviceDetail,
  /w-full min-w-0 max-w-full gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain/,
  "the photo gallery must contain its horizontal scrolling within its own width",
);
assert.doesNotMatch(
  serviceDetail.slice(serviceDetail.indexOf("return (")),
  /px-4 sm:px-6 lg:px-8 py-4 pb-24 md:pb-8 w-full space-y-4 overflow-x-hidden/,
  "the page must not hide overflow as a substitute for constraining its content",
);
assert.match(
  profile,
  /container w-full min-w-0 max-w-full[\s\S]*?md:col-span-2[\s\S]*?Card className="w-full min-w-0 max-w-full overflow-hidden"/,
  "profile cards must stay inside a constrained responsive column",
);
assert.match(
  profile,
  /max-w-full flex-wrap items-center gap-2 whitespace-normal[\s\S]*?Cambiar a Experto/,
  "the role-switch action must wrap instead of extending beyond the screen",
);
assert.match(
  profile,
  /className="w-full font-bold text-white sm:w-auto fixgo-gradient"/,
  "the profile category action must fit the mobile card width",
);
assert.match(
  checkout,
  /flex min-w-0 max-w-full gap-2[\s\S]*?w-full min-w-0 flex-1[\s\S]*?shrink-0 whitespace-nowrap/,
  "the coupon input must shrink enough to keep the Apply button visible",
);

assert.match(
  serviceDetail,
  /<h1 className="[^"]*\[overflow-wrap:anywhere\][^"]*">\{service\.title\}<\/h1>/,
  "the service detail title must wrap even when it contains no spaces",
);
assert.match(
  serviceDetail,
  /className="min-w-0 max-w-full \[overflow-wrap:anywhere\] whitespace-pre-wrap text-sm font-medium leading-snug">\{service\.description\}<\/p>/,
  "the worker service summary must display its full wrapped description",
);
assert.match(
  myJobs,
  /<span className="min-w-0 \[overflow-wrap:anywhere\] font-semibold text-sm text-foreground">\{service\.title\}<\/span>/,
  "client job cards must wrap full titles instead of truncating them",
);
assert.match(
  myJobs,
  /<p className="min-w-0 \[overflow-wrap:anywhere\] whitespace-pre-wrap text-xs text-muted-foreground mt-0\.5">\{service\.description\}<\/p>/,
  "client job cards must show full descriptions, including continuous text",
);
assert.match(
  myJobs,
  /<span className="min-w-0 \[overflow-wrap:anywhere\] font-semibold text-sm text-foreground">\{svc\.title\}<\/span>/,
  "worker job cards must wrap full titles instead of truncating them",
);
assert.match(
  myJobs,
  /<p className="min-w-0 \[overflow-wrap:anywhere\] whitespace-pre-wrap text-xs text-muted-foreground mt-0\.5">\{svc\.description\}<\/p>/,
  "worker job cards must show full descriptions, including continuous text",
);
assert.match(
  activeServiceCard,
  /<p className="min-w-0 \[overflow-wrap:anywhere\] font-bold text-sm text-foreground">\{service\.title\}<\/p>/,
  "the active job card title must wrap without being clipped",
);
assert.match(
  activeServiceCard,
  /<p className="min-w-0 \[overflow-wrap:anywhere\] whitespace-pre-wrap text-xs text-muted-foreground mt-1">\{service\.description\}<\/p>/,
  "the active job card must display its full description",
);
assert.match(
  activeServiceCard,
  /className="mt-3 inline-flex w-full items-center justify-center[^"]*"\s*>[\s\S]*?Ir a Mis Trabajos/,
  "the Mis Trabajos action must keep its full width instead of squeezing the job text",
);
assert.match(
  workerHome,
  /<p className="min-w-0 \[overflow-wrap:anywhere\] text-base font-black text-foreground leading-tight">\{service\.title\}<\/p>/,
  "available-job cards on the map must wrap long titles",
);
assert.match(
  layout,
  /<p className="min-w-0 \[overflow-wrap:anywhere\] font-semibold text-foreground text-sm leading-snug">\{newJobAlert\.title\}<\/p>/,
  "new-job alerts must wrap long titles instead of overflowing",
);
assert.match(
  layout,
  /style=\{\{ height: "var\(--app-visible-height, 100dvh\)" \}\}/,
  "the app shell must match the real visible viewport height",
);
assert.match(
  layout,
  /className="min-h-0 min-w-0 w-full max-w-full flex-1 flex flex-col overflow-x-clip overflow-y-auto overscroll-contain"/,
  "main content must keep its own contained scroll area",
);
assert.match(
  layout,
  /<nav className="relative z-50 shrink-0[^"]*safe-area-bottom"/,
  "the bottom navigation must remain in the app shell flow above the keyboard",
);
assert.doesNotMatch(
  layout,
  /<nav className="fixed bottom-0/,
  "the bottom navigation must not be fixed behind an overlay keyboard",
);
assert.match(
  globalStyles,
  /html\.keyboard-open body\s*\{[^}]*overflow:\s*hidden/s,
  "the document background must not scroll while the keyboard is open",
);
assert.match(
  keyboardViewport,
  /findScrollableAncestor[\s\S]*?scrollContainer\.scrollTop/,
  "focused controls must be brought into view through their own scroller",
);
assert.doesNotMatch(
  keyboardViewport,
  /window\.scroll(?:To|By)\(/,
  "focused controls must not move the document background",
);
assert.match(
  keyboardViewport,
  /restoreScrollPositions[\s\S]*?container\.scrollTop = scrollTop/,
  "closing the keyboard must restore the previous position when the user did not scroll manually",
);

console.log("Mobile layout containment checks passed");
