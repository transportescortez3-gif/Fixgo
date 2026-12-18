export type ChatEntryMode = "message" | "price";

export function suggestedBudget(note: string | null | undefined): string | null {
  return note?.trim() ? note : null;
}

export function workerPriceActionLabel(note: string | null | undefined): string {
  return suggestedBudget(note) ? "Enviar contraoferta" : "Enviar mi precio";
}

export function canEnterWorkerPriceComposer(input: {
  open: boolean;
  entryMode: ChatEntryMode;
  isClient: boolean;
  blocked: boolean;
  hasAgreement: boolean;
  isPending: boolean;
  proposalStatus?: string | null;
}): boolean {
  return input.open && input.entryMode === "price" && !input.isClient &&
    !input.blocked && !input.hasAgreement && input.isPending &&
    ["pending", "open_chat", "countered"].includes(input.proposalStatus ?? "");
}
