export const KB = [
  {
    id: "shipping",
    title: "Shipping & delivery",
    text: "Standard shipping usually arrives in 3–5 business days. Express shipping arrives in 1–2 business days. Tracking appears after the parcel is scanned by the carrier.",
    tags: ["shipping", "delivery", "tracking", "late", "parcel"],
  },
  {
    id: "returns",
    title: "Returns & exchanges",
    text: "Items can be returned within 30 days of delivery if unused and in original packaging. Start a return with the order number. Refunds are issued to the original payment method after inspection, usually within 5–7 business days.",
    tags: ["return", "refund", "exchange", "cancel"],
  },
  {
    id: "care",
    title: "Product care",
    text: "Wash woven cotton items cold on a gentle cycle and air dry. For care details, use the product listing as the source of truth.",
    tags: ["care", "wash", "clean", "fabric"],
  },
  {
    id: "hours",
    title: "Support hours",
    text: "The support team replies Monday–Friday, 9:00–17:00 local time. Messages sent outside these hours join the next business-day queue.",
    tags: ["human", "agent", "support", "hours", "person"],
  },
  {
    id: "catalog",
    title: "Product catalog",
    text: "The local demo catalog lists the Juniper Table Lamp (LMP-04) at $68, the Sunday Cotton Throw (THR-12) at $54, and the Everyday Stoneware Mug (MUG-02) at $18. These prices and product details are synthetic examples, not live inventory.",
    tags: [
      "product",
      "products",
      "catalog",
      "lamp",
      "throw",
      "mug",
      "price",
      "sku",
    ],
  },
  {
    id: "privacy",
    title: "Demo privacy",
    text: "This portfolio demo uses synthetic sample orders and stores conversation state only in this browser. Do not enter real personal or payment information.",
    tags: ["privacy", "data", "safe"],
  },
];
export const PRODUCTS = [
  {
    sku: "LMP-04",
    name: "Juniper Table Lamp",
    price: "$68",
    detail: "Glazed ceramic base · warm LED included · 32 cm tall",
  },
  {
    sku: "THR-12",
    name: "Sunday Cotton Throw",
    price: "$54",
    detail: "Organic cotton · 130 × 170 cm · four muted colorways",
  },
  {
    sku: "MUG-02",
    name: "Everyday Stoneware Mug",
    price: "$18",
    detail: "Hand-finished stoneware · 350 ml · dishwasher safe",
  },
];
export const ORDERS = [
  {
    id: "SF-20481",
    item: "Juniper Table Lamp",
    status: "In transit",
    eta: "Arriving Thu, Dec 31",
    tracking: "Parcel scanned at regional hub",
  },
  {
    id: "SF-20476",
    item: "Sunday Cotton Throw",
    status: "Delivered",
    eta: "Delivered Dec 26",
    tracking: "Left at front door",
  },
  {
    id: "SF-20493",
    item: "Everyday Stoneware Mug",
    status: "Preparing",
    eta: "Ships by Jan 2",
    tracking: "Order received; packing soon",
  },
];
const examples = [
  ["shipping", "where is my order"],
  ["shipping", "my parcel is late"],
  ["shipping", "can I track my delivery"],
  ["shipping", "when will this arrive"],
  ["returns", "how do I return this"],
  ["returns", "I need a refund"],
  ["returns", "exchange an item"],
  ["returns", "return window"],
  ["product", "tell me about the lamp"],
  ["product", "how much is the cotton throw"],
  ["product", "show me mugs"],
  ["product", "is the mug dishwasher safe"],
  ["ticket", "open a support ticket"],
  ["ticket", "I need help from support"],
  ["ticket", "something is wrong with my order"],
  ["human", "talk to a person"],
  ["human", "connect me with an agent"],
  ["human", "escalate this to a human"],
  ["care", "how should I wash the throw"],
  ["care", "product care instructions"],
];
const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "do",
  "for",
  "from",
  "how",
  "i",
  "in",
  "is",
  "it",
  "me",
  "my",
  "of",
  "on",
  "or",
  "the",
  "this",
  "to",
  "was",
  "what",
  "when",
  "where",
  "which",
  "with",
  "your",
]);
const tokenize = (text) =>
  (text.toLowerCase().match(/[a-z0-9]+/g) || []).filter(
    (w) => w.length > 1 && !STOP_WORDS.has(w),
  );
