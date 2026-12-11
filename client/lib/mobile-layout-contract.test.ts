import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const serviceDetail = readFileSync(new URL("../pages/services/detail.tsx", import.meta.url), "utf8");
const profile = readFileSync(new URL("../pages/profile.tsx", import.meta.url), "utf8");
const checkout = readFileSync(new URL("../pages/checkout.tsx", import.meta.url), "utf8");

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

console.log("Mobile layout containment checks passed");
