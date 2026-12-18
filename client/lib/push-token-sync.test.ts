import assert from "node:assert/strict";
import { createPushTokenSync, PUSH_TOKEN_RETRY_DELAYS } from "./push-token-sync";

async function main() {
  const timers: Array<{ run: () => void; delay: number }> = [];
  const statuses: string[] = [];
  let attempts = 0;
  const sync = createPushTokenSync({
    save: async () => ++attempts > 2,
    status: state => statuses.push(state),
    schedule: (run, delay) => {
      timers.push({ run, delay });
      return timers.length as unknown as ReturnType<typeof setTimeout>;
    },
    cancel: () => {},
  });
  sync.setToken("test-token");
  assert.equal(attempts, 1);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(timers[0]?.delay, PUSH_TOKEN_RETRY_DELAYS[0]);
  timers.shift()?.run();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(attempts, 2);
  timers.shift()?.run();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(attempts, 3);
  assert.equal(statuses.at(-1), "registered");
  sync.dispose();

  let resolveOld!: (saved: boolean) => void;
  const savedTokens: string[] = [];
  const switching = createPushTokenSync({
    save: token => {
      savedTokens.push(token);
      if (token === "old") return new Promise(resolve => { resolveOld = resolve; });
      return Promise.resolve(true);
    },
  });
  switching.setToken("old");
  switching.setToken("new");
  resolveOld(false);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(savedTokens, ["old", "new"], "a stale request should never replace the current token");
  switching.dispose();
  let inFlight!: (saved: boolean) => void;
  let calls = 0;
  const recovery = createPushTokenSync({
    save: () => ++calls === 1 ? new Promise(resolve => { inFlight = resolve; }) : Promise.resolve(true),
  });
  recovery.setToken("current");
  recovery.retry(); // Resume while an earlier network request is in flight.
  inFlight(true);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(calls, 2, "resume recovery must not disappear behind an in-flight save");
  recovery.dispose();

  let failures = 0;
  const boundedTimers: Array<() => void> = [];
  const bounded = createPushTokenSync({
    save: async () => { failures++; return false; },
    schedule: run => { boundedTimers.push(run); return 1 as unknown as ReturnType<typeof setTimeout>; },
    cancel: () => {},
  });
  bounded.setToken("unreachable");
  await new Promise(resolve => setTimeout(resolve, 0));
  while (boundedTimers.length) {
    boundedTimers.shift()!();
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  assert.equal(failures, 1 + PUSH_TOKEN_RETRY_DELAYS.length);
  bounded.dispose();
  console.log("push-token-sync: retry bounds and token rotation passed");
}

void main();
