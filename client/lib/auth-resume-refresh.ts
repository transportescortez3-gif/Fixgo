export interface AppResumeState {
  isActive: boolean;
}

export function createAuthResumeRefetchHandler({
  hasSession,
  refetchUser,
}: {
  hasSession: () => boolean;
  refetchUser: () => Promise<unknown>;
}) {
  let isRefetching = false;

  return async ({ isActive }: AppResumeState): Promise<void> => {
    if (!isActive || !hasSession() || isRefetching) return;

    isRefetching = true;
    try {
      await refetchUser();
    } finally {
      isRefetching = false;
    }
  };
}
