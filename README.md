# SupportFlow

A browser-first customer-support demo for the fictional Hearth & Harbor shop. Sent messages use a hosted, retrieval-grounded model when `VITE_AI_URL` is configured; otherwise the app clearly stays in local demo mode. No API key is exposed to the browser.

![Demo](demo.png)

[Try without signing in](https://caiquesbrito.github.io/SupportFlow/) · [Gemini 2.5 Flash Lite via OpenRouter](https://caiquesbrito-ai.higgsfield.app/SupportFlow/) (Higgsfield sign-in)

The no-login version runs locally. The hosted demos share a quota of 100 requests per UTC day and 12 per minute. Try asking “Quando posso devolver um produto sem uso?” and inspect the source attached to the answer.

## What to try

- Ask `Track order SF-20481`, `What is your return window?`, `Show me your products`, or `How should I wash the throw?` and inspect the model name and source citations on hosted replies (local mode labels its local prediction).
- Click a sample order in Live Context for a lookup against the synthetic order set. Orders are `SF-20481`, `SF-20476`, and `SF-20493`.
- Select **+ Ticket**, fill in a short subject (and optionally a sample order), then review and confirm or cancel. The ticket list changes only after confirmation.
- Request a human handoff and confirm it to see the synthetic operator queue update. This does not connect to a person.
- Open **View knowledge base** to inspect the documents used by retrieval. Navigation between Conversation, Tickets, and Handoff queue is in the left rail.

## Architecture

- **React + Vite** render the accessible responsive support workspace. `src/engine.js` contains the domain logic and curated local data.
- **Hosted support:** with `VITE_AI_URL` set, the browser sends `POST {task:"support",question}` as JSON (question capped at 600 characters, 25-second timeout). The endpoint is configured as a full URL with no appended path. It returns `{result:{intent,answer,sources},model,cost_usd}`; only known KB IDs and `orders` are rendered as citations. Non-2xx responses, timeouts, and invalid responses retain the local answer and visibly mark it as a local fallback.
- **Local fallback:** when no endpoint is configured, the browser uses its multinomial Naive Bayes classifier and lexical retrieval over the inspectable authored KB. Confidence is a local-only prediction, never shown as hosted-model confidence.
- **Retrieval:** a deterministic lexical retriever ranks the local policy documents by token overlap and curated tags. Responses grounded in retrieved content include source titles and identifiers. Product, policy, and order data are explicitly synthetic.

- **Actions:** ticket and human requests are classified locally and use the existing `PREPARE → CONFIRM` / `PREPARE → CANCEL` flow. Hosted prose cannot commit an action, and model-classified actions do not create a ticket or handoff without matching local confirmation.
- **Session:** conversation, confirmed tickets, and handoffs persist in this browser's `localStorage`; unfinished confirmations are discarded on reload. Reset demo session clears the local state.

## Run locally

Requires Node.js 22.12+ and npm.

```sh
npm install
npm run dev
```

Vite prints the local URL (normally http://localhost:5173). To run the checks and create a static production bundle:

```sh
npm test
npm run build
```

The build is written to `dist/` and can be served as a static site. Set `VITE_AI_URL` to the full support endpoint URL at build time to enable hosted replies. GitHub Pages builds read it from the repository Actions variable of the same name; with the variable absent, local mode is used.

## Safeguards and limitations

- All store, order, and support records are invented demonstration content. Do not enter real personal, payment, or customer information.
- Conversation and confirmed demo records remain in the current browser's local storage. When hosted support is enabled, each message you send is transmitted to the configured endpoint and forwarded to OpenRouter for AI processing. Do not enter real personal, payment, or sensitive information. The browser does not receive an OpenRouter API key.
- The support service has its own server-side copy of the synthetic KB, products, and sample orders. Server code selects the facts before inference: policies and products are public, and at most one order is added, only when the message contains its exact ID. A prompt asking for every order cannot reveal records the model never received. Hosted responses are not guaranteed to be correct.
- Knowing an order ID is enough to look it up. The demo has no customer accounts, so a real store would also need to check that the order belongs to the signed-in customer.
- Order lookup is limited to three hard-coded sample orders. Product inventory, prices, fulfillment events, and return processing are not live.
- Local classification is trained on a tiny authored corpus, and local retrieval is lexical rather than semantic. Local confidence is not a guarantee; ambiguous requests should be clarified or handed to a person.
- Ticket and handoff records exist only in the browser demo. A “handoff” does not alert or contact a real support operator.
- Policy text is illustrative for a fictional shop, not legal or commercial guidance.
