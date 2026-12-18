import { useEffect, useState } from "react";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock3,
  MapPin,
  MessageCircle,
  Navigation,
  ShieldCheck,
} from "lucide-react";
import { useServiceArrivalGate } from "@/hooks/use-service-arrival-gate";
import { hasValidServiceArrival, type ArrivalLocation } from "../../shared/service-arrival-policy";
import { getAgreementGoogleMapsActions, getAgreementWazeActions } from "@/lib/agreement-google-maps";
import { openExternalUrl } from "@/lib/open-external-url";
import { AddressAutocomplete } from "@/components/address-autocomplete";
import { SelfieCaptureModal } from "@/components/selfie-capture-modal";

type ActiveServiceQuickCardProps = {
  service: any;
  counterpartName?: string | null;
  isWorker?: boolean;
  onChat: () => void;
  onArrive?: (location: ArrivalLocation) => void;
  arriving?: boolean;
  arrivalTrackingEnabled?: boolean;
  onStart?: () => void;
  starting?: boolean;
  onGoToJobs?: () => void;
  onSecuritySelfie?: (objectPath: string) => Promise<boolean>;
  onConfirmOrigin?: (coordinates: { lat: number; lng: number }) => Promise<boolean>;
};

/**
 * Resumen compacto del trabajo activo sobre el mapa.
 * Toda la tarjeta es un acceso rápido al chat; el botón solo hace explícita
 * la misma acción para que sea evidente en móvil.
 */
