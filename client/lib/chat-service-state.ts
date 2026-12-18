export interface ChatServiceLiveState {
  serviceId: number;
  status: string | null;
  freeCancelUntil: string | null | undefined;
  rejected: boolean;
  updatedAt: number;
}

export function createChatServiceLiveState(serviceId: number): ChatServiceLiveState {
  return {
    serviceId,
    status: null,
    freeCancelUntil: undefined,
    rejected: false,
    updatedAt: 0,
  };
}

function forService(
  state: ChatServiceLiveState,
  serviceId: number,
): ChatServiceLiveState {
  return state.serviceId === serviceId ? state : createChatServiceLiveState(serviceId);
}

export function applyChatServiceStatusEvent(
  state: ChatServiceLiveState,
  serviceId: number,
  event: { serviceId: number; status?: string; freeCancelUntil?: string | null },
  receivedAt: number,
): ChatServiceLiveState {
  if (event.serviceId !== serviceId || !event.status) return state;

  const current = forService(state, serviceId);
  return {
    ...current,
    status: event.status,
    freeCancelUntil: event.freeCancelUntil === undefined
      ? current.freeCancelUntil
      : event.freeCancelUntil,
    updatedAt: Math.max(receivedAt, current.updatedAt + 1),
  };
}

export function applyChatProposalRejectionEvent(
  state: ChatServiceLiveState,
  serviceId: number,
  eventServiceId: number,
  receivedAt: number,
): ChatServiceLiveState {
  if (eventServiceId !== serviceId) return state;

  const current = forService(state, serviceId);
  return {
    ...current,
    rejected: true,
    updatedAt: Math.max(receivedAt, current.updatedAt + 1),
  };
}

export function reconcileChatServiceWithServer(
  state: ChatServiceLiveState,
  serviceId: number,
  service: { status?: string | null; freeCancelUntil?: string | null },
  fetchedAt: number,
): ChatServiceLiveState {
  const current = forService(state, serviceId);
  if (current.updatedAt > fetchedAt) return current;

  return {
    ...current,
    status: service.status ?? null,
    freeCancelUntil: service.freeCancelUntil ?? null,
    updatedAt: fetchedAt,
  };
}

export function resolveChatServiceStatus(args: {
  state: ChatServiceLiveState;
  serviceId: number;
  serverStatus?: string | null;
  serverFetchedAt: number;
  serverIsFresh: boolean;
  chatIsOpen: boolean;
  fallbackStatus?: string | null;
}): string | null {
  const current = forService(args.state, args.serviceId);
  if (current.status && current.updatedAt > args.serverFetchedAt) {
    return current.status;
  }
  if (args.serverIsFresh && current.updatedAt <= args.serverFetchedAt) {
    return args.serverStatus ?? null;
  }
  return args.chatIsOpen ? null : args.fallbackStatus ?? null;
}

export function isServiceCancellationMessage(message: {
  messageType?: string | null;
  content?: string | null;
}): boolean {
  return message.messageType === "system"
    && typeof message.content === "string"
    && message.content.startsWith("⛔ ")
    && message.content.includes("canceló este servicio. La conversación quedó cerrada.");
}

export function shouldShowServiceMessage(
  message: { messageType?: string | null; content?: string | null },
  serviceStatus: string | null,
): boolean {
  return serviceStatus === "cancelled" || !isServiceCancellationMessage(message);
}

export function reconcileCancelledServiceIds(
  cancelledIds: Set<number>,
  services: Array<{ id: number; status?: string | null }>,
): Set<number> {
  let next: Set<number> | null = null;
  for (const service of services) {
    if (service.status == null || service.status === "cancelled" || !cancelledIds.has(service.id)) {
      continue;
    }
    next ??= new Set(cancelledIds);
    next.delete(service.id);
  }
  return next ?? cancelledIds;
}
