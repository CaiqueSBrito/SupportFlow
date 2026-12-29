import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyIntent,
  retrieve,
  reduceState,
  createInitialState,
  findOrder,
  createTicketDraft,
  applySupportResult,
} from "./engine.js";

test("trained Naive Bayes classifies representative local requests with confidence", () => {
  for (const [text, intent] of [
    ["track my parcel", "shipping"],
    ["need a refund please", "returns"],
    ["show me the lamp", "product"],
    ["talk to a person", "human"],
  ]) {
    const result = classifyIntent(text);
    assert.equal(result.intent, intent);
    assert.ok(result.confidence > 0.3);
    assert.equal(result.model, "Multinomial Naive Bayes · curated demo corpus");
  }
});
test("retrieval ranks relevant policy and returns source metadata", () => {
  const docs = retrieve("what is the return refund window");
  assert.equal(docs[0].id, "returns");
  assert.equal(docs[0].title, "Returns & exchanges");
});
test("sample order lookup is exact and case insensitive", () => {
  assert.equal(findOrder("sf-20481").status, "In transit");
  assert.equal(findOrder("SF-00000"), undefined);
});
test("ticket prepare, cancel and confirm transitions are explicit", () => {
  let state = createInitialState();
  const draft = createTicketDraft("  Damaged mug  ", "SF-20476");
  assert.deepEqual(draft, {
    subject: "Damaged mug",
    orderId: "SF-20476",
    status: "Open",
    priority: "Normal",
  });
  state = reduceState(state, {
    type: "PREPARE",
    kind: "ticket",
    details: draft,
    token: "one",
  });
  assert.equal(state.tickets.length, 0);
  assert.equal(state.pending.token, "one");
  state = reduceState(state, { type: "CANCEL" });
  assert.equal(state.pending, null);
  assert.equal(state.tickets.length, 0);
  state = reduceState(state, {
    type: "PREPARE",
    kind: "ticket",
    details: draft,
    token: "two",
  });
  state = reduceState(state, { type: "CONFIRM" });
  assert.equal(state.tickets.length, 0);
  assert.equal(state.pending.token, "two");
  state = reduceState(state, { type: "CONFIRM", token: "wrong" });
  assert.equal(state.tickets.length, 0);
  assert.equal(state.pending.token, "two");
  state = reduceState(state, { type: "CONFIRM", token: "two" });
  assert.equal(state.tickets.length, 1);
  assert.equal(state.tickets[0].id, "T-001");
  assert.equal(state.pending, null);
});
test("handoff is not enqueued until confirmation; repeated confirm cannot duplicate", () => {
  let state = createInitialState();
  state = reduceState(state, {
    type: "PREPARE",
    kind: "handoff",
    details: { reason: "Requested" },
    token: "handoff-a",
  });
  assert.equal(state.handoffs.length, 0);
  state = reduceState(state, { type: "CONFIRM", token: "handoff-a" });
  assert.equal(state.handoffs.length, 1);
  assert.equal(state.handoffs[0].id, "H-001");
  state = reduceState(state, { type: "CONFIRM", token: "handoff-a" });
  assert.equal(state.handoffs.length, 1);
});
test("empty ask is ignored and session restore deliberately drops pending writes", () => {
  const initial = createInitialState();
  assert.equal(
    reduceState(initial, { type: "ASK", text: "  ", id: "x" }),
    initial,
  );
  const pending = reduceState(initial, {
    type: "PREPARE",
    kind: "ticket",
    details: { subject: "x" },
    token: "x",
  });
  const restored = reduceState(initial, { type: "RESTORE", state: pending });
  assert.equal(restored.pending, null);
  assert.equal(restored.tickets.length, 0);
});
test("conversation answers ground a return policy reply in retrieved sources", () => {
  const next = reduceState(createInitialState(), {
    type: "ASK",
    text: "what is your return policy",
    id: "ask",
  });
  const reply = next.messages.at(-1);
  assert.match(reply.text, /30 days/);
  assert.equal(reply.citations[0].id, "returns");
  assert.equal(reply.intent.intent, "returns");
});
test("specific SKU requests narrow the catalog response and cite the catalog", () => {
  const next = reduceState(createInitialState(), {
    type: "ASK",
    text: "LMP-04",
    id: "sku",
  });
  const reply = next.messages.at(-1);
  assert.match(reply.text, /Juniper Table Lamp/);
  assert.doesNotMatch(reply.text, /Everyday Stoneware Mug/);
  assert.deepEqual(
    reply.citations.map((citation) => citation.id),
    ["catalog"],
  );
});
test("hosted support cannot bypass local ticket or handoff confirmation", () => {
  for (const [text, intent] of [
    ["open a support ticket", "ticket"],
    ["talk to a person", "human"],
  ]) {
    const state = reduceState(createInitialState(), { type: "ASK", text, id: intent });
    const reply = state.messages.at(-1);
    const updated = applySupportResult(state, intent, {
      model: "served-model",
      result: { intent, answer: "Done, I opened it.", sources: [] },
    });
    assert.equal(updated.messages.at(-1), reply);
    assert.ok(state.pending);
    assert.equal(state.tickets.length + state.handoffs.length, 0);
  }
});
test("hosted intent cannot turn an ordinary reply into an unconfirmed action", () => {
  const state = reduceState(createInitialState(), { type: "ASK", text: "return window", id: "safe" });
  const updated = applySupportResult(state, "safe", {
    model: "served-model",
    result: { intent: "ticket", answer: "Ticket opened.", sources: [] },
  });
  assert.equal(updated.messages.at(-1), state.messages.at(-1));
  assert.equal(updated.pending, null);
});

test("hosted support reply uses only known source citations and actual model", () => {
  const state = reduceState(createInitialState(), { type: "ASK", text: "return window", id: "return" });
  const updated = applySupportResult(state, "return", {
    model: "google/gemini-2.5-flash-lite",
    result: { intent: "returns", answer: "Grounded answer.", sources: ["returns", "invented", "orders"] },
  });
  const reply = updated.messages.at(-1);
  assert.equal(reply.text, "Grounded answer.");
  assert.equal(reply.model, "google/gemini-2.5-flash-lite");
  assert.deepEqual(reply.citations.map((source) => source.id), ["returns", "orders"]);
});

test("direct human request prepares a pending handoff without writing until confirmed", () => {
  let state = reduceState(createInitialState(), {
    type: "ASK",
    text: "talk to a person",
    id: "human",
  });
  assert.equal(state.pending.kind, "handoff");
  assert.equal(state.handoffs.length, 0);
  const pending = state.pending;
  state = reduceState(state, {
    type: "ASK",
    text: "please also make another request",
    id: "second",
  });
  assert.equal(state.pending, pending);
  assert.equal(state.handoffs.length, 0);
  state = reduceState(state, { type: "CONFIRM", token: pending.token });
  assert.equal(state.handoffs.length, 1);
});
