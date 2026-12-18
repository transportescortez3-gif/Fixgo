import React from "react";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { WorkerNegotiationActions, WorkerServiceBudget } from "../components/worker-negotiation-actions";
import { Button } from "../components/ui/button";
import { canEnterWorkerPriceComposer, suggestedBudget, workerPriceActionLabel } from "./worker-negotiation";

for (const note of [null, undefined, "", "   "]) {
  assert.equal(suggestedBudget(note), null);
  assert.equal(renderToStaticMarkup(<WorkerServiceBudget note={note} />), "");
  assert.equal(workerPriceActionLabel(note), "Enviar mi precio");
}
const budget = "50.000 CLP (referencial)";
const html = renderToStaticMarkup(<WorkerServiceBudget note={budget} />);
assert.ok(html.includes(budget));
assert.ok(html.includes("Precio sugerido del cliente"));
assert.ok(renderToStaticMarkup(<WorkerServiceBudget note="<script>alert(1)</script>" />).includes("&lt;script&gt;"));
assert.equal(workerPriceActionLabel(budget), "Enviar contraoferta");

function findButtons(node: React.ReactNode): React.ReactElement<{ onClick: () => void }>[] {
  if (!React.isValidElement<{ children?: React.ReactNode; onClick: () => void }>(node)) return [];
  if (node.type === Button) return [node];
  return React.Children.toArray(node.props.children).flatMap(findButtons);
}
for (const status of ["pending", "open_chat", "countered"]) {
  for (const budgetNote of [null, budget]) {
    const calls: string[] = [];
    const props = {
      status, budgetNote,
      onChat: () => calls.push("message"),
      onPrice: () => calls.push("price"),
    };
    const output = renderToStaticMarkup(<WorkerNegotiationActions {...props} />);
    assert.ok(output.includes("Chat"));
    assert.ok(output.includes(workerPriceActionLabel(budgetNote)));
    assert.ok(!output.includes("Aceptar Trabajo"));
    const buttons = findButtons(WorkerNegotiationActions(props));
    assert.equal(buttons.length, 2);
    assert.deepEqual(calls, [], "rendering must not send, accept or navigate");
    buttons[0].props.onClick();
    buttons[1].props.onClick();
    assert.deepEqual(calls, ["message", "price"], "the two actions select different entry intents");
  }
}
const noop = () => {};
for (const status of ["accepted", "rejected", "cancelled", "completed", "unknown"]) {
  assert.equal(renderToStaticMarkup(<WorkerNegotiationActions status={status} onChat={noop} onPrice={noop} />), "");
}
const awaitingClient = renderToStaticMarkup(
  <WorkerNegotiationActions status="worker_accepted" budgetNote={budget} onChat={noop} onPrice={noop} />);
assert.ok(awaitingClient.includes("Chat"));
assert.ok(!awaitingClient.includes("Enviar contraoferta"));

const priceEntry = {
  open: true, entryMode: "price" as const, isClient: false, blocked: false,
  hasAgreement: false, isPending: true, proposalStatus: "pending",
};
for (const status of ["pending", "open_chat", "countered"]) {
  assert.equal(canEnterWorkerPriceComposer({ ...priceEntry, proposalStatus: status }), true);
}
for (const state of [
  { open: false }, { entryMode: "message" as const }, { isClient: true },
  { blocked: true }, { hasAgreement: true }, { isPending: false },
  ...["accepted", "rejected", "worker_accepted", null, undefined].map(proposalStatus => ({ proposalStatus })),
]) {
  assert.equal(canEnterWorkerPriceComposer({ ...priceEntry, ...state }), false);
}
// An ordinary reopening must not retain the previous price-entry intent.
assert.equal(canEnterWorkerPriceComposer({ ...priceEntry, open: false }), false);
assert.equal(canEnterWorkerPriceComposer({ ...priceEntry, entryMode: "message" }), false);
assert.equal(canEnterWorkerPriceComposer(priceEntry), true);

// Guard the page-to-chat wiring as well as the isolated rendered controls.
const detail = readFileSync(new URL("../pages/services/detail.tsx", import.meta.url), "utf8");
assert.doesNotMatch(detail, /\/worker-accept|Aceptar Trabajo/);
assert.match(detail, /onPrice=\{\(\) => openWorkerChat\("price"\)\}/);
assert.match(detail, /onChat=\{\(\) => openWorkerChat\(\)\}/);
assert.match(detail, /initialEntryMode=\{workerChatEntryMode\}/);
const detailCard = detail.split("<CardTitle>Detalles del Trabajo</CardTitle>")[1]?.split("</Card>")[0] ?? "";
assert.match(detailCard, /isWorker && \(\s*<WorkerServiceBudget note=\{\(service as any\)\.budgetNote\} \/>/);
assert.ok(
  detailCard.indexOf("<WorkerServiceBudget") < detailCard.indexOf("Fotos del Trabajo"),
  "the suggested price must appear in the main service details card before the photos",
);
assert.equal(
  (detail.match(/<WorkerServiceBudget note=\{\(service as any\)\.budgetNote\}/g) ?? []).length,
  1,
  "show the suggested price once, without plan-specific duplication",
);
console.log("Worker detail budget, negotiation actions, entry-mode guards and wiring passed");
