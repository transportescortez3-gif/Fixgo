import assert from "node:assert/strict";
import { getValidFreightOriginCoordinates } from "./freight-origin-coordinates";

assert.deepEqual(
  getValidFreightOriginCoordinates({ lat: -33.4489, lng: -70.6693 }),
  { lat: -33.4489, lng: -70.6693 },
);
assert.equal(getValidFreightOriginCoordinates(null), null);
assert.equal(getValidFreightOriginCoordinates({ lat: Number.NaN, lng: 0 }), null);
assert.equal(getValidFreightOriginCoordinates({ lat: 91, lng: 0 }), null);
assert.equal(getValidFreightOriginCoordinates({ lat: 0, lng: 181 }), null);

console.log("Freight pickup coordinates validation passed");
