import assert from "node:assert/strict";
import {
  getAgreementGoogleMapsActions,
  getAgreementWazeActions,
} from "./agreement-google-maps";

const addresses = {
  origin: "Calle Álamo 123, Depto. 4B & acceso norte",
  destination: "Av. Ñuble 456, Local #2",
};

const visibleFreight = {
  isFreightService: true,
  originAddress: addresses.origin,
  destinationAddress: addresses.destination,
  address: `Origen: ${addresses.origin} · Destino: ${addresses.destination}`,
  isMe: false,
  freeCancelActive: false,
  addressHidden: false,
};

const freightActions = getAgreementGoogleMapsActions(visibleFreight);
assert.deepEqual(freightActions.map((action) => action.key), ["pickup", "delivery"]);
assert.deepEqual(freightActions.map((action) => new URL(action.url).searchParams.get("destination")), [
  addresses.origin,
  addresses.destination,
]);
assert.equal(freightActions[0].url.includes(addresses.destination), false);
assert.equal(freightActions[1].url.includes(addresses.origin), false);
assert.equal(new URL(freightActions[0].url).searchParams.get("api"), "1");
assert.equal(new URL(freightActions[1].url).searchParams.get("travelmode"), "driving");
assert.deepEqual(
  getAgreementGoogleMapsActions({ ...visibleFreight, freightStage: "pickup" }).map((action) => action.key),
  ["pickup"],
  "only pickup navigation appears before a valid arrival",
);
assert.deepEqual(
  getAgreementGoogleMapsActions({ ...visibleFreight, freightStage: "delivery" }).map((action) => action.key),
  ["delivery"],
  "delivery navigation appears only after the arrival stage",
);

const partialFreightActions = getAgreementGoogleMapsActions({
  ...visibleFreight,
  originAddress: " ",
});
assert.deepEqual(partialFreightActions.map((action) => action.key), ["delivery"]);
assert.equal(
  new URL(partialFreightActions[0].url).searchParams.get("destination"),
  addresses.destination,
);

assert.deepEqual(
  getAgreementGoogleMapsActions({
    ...visibleFreight,
    originAddress: null,
    destinationAddress: null,
  }),
  [],
  "freight navigation must not fall back to the combined service address",
);

const wazeFreightActions = getAgreementWazeActions(visibleFreight);
assert.deepEqual(wazeFreightActions.map((action) => action.key), ["pickup", "delivery"]);
assert.deepEqual(wazeFreightActions.map((action) => new URL(action.url).searchParams.get("q")), [
  addresses.origin,
  addresses.destination,
]);
assert.equal(wazeFreightActions[0].url.includes(addresses.destination), false);
assert.equal(wazeFreightActions[1].url.includes(addresses.origin), false);
assert.deepEqual(wazeFreightActions.map((action) => action.ariaLabel), [
  "Ir a recogida en Waze",
  "Ir a entrega en Waze",
]);
assert.deepEqual(
  getAgreementWazeActions({ ...visibleFreight, freightStage: "pickup" }).map((action) => action.key),
  ["pickup"],
);
assert.deepEqual(
  getAgreementWazeActions({ ...visibleFreight, freightStage: "delivery" }).map((action) => action.key),
  ["delivery"],
);

const partialWazeFreightActions = getAgreementWazeActions({
  ...visibleFreight,
  destinationAddress: " ",
});
assert.deepEqual(partialWazeFreightActions.map((action) => action.key), ["pickup"]);
assert.equal(
  new URL(partialWazeFreightActions[0].url).searchParams.get("q"),
  addresses.origin,
);
assert.deepEqual(
  getAgreementWazeActions({
    ...visibleFreight,
    originAddress: null,
    destinationAddress: null,
  }),
  [],
  "freight Waze navigation must not fall back to the combined service address",
);

const standardAddressActions = getAgreementGoogleMapsActions({
  isFreightService: false,
  address: "Pasaje Los Olmos 8, Santiago",
  isMe: false,
  freeCancelActive: false,
  addressHidden: false,
});
assert.equal(standardAddressActions.length, 1);
assert.equal(standardAddressActions[0].key, "service");
assert.equal(
  new URL(standardAddressActions[0].url).searchParams.get("destination"),
  "Pasaje Los Olmos 8, Santiago",
);

const coordinateActions = getAgreementGoogleMapsActions({
  address: "Ignored street",
  lat: -33.456,
  lng: -70.654,
  isMe: false,
  freeCancelActive: false,
  addressHidden: false,
});
assert.equal(
  new URL(coordinateActions[0].url).searchParams.get("destination"),
  "-33.456,-70.654",
);

const standardWazeAddressActions = getAgreementWazeActions({
  isFreightService: false,
  address: "Pasaje Los Olmos 8, Santiago",
  isMe: false,
  freeCancelActive: false,
  addressHidden: false,
});
assert.equal(standardWazeAddressActions.length, 1);
assert.equal(standardWazeAddressActions[0].key, "service");
assert.equal(
  new URL(standardWazeAddressActions[0].url).searchParams.get("q"),
  "Pasaje Los Olmos 8, Santiago",
);

const standardWazeCoordinateActions = getAgreementWazeActions({
  address: "Ignored street",
  lat: -33.456,
  lng: -70.654,
  isMe: false,
  freeCancelActive: false,
  addressHidden: false,
});
assert.equal(standardWazeCoordinateActions[0].url, "https://waze.com/ul?ll=-33.456,-70.654&navigate=yes");

for (const gate of [
  { isMe: true, freeCancelActive: false, addressHidden: false },
  { isMe: false, freeCancelActive: true, addressHidden: false },
  { isMe: false, freeCancelActive: false, addressHidden: true },
]) {
  assert.deepEqual(
    getAgreementGoogleMapsActions({ ...visibleFreight, ...gate }),
    [],
    "freight navigation must remain hidden while an access gate applies",
  );
  assert.deepEqual(
    getAgreementWazeActions({ ...visibleFreight, ...gate }),
    [],
    "freight Waze navigation must remain hidden while an access gate applies",
  );
}

console.log("Agreement map actions keep freight addresses separate and gated");
