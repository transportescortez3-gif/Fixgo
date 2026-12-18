export type AgreementGoogleMapsAction = {
  key: "service" | "pickup" | "delivery";
  label: string;
  ariaLabel: string;
  url: string;
};

export type AgreementWazeAction = {
  key: "service" | "pickup" | "delivery";
  label: string;
  ariaLabel: string;
  url: string;
};

type AgreementGoogleMapsInput = {
  isFreightService?: boolean;
  originAddress?: string | null;
  destinationAddress?: string | null;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  freightStage?: "pickup" | "delivery";
  isMe: boolean;
  freeCancelActive: boolean;
  addressHidden: boolean;
};

function mapsDirectionsUrl(destination: string): string {
  const params = new URLSearchParams({
    api: "1",
    destination,
    travelmode: "driving",
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

function wazeDirectionsUrl(destination: string): string {
  return `https://waze.com/ul?q=${encodeURIComponent(destination)}&navigate=yes`;
}

function trimAddress(address?: string | null): string {
  return typeof address === "string" ? address.trim() : "";
}

export function getAgreementGoogleMapsActions(
  input: AgreementGoogleMapsInput,
): AgreementGoogleMapsAction[] {
  if (input.isMe || input.freeCancelActive || input.addressHidden) return [];

  const originAddress = trimAddress(input.originAddress);
  const destinationAddress = trimAddress(input.destinationAddress);
  const isFreight = input.isFreightService || !!originAddress || !!destinationAddress;

  if (isFreight) {
    const actions = [
      ...(originAddress
        ? [{
            key: "pickup" as const,
            label: "Ir a recoger",
            ariaLabel: "Ir a recogida en Google Maps",
            url: mapsDirectionsUrl(originAddress),
          }]
        : []),
      ...(destinationAddress
        ? [{
            key: "delivery" as const,
            label: "Ir a entregar",
            ariaLabel: "Ir a entrega en Google Maps",
            url: mapsDirectionsUrl(destinationAddress),
          }]
        : []),
    ];
    return input.freightStage
      ? actions.filter((action) => action.key === input.freightStage)
      : actions;
  }

  const hasCoords = typeof input.lat === "number" && typeof input.lng === "number";
  const address = trimAddress(input.address);
  const destination = hasCoords ? `${input.lat},${input.lng}` : address;
  return destination
    ? [{
        key: "service",
        label: "Google Maps",
        ariaLabel: "Abrir dirección en Google Maps",
        url: mapsDirectionsUrl(destination),
      }]
    : [];
}

export function getAgreementWazeActions(
  input: AgreementGoogleMapsInput,
): AgreementWazeAction[] {
  if (input.isMe || input.freeCancelActive || input.addressHidden) return [];

  const originAddress = trimAddress(input.originAddress);
  const destinationAddress = trimAddress(input.destinationAddress);
  const isFreight = input.isFreightService || !!originAddress || !!destinationAddress;

  if (isFreight) {
    const actions = [
      ...(originAddress
        ? [{
            key: "pickup" as const,
            label: "Waze recogida",
            ariaLabel: "Ir a recogida en Waze",
            url: wazeDirectionsUrl(originAddress),
          }]
        : []),
      ...(destinationAddress
        ? [{
            key: "delivery" as const,
            label: "Waze entrega",
            ariaLabel: "Ir a entrega en Waze",
            url: wazeDirectionsUrl(destinationAddress),
          }]
        : []),
    ];
    return input.freightStage
      ? actions.filter((action) => action.key === input.freightStage)
      : actions;
  }

  const hasCoords = typeof input.lat === "number" && typeof input.lng === "number";
  const address = trimAddress(input.address);
  const destination = hasCoords ? `${input.lat},${input.lng}` : address;

  return destination
    ? [{
        key: "service",
        label: "Waze",
        ariaLabel: "Abrir dirección en Waze",
        url: hasCoords
          ? `https://waze.com/ul?ll=${destination}&navigate=yes`
          : wazeDirectionsUrl(destination),
      }]
    : [];
}
