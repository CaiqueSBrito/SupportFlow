# SupportFlow

A browser-first customer-support agent for the fictional Hearth & Harbor shop. Its demo pairs a locally trained intent classifier with retrieval over an inspectable product/policy knowledge base, then puts the evidence and any proposed action in front of the operator. No hosted AI endpoint, API key, backend, or installation is needed to try the deployed portfolio page.

![Demo](demo.png)

**Live demo:** https://caiquesbrito.github.io/SupportFlow/ · **Repository:** https://github.com/CaiqueSBrito/SupportFlow

## What to try

- Ask `Track order SF-20481`, `What is your return window?`, `Show me your products`, or `How should I wash the throw?` and inspect the visible intent, confidence, and source citations.
- Click a sample order in Live Context for a lookup against the synthetic order set. Orders are `SF-20481`, `SF-20476`, and `SF-20493`.
- Select **+ Ticket**, fill in a short subject (and optionally a sample order), then review and confirm or cancel. The ticket list changes only after confirmation.
- Request a human handoff and confirm it to see the synthetic operator queue update. This does not connect to a person.
- Open **View knowledge base** to inspect the documents used by retrieval. Navigation between Conversation, Tickets, and Handoff queue is in the left rail.

## Architecture

- **React + Vite** render the accessible responsive support workspace. `src/engine.js` contains the domain logic and curated local data.
- **Intent classification:** a multinomial Naive Bayes model is trained in-browser from the small labeled example corpus in `engine.js`, using Laplace smoothing. The UI separates the model prediction from the actual route: explicit actions, order IDs, SKUs and policy terms take precedence over the probabilistic classification. This is a transparent educational model, not a production-calibrated classifier.
- **Retrieval:** a deterministic lexical retriever ranks the local policy documents by token overlap and curated tags. Responses grounded in retrieved content include source titles and identifiers. Product, policy, and order data are explicitly synthetic.
- **Actions:** tickets and handoffs follow `PREPARE → CONFIRM` or `PREPARE → CANCEL`. They carry an action token, are committed only by a matching confirmation, and cannot be committed twice. No real-world write occurs.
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

The build is written to `dist/` and can be served as a static site. There are no runtime services or environment variables.

## Safeguards and limitations

- All store, order, and support records are invented demonstration content. Do not enter real personal, payment, or customer information.
- Data remains in the current browser's local storage. This demo has no authentication, server-side persistence, privacy controls, or cross-device sync.
- Order lookup is limited to three hard-coded sample orders. Product inventory, prices, fulfillment events, and return processing are not live.
- The classifier is trained on a tiny authored corpus, and the retriever is lexical rather than semantic. Confidence is not a guarantee; ambiguous requests should be clarified or handed to a person.
- Ticket and handoff records exist only in the browser demo. A “handoff” does not alert or contact a real support operator.
- Policy text is illustrative for a fictional shop, not legal or commercial guidance.