export default function ActiveServiceQuickCard({
  service,
  counterpartName,
  isWorker = false,
  onChat,
  onArrive,
  arriving = false,
  arrivalTrackingEnabled = true,
  onStart,
  starting = false,
  onGoToJobs,
  onSecuritySelfie,
  onConfirmOrigin,
}: ActiveServiceQuickCardProps) {
  const [now, setNow] = useState(Date.now());
  const [selfieOpen, setSelfieOpen] = useState(false);
  const [selfieSaving, setSelfieSaving] = useState(false);
  const [confirmOriginOpen, setConfirmOriginOpen] = useState(false);
  const [confirmOriginAddress, setConfirmOriginAddress] = useState("");
  const [confirmOriginCoordinates, setConfirmOriginCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  const [confirmOriginSaving, setConfirmOriginSaving] = useState(false);
  const workStarted = Boolean(service?.workStartedAt);
  const deadlineMs = service?.freeCancelUntil == null ? null : new Date(service.freeCancelUntil).getTime();
  const arrivedAtMs = service?.workerArrivedAt == null ? null : new Date(service.workerArrivedAt).getTime();
  const arrived = hasValidServiceArrival(deadlineMs, arrivedAtMs);
  const graceElapsed = deadlineMs !== null && now >= deadlineMs;
  const isFreight = service?.category?.platform === "fletes"
    || Boolean(service?.originAddress || service?.destinationAddress);
  const hasWorkerSelfie = Boolean(service?.workerSelfieUrl);
  const canNavigate = isWorker && graceElapsed && hasWorkerSelfie;
  const needsClientOriginConfirmation = service?.lat == null && service?.lng == null;
  const arrivalGate = useServiceArrivalGate(
    service ?? { id: 0 },
    Boolean(arrivalTrackingEnabled && service && onArrive && !workStarted && !arrived && ["accepted", "in_progress"].includes(service.status)),
  );
  useEffect(() => {
    if (deadlineMs === null || now >= deadlineMs) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(0, deadlineMs - Date.now()));
    return () => window.clearTimeout(timer);
  }, [deadlineMs, now]);
  useEffect(() => {
    setConfirmOriginAddress(service?.originAddress ?? "");
    setConfirmOriginCoordinates(null);
    setConfirmOriginOpen(false);
  }, [service?.id]);
  if (!service) return null;
  const autoStartAt = arrived
    ? new Date(new Date(service.workerArrivedAt).getTime() + 10 * 60_000)
    : null;
  const openCard = isWorker && workStarted ? (onGoToJobs ?? onChat) : onChat;
  const freightStage = arrived ? "delivery" : "pickup";
  const routeInput = {
    isFreightService: isFreight,
    originAddress: service.originAddress,
    destinationAddress: service.destinationAddress,
    address: service.address,
    lat: service.lat,
    lng: service.lng,
    isMe: false,
    freeCancelActive: !graceElapsed,
    addressHidden: !hasWorkerSelfie,
    freightStage: isFreight ? freightStage : undefined,
  } as const;
  const mapsActions = canNavigate ? getAgreementGoogleMapsActions(routeInput) : [];
  const wazeActions = canNavigate ? getAgreementWazeActions(routeInput) : [];

  const saveSecuritySelfie = async (objectPath: string) => {
    if (!onSecuritySelfie) return;
    setSelfieSaving(true);
    try {
      if (await onSecuritySelfie(objectPath)) setSelfieOpen(false);
    } finally {
      setSelfieSaving(false);
    }
  };

  const saveConfirmedOrigin = async () => {
    if (!onConfirmOrigin || !confirmOriginCoordinates) return;
    setConfirmOriginSaving(true);
    try {
      if (await onConfirmOrigin(confirmOriginCoordinates)) setConfirmOriginOpen(false);
    } finally {
      setConfirmOriginSaving(false);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={openCard}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openCard();
        }
      }}
      className={`w-full min-w-0 max-w-full text-left rounded-2xl border bg-card shadow-xl px-3 py-3 transition-transform active:scale-[0.98] ${
        workStarted
          ? "border-emerald-400/80 ring-2 ring-emerald-400/30 shadow-emerald-500/20 motion-safe:animate-pulse motion-reduce:animate-none"
          : "border-border/60"
      }`}
      aria-label={isWorker && workStarted ? `Ir a Mis Trabajos: ${service.title}` : `Abrir chat del trabajo ${service.title}`}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 p-2 rounded-xl bg-primary/10 shrink-0">
          <Briefcase className="w-5 h-5 text-primary" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="min-w-0 [overflow-wrap:anywhere] font-bold text-sm text-foreground">{service.title}</p>
          <span className={`inline-flex items-center gap-1 mt-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
            workStarted
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : arrived
                ? "border-sky-500/40 bg-sky-500/10 text-sky-300"
                : "border-orange-500/40 bg-orange-500/10 text-orange-400"
          }`}>
            {workStarted
              ? <><CheckCircle2 className="w-3 h-3" /> Trabajo iniciado</>
              : arrived
                ? <><MapPin className="w-3 h-3" /> Experto llegó</>
                : <><Clock3 className="w-3 h-3" /> Esperando llegada</>}
          </span>
          {arrived && !workStarted && autoStartAt && (
            <p className="text-[11px] text-sky-300 mt-1">
              Llegada confirmada. Puedes iniciar ahora o el trabajo comenzará automáticamente a las {autoStartAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.
            </p>
          )}
          {workStarted && service.workStartedAt && (
            <p className="text-[11px] text-emerald-300 mt-1">
              Iniciado a las {new Date(service.workStartedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </p>
          )}
          {service.description && (
            <p className="min-w-0 [overflow-wrap:anywhere] whitespace-pre-wrap text-xs text-muted-foreground mt-1">{service.description}</p>
          )}
          <p className="text-[11px] text-green-400 font-semibold mt-1">
            Propuesta: aceptada{counterpartName ? ` · ${counterpartName}` : ""}
          </p>
        </div>
        {(!workStarted || !isWorker) && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onChat();
            }}
            className="mt-1 p-2 rounded-xl bg-orange-500 text-white shrink-0 transition-transform active:scale-90"
            aria-label={`Abrir chat del trabajo ${service.title}`}
          >
            <MessageCircle className="w-4 h-4" />
          </button>
        )}
      </div>
      {isWorker && workStarted && (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            (onGoToJobs ?? onChat)();
          }}
          className="mt-3 inline-flex w-full items-center justify-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 ring-2 ring-emerald-300/70 shadow-lg shadow-emerald-500/30 motion-safe:animate-pulse motion-reduce:animate-none"
        >
          Ir a Mis Trabajos <ArrowRight className="w-4 h-4 motion-safe:animate-bounce motion-reduce:animate-none" />
        </button>
      )}
      {onArrive && !workStarted && !arrived && ["accepted", "in_progress"].includes(service.status) && (
        <div className="mt-3 space-y-2">
          <button
            type="button"
            disabled={arriving || !arrivalGate.allowed || !arrivalGate.position?.timestamp}
            onClick={(event) => {
              event.stopPropagation();
              const position = arrivalGate.position;
              if (!arrivalGate.allowed || !position?.timestamp || position.accuracy == null) return;
              onArrive({
                lat: position.lat,
                lng: position.lng,
                accuracy: position.accuracy,
                timestamp: position.timestamp,
              });
            }}
            className="w-full rounded-xl bg-primary px-3 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-60"
            aria-label={`Llegué al domicilio: ${service.title}`}
          >
            <MapPin className="inline w-4 h-4 mr-1.5" />
            {arriving ? "Registrando llegada…" : "Llegué al domicilio"}
          </button>
          <p className="text-xs text-muted-foreground" role="status" aria-live="polite">
            {arrivalGate.allowed
              ? "Estás a menos de 250 m del domicilio. Registra tu llegada: desde ahí tienes 10 minutos para iniciar manualmente o esperar el inicio automático."
              : arrivalGate.reason === "waiting" && arrivalGate.waitingLabel
                ? `Espera ${arrivalGate.waitingLabel}; el cliente aún puede cancelar sin costo. Todavía no registres tu llegada.`
                : arrivalGate.message}
          </p>
        </div>
      )}
      {onStart && arrived && !workStarted && (
        <button
          type="button"
          disabled={starting}
          onClick={(event) => {
            event.stopPropagation();
            onStart();
          }}
          className="mt-3 w-full rounded-xl bg-emerald-500 px-3 py-2.5 text-sm font-bold text-slate-950 disabled:opacity-60"
        >
          {starting ? "Iniciando…" : "Iniciar trabajo"}
        </button>
      )}
      {isWorker && workStarted && (
        <p role="status" aria-live="polite" className="mt-2 rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-3 text-sm font-bold text-emerald-200">
          Para finalizar el trabajo, dirígete al perfil de Mis Trabajos.
        </p>
      )}
      {isWorker && !workStarted && !graceElapsed && (
        <p className="mt-3 rounded-xl border border-amber-400/20 bg-amber-500/5 p-3 text-xs text-amber-100/80" role="status">
          La dirección y las rutas estarán disponibles cuando termine el plazo de cancelación de 10 minutos.
        </p>
      )}
      {isWorker && !workStarted && graceElapsed && !hasWorkerSelfie && onSecuritySelfie && (
        <div className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3">
          <p className="text-xs text-amber-100/90">
            Completa la selfie de seguridad para ver la dirección y activar la ruta.
          </p>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setSelfieOpen(true);
            }}
            disabled={selfieSaving}
            className="mt-2 w-full rounded-xl bg-amber-400 px-3 py-2.5 text-sm font-bold text-slate-950"
          >
            <ShieldCheck className="mr-1.5 inline h-4 w-4" />
            {selfieSaving ? "Guardando selfie…" : "Tomar selfie de seguridad"}
          </button>
        </div>
      )}
      {isWorker && isFreight && hasWorkerSelfie && needsClientOriginConfirmation && !workStarted && (
        <p className="mt-3 rounded-xl border border-amber-400/20 bg-amber-500/5 p-3 text-xs text-amber-100/80" role="status">
          El cliente debe confirmar el punto de recogida desde Inicio antes de poder verificar tu llegada.
        </p>
      )}
      {canNavigate && (mapsActions.length > 0 || wazeActions.length > 0) && (
        <div className="mt-3 space-y-2" onClick={(event) => event.stopPropagation()}>
          <p className="text-xs font-semibold text-muted-foreground">
            {isFreight ? (arrived ? "Ruta de entrega" : "Ruta de recogida") : "Navegación"}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {mapsActions.map((action) => (
              <button
                key={`maps-${action.key}`}
                type="button"
                aria-label={action.ariaLabel}
                onClick={() => void openExternalUrl(action.url)}
                className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-2 py-2.5 text-xs font-bold text-white"
              >
                <Navigation className="h-4 w-4 shrink-0" />
                <span className="truncate">{action.label}</span>
              </button>
            ))}
            {wazeActions.map((action) => (
              <button
                key={`waze-${action.key}`}
                type="button"
                aria-label={action.ariaLabel}
                onClick={() => void openExternalUrl(action.url)}
                className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-xl bg-cyan-700 px-2 py-2.5 text-xs font-bold text-white"
              >
                <Navigation className="h-4 w-4 shrink-0" />
                <span className="truncate">{action.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {onConfirmOrigin && isFreight && needsClientOriginConfirmation && !workStarted && (
        <div className="mt-3 rounded-xl border border-primary/30 bg-primary/5 p-3" onClick={(event) => event.stopPropagation()}>
          <p className="text-xs text-muted-foreground">
            Confirma el punto exacto de recogida para que el experto pueda verificar su llegada.
          </p>
          {!confirmOriginOpen ? (
            <button
              type="button"
              onClick={() => setConfirmOriginOpen(true)}
              className="mt-2 w-full rounded-xl bg-primary px-3 py-2.5 text-sm font-bold text-primary-foreground"
            >
              Confirmar dirección de origen
            </button>
          ) : (
            <div className="mt-2 space-y-2">
              <AddressAutocomplete
                id={`confirm-freight-origin-${service.id}`}
                value={confirmOriginAddress}
                onChange={(value) => {
                  setConfirmOriginAddress(value);
                  setConfirmOriginCoordinates(null);
                }}
                onLatLng={(lat, lng) => setConfirmOriginCoordinates({ lat, lng })}
                placeholder="Selecciona el domicilio de recogida..."
                className="text-sm"
              />
              <button
                type="button"
                disabled={!confirmOriginCoordinates || confirmOriginSaving}
                onClick={() => void saveConfirmedOrigin()}
                className="w-full rounded-xl bg-primary px-3 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-50"
              >
                {confirmOriginSaving ? "Guardando origen…" : "Guardar punto de recogida"}
              </button>
            </div>
          )}
        </div>
      )}
      <SelfieCaptureModal
        open={selfieOpen}
        onClose={() => setSelfieOpen(false)}
        onCapture={(objectPath) => void saveSecuritySelfie(objectPath)}
        title="Selfie de seguridad"
        description="La selfie confirma tu identidad para revelar la dirección del trabajo."
      />
    </div>
  );
}