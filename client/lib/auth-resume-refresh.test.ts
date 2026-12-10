import assert from "node:assert/strict";
import { createAuthResumeRefetchHandler } from "./auth-resume-refresh";

async function main() {
  let hasSession = true;
  let refetches = 0;
  const onAppStateChange = createAuthResumeRefetchHandler({
    hasSession: () => hasSession,
    refetchUser: async () => {
      refetches++;
    },
  });

  await onAppStateChange({ isActive: false });
  assert.equal(refetches, 0, "backgrounding must not trigger a user refresh");

  hasSession = false;
  await onAppStateChange({ isActive: true });
  assert.equal(refetches, 0, "a logged-out session must not refresh the previous user");

  hasSession = true;
  await onAppStateChange({ isActive: true });
  assert.equal(refetches, 1, "resuming an authenticated app must refresh the user");

  let failRefetch = true;
  let retryCount = 0;
  const onRetryableResume = createAuthResumeRefetchHandler({
    hasSession: () => true,
    refetchUser: async () => {
      retryCount++;
      if (failRefetch) throw new Error("temporary network failure");
    },
  });

  await assert.rejects(onRetryableResume({ isActive: true }), /temporary network failure/);
  failRefetch = false;
  await onRetryableResume({ isActive: true });
  assert.equal(retryCount, 2, "a later resume must retry after a failed refresh");

  let release!: () => void;
  let concurrentRefetches = 0;
  const onConcurrentResume = createAuthResumeRefetchHandler({
    hasSession: () => true,
    refetchUser: () => {
      concurrentRefetches++;
      return new Promise<void>((resolve) => {
        release = resolve;
      });
    },
  });

  const firstResume = onConcurrentResume({ isActive: true });
  await onConcurrentResume({ isActive: true });
  assert.equal(concurrentRefetches, 1, "overlapping resume events must not duplicate the refresh");
  release();
  await firstResume;

  console.log("auth-resume-refresh: lifecycle refresh behavior passed");
}

void main();