const classes = [...new Set(examples.map(([label]) => label))];
const vocab = new Set(examples.flatMap(([, text]) => tokenize(text)));
const model = Object.fromEntries(
  classes.map((label) => {
    const rows = examples.filter(([l]) => l === label);
    const counts = Object.fromEntries(
      [...vocab].map((word) => [
        word,
        rows.reduce(
          (n, [, text]) => n + tokenize(text).filter((w) => w === word).length,
          0,
        ),
      ]),
    );
    return [
      label,
      {
        prior: rows.length / examples.length,
        counts,
        total: Object.values(counts).reduce((a, b) => a + b, 0),
        size: rows.length,
      },
    ];
  }),
);
export function classifyIntent(input) {
  const words = tokenize(input).filter((word) => vocab.has(word));
  if (!words.length)
    return { intent: "unknown", confidence: 0, alternatives: [] };
  const scores = classes
    .map((intent) => {
      const c = model[intent];
      const score =
        Math.log(c.prior) +
        words.reduce(
          (sum, word) =>
            sum +
            Math.log(((c.counts[word] || 0) + 1) / (c.total + vocab.size)),
          0,
        );
      return { intent, score };
    })
    .sort((a, b) => b.score - a.score);
  const max = scores[0].score,
    probs = scores.map((x) => ({
      intent: x.intent,
      probability: Math.exp(x.score - max),
    }));
  const total = probs.reduce((a, x) => a + x.probability, 0);
  const confidence = probs[0].probability / total;
  if (confidence < 0.34)
    return {
      intent: "unknown",
      confidence,
      alternatives: probs
        .slice(0, 3)
        .map((x) => ({ intent: x.intent, confidence: x.probability / total })),
      model: "Multinomial Naive Bayes · curated demo corpus",
    };
  return {
    intent: probs[0].intent,
    confidence,
    alternatives: probs
      .slice(1, 3)
      .map((x) => ({ intent: x.intent, confidence: x.probability / total })),
    model: "Multinomial Naive Bayes · curated demo corpus",
  };
}
export function retrieve(query, limit = 2) {
  const words = new Set(tokenize(query));
  return KB.map((doc) => {
    const direct = tokenize(doc.title + " " + doc.text).filter((w) =>
      words.has(w),
    ).length;
    const tags = doc.tags.reduce((n, tag) => n + (words.has(tag) ? 2 : 0), 0);
    return { ...doc, score: direct + tags };
  })
    .filter((d) => d.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ score, ...doc }) => doc);
}
export function findOrder(id) {
  return ORDERS.find(
    (o) => o.id.toLowerCase() === String(id).trim().toLowerCase(),
  );
}
export function createInitialState() {
  return {
    messages: [
      {
        id: "welcome",
        role: "assistant",
        text: "Hi, I’m here to help with your Hearth & Harbor order. Ask about delivery, a product, or a return — or try one of the sample requests below.",
        citations: [],
      },
    ],
    tickets: [],
    handoffs: [],
    pending: null,
    activeTab: "conversation",
  };
}
export function reduceState(state, action) {
  switch (action.type) {
    case "ASK": {
      const text = action.text.trim();
      if (!text || state.pending) return state;
      const model = classifyIntent(text);
      const orderId = text.match(/\bSF-\d{5}\b/i)?.[0]?.toUpperCase();
      const lower = text.toLowerCase();
      const product = PRODUCTS.find(
        (item) =>
          lower.includes(item.sku.toLowerCase()) ||
          lower.includes(item.name.toLowerCase()),
      );
      const docs = retrieve(text);
      const message = { id: action.id, role: "user", text };
      let answer,
        next = state,
        citations = [];
      let route = model.intent;
      if (/\b(ticket|case)\b/i.test(text)) route = "ticket";
      else if (/\b(human|agent|person|representative)\b/i.test(text))
        route = "human";
      else if (/\b(returns?|refunds?|exchange)\b/i.test(text))
        route = "returns";
      else if (orderId) route = "order";
      else if (/\b(wash|clean|care)\b/i.test(text)) route = "care";
      else if (
        product ||
        /\b(products?|catalog|mugs?|throws?|lamps?)\b/i.test(text)
      )
        route = "product";
      else if (/\b(shipping|delivery|express|standard)\b/i.test(text))
        route = "shipping";
      if (route === "order") {
        const order = findOrder(orderId);
        answer = order
          ? `Order ${order.id} · ${order.item}\nStatus: ${order.status}\n${order.eta}. ${order.tracking}`
          : `I couldn’t find ${orderId} in the synthetic sample orders. Try SF-20481, SF-20476, or SF-20493.`;
        citations = [
          {
            id: "orders",
            title: order ? `Sample order ${order.id}` : "Sample order list",
          },
        ];
      } else if (route === "ticket") {
        next = {
          ...state,
          pending: {
            kind: "ticket",
            details: createTicketDraft(text, orderId),
            token: `ticket-${action.id}`,
          },
        };
        answer =
          "I prepared a ticket draft. Review it below to open the ticket, or cancel. Do not include personal information.";
      } else if (route === "human") {
        next = {
          ...state,
          pending: {
            kind: "handoff",
            details: {
              reason: "Customer requested a human",
              status: "Waiting",
              channel: "Demo queue",
            },
            token: `handoff-${action.id}`,
          },
        };
        answer = "Confirm the request below to join the demo queue, or cancel.";
      } else if (route === "product") {
        const words = new Set(tokenize(text).map((w) => w.replace(/s$/, "")));
        const matches = product
          ? [product]
          : PRODUCTS.filter((p) => tokenize(p.name).some((w) => words.has(w)));
        const rows = matches.length ? matches : PRODUCTS;
        answer = `From the local demo catalog:\n${rows.map((p) => `${p.name} (${p.sku}) — ${p.price}. ${p.detail}`).join("\n")}`;
        citations = KB.filter((d) => d.id === "catalog");
      } else if (
        route === "shipping" &&
        /\b(track|status|where|order|late)\b/i.test(text)
      ) {
        answer =
          "Share a sample order number (for example, SF-20481) and I’ll look up its status.";
      } else {
        citations = ["returns", "care", "shipping"].includes(route)
          ? KB.filter((d) => d.id === route)
          : docs.slice(0, 1);
        answer =
          citations[0]?.text ||
          "I’m not confident I understood that. Try “track order SF-20481”, “return window”, or “show products”, or ask for a human handoff.";
      }
      const assistant = {
        id: `${action.id}-reply`,
        role: "assistant",
        text: answer,
        citations: citations.map(({ id, title }) => ({ id, title })),
        intent: model,
        route,
      };
      return { ...next, messages: [...next.messages, message, assistant] };
    }
    case "SUPPORT_RESULT":
      return applySupportResult(state, action.id, action.payload);
    case "SUPPORT_FALLBACK": {
      const index = state.messages.findIndex((message) => message.id === `${action.id}-reply`);
      if (index < 0) return state;
      const messages = state.messages.slice();
      messages[index] = { ...messages[index], fallback: true };
      return { ...state, messages };
    }
    case "PREPARE":
      if (state.pending) return state;
      return {
        ...state,
        activeTab: "conversation",
        pending: {
          kind: action.kind,
          details: action.details,
          token: action.token,
        },
      };
    case "CANCEL":
      return { ...state, pending: null };
    case "CONFIRM": {
      if (!state.pending || action.token !== state.pending.token) return state;
      const p = state.pending;
      if (p.kind === "ticket" && state.tickets.some((t) => t.token === p.token))
        return { ...state, pending: null };
      if (
        p.kind === "handoff" &&
        state.handoffs.some((t) => t.token === p.token)
      )
        return { ...state, pending: null };
      const record = {
        ...p.details,
        token: p.token,
        id:
          p.kind === "ticket"
            ? `T-${String(state.tickets.length + 1).padStart(3, "0")}`
            : `H-${String(state.handoffs.length + 1).padStart(3, "0")}`,
        createdAt: new Date().toISOString(),
      };
      const newState =
        p.kind === "ticket"
          ? { ...state, tickets: [record, ...state.tickets] }
          : { ...state, handoffs: [record, ...state.handoffs] };
      return {
        ...newState,
        pending: null,
        messages: [
          ...newState.messages,
          {
            id: `${p.token}-done`,
            role: "assistant",
            text:
              p.kind === "ticket"
                ? `Ticket ${record.id} is open in the demo ticket list.`
                : `Handoff ${record.id} is in the operator queue. This is a demo; no agent is connected.`,
            citations: [],
          },
        ],
      };
    }
    case "TAB":
      return { ...state, activeTab: action.tab };
    case "RESTORE":
      return action.state
        ? { ...createInitialState(), ...action.state, pending: null }
        : state;
    case "RESET":
      return createInitialState();
    default:
      return state;
  }
}
export function applySupportResult(state, messageId, response) {
  const index = state.messages.findIndex((message) => message.id === `${messageId}-reply`);
  if (index < 0) return state;
  const current = state.messages[index];
  if (current.route === "ticket" || current.route === "human") return state;
  const { result, model } = response;
  if (!result || typeof result.answer !== "string" || !Array.isArray(result.sources)) return state;
  if ((result.intent === "ticket" || result.intent === "human") && current.route !== result.intent) return state;
  const citations = result.sources.map((id) => {
    if (id === "orders") return { id, title: "Sample orders" };
    const doc = KB.find((entry) => entry.id === id);
    return doc ? { id, title: doc.title } : null;
  }).filter(Boolean);
  const messages = state.messages.slice();
  messages[index] = { ...current, text: result.answer, citations, route: result.intent, intent: { intent: result.intent, model }, model, fallback: false };
  return { ...state, messages };
}

export function createTicketDraft(subject, orderId = "") {
  return {
    subject: subject.trim() || "Customer needs help",
    orderId: orderId.trim(),
    status: "Open",
    priority: "Normal",
  };
}
