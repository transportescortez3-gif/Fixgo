import React from "react";
import { Clock, DollarSign, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { suggestedBudget, workerPriceActionLabel } from "@/lib/worker-negotiation";

export function WorkerServiceBudget({ note }: { note?: string | null }) {
  const budget = suggestedBudget(note);
  if (!budget) return null;
  return (
    <div className="min-w-0 max-w-full rounded-xl border border-primary/20 bg-primary/5 px-3 py-2.5">
      <p className="text-xs font-semibold text-primary">Precio sugerido del cliente</p>
      <p className="text-base font-bold text-foreground [overflow-wrap:anywhere]">{budget}</p>
      <p className="mt-1 text-xs text-muted-foreground">Valor referencial. Puedes coordinar otro valor por chat.</p>
    </div>
  );
}

export function WorkerNegotiationActions({
  status, budgetNote, onChat, onPrice,
}: {
  status: string;
  budgetNote?: string | null;
  onChat: () => void;
  onPrice: () => void;
}) {
  if (!["pending", "open_chat", "countered", "worker_accepted"].includes(status)) return null;
  const alreadyAccepted = status === "worker_accepted";
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 p-3 text-primary bg-primary/10 rounded-xl border border-primary/20">
        <div className="flex min-w-0 items-center gap-2">
          <Clock className="w-5 h-5 shrink-0 animate-pulse" />
          <div className="min-w-0">
            <p className="break-words font-semibold text-sm">
              {alreadyAccepted ? "¡Trabajo aceptado!" : "Propuesta enviada"}
            </p>
            <p className="break-words text-xs text-muted-foreground">
              {alreadyAccepted ? "Esperando confirmación del cliente" : "Esperando que el cliente conecte"}
            </p>
          </div>
        </div>
        <Button size="sm" type="button"
          className="h-8 shrink-0 text-xs font-bold bg-primary text-white hover:bg-primary/90"
          onClick={onChat}>
          <MessageCircle className="w-3.5 h-3.5 mr-1" />
          Chat
        </Button>
      </div>
      {!alreadyAccepted && (
        <Button type="button" className="w-full font-bold" onClick={onPrice}>
          <DollarSign className="w-4 h-4 mr-2" />
          {workerPriceActionLabel(budgetNote)}
        </Button>
      )}
    </div>
  );
}
