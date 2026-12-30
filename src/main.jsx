import React, { useEffect, useReducer, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  createInitialState,
  reduceState,
  createTicketDraft,
  ORDERS,
  PRODUCTS,
  KB,
} from "./engine.js";
import "./style.css";
const STORE = "supportflow-session-v1";
function readSession() {
  try {
    return JSON.parse(localStorage.getItem(STORE));
  } catch {
    return null;
  }
}
function App() {
  const [state, dispatch] = useReducer(reduceState, undefined, () => ({
    ...createInitialState(),
    ...readSession(),
    pending: null,
  }));
  const [input, setInput] = useState("");
  const [ticketSubject, setTicketSubject] = useState("");
  const [orderId, setOrderId] = useState("");
  const [showRefs, setShowRefs] = useState(false);
  const [showTicket, setShowTicket] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const requestRef = useRef(null);
  const supportUrl = import.meta.env.VITE_AI_URL;
  const transcript = useRef(null);
  useEffect(() => {
    localStorage.setItem(STORE, JSON.stringify({ ...state, pending: null }));
  }, [state]);
  useEffect(() => {
    const chat = transcript.current;
    if (!chat) return;
    const followLatest = () => {
      chat.scrollTop = chat.scrollHeight;
    };
    followLatest();
    const observer = new ResizeObserver(followLatest);
    observer.observe(chat);
    return () => observer.disconnect();
  }, [state.messages, state.activeTab, state.pending]);
  async function send(text = input) {
    const question = text.trim();
    if (!question || state.pending || requestRef.current) return;
    const id = crypto.randomUUID();
    dispatch({ type: "ASK", text: question, id });
    setInput("");
    if (!supportUrl) return;
    requestRef.current = id;
    setRequesting(true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    try {
      const response = await fetch(supportUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task: "support",
          question: question.slice(0, 600),
        }),
        signal: controller.signal,
      });
      if (!response.ok)
        throw new Error(`Support request failed (${response.status})`);
      const payload = await response.json();
      const intents = [
        "shipping",
        "returns",
        "care",
        "product",
        "order",
        "ticket",
        "human",
        "hours",
        "unknown",
      ];
      if (
        !payload?.result ||
        typeof payload.result.answer !== "string" ||
        !Array.isArray(payload.result.sources) ||
        !intents.includes(payload.result.intent) ||
        typeof payload.model !== "string"
      ) {
        throw new Error("Invalid support response");
      }
      if (requestRef.current === id)
        dispatch({ type: "SUPPORT_RESULT", id, payload });
    } catch {
      if (requestRef.current === id) dispatch({ type: "SUPPORT_FALLBACK", id });
    } finally {
      clearTimeout(timeout);
      if (requestRef.current === id) requestRef.current = null;
      setRequesting(false);
    }
  }
  function prepTicket() {
    const token = crypto.randomUUID();
    dispatch({
      type: "PREPARE",
      kind: "ticket",
      details: createTicketDraft(ticketSubject, orderId),
      token,
    });
    setTicketSubject("");
    setOrderId("");
  }
  function prepHandoff() {
    const token = crypto.randomUUID();
    dispatch({
      type: "PREPARE",
      kind: "handoff",
      details: {
        reason: "Customer requested a human",
        status: "Waiting",
        channel: "Demo queue",
      },
      token,
    });
  }
  return (
    <div className="shell">
      <header className="topbar">
        <a
          className="wordmark"
          href="#home"
          aria-label="Hearth and Harbor SupportFlow home"
        >
          <span className="mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path
                d="M4 12.2c0-4.5 3.5-8.2 8-8.2s8 3.7 8 8.2c0 3-2 5.4-4.6 5.4-1.6 0-2.6-.9-2.6-2.2 0-1.5 1.1-2.6 2.6-2.6 1 0 1.7.4 2.3 1.1M4.5 15.5c1.2 1.6 2.8 2.5 4.5 2.5 1.6 0 2.7-.9 2.7-2.3 0-1.1-.9-1.8-2-1.8-1.6 0-2.7 1.2-2.7 2.8 0 1.2.9 2.3 2.3 3.1"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span>
            hearth<span className="amp">&</span>harbor <i>/</i>{" "}
            <b>supportflow</b>
          </span>
        </a>
        <div className="top-status">
          <span className="live-dot" />
          <span className="workspace-label">Demo workspace</span>
          <span className="divider" /> Synthetic data
          <span className="divider source-divider" />
          <a
            className="source-link"
            href="https://github.com/caiquesbrito/SupportFlow"
            target="_blank"
            rel="noreferrer"
          >
            Source <span aria-hidden="true">↗</span>
          </a>
        </div>
      </header>
      <div className="layout">
        <aside className="rail">
          <div className="rail-label">WORKSPACE</div>
          <button
            className={`nav-item ${state.activeTab === "conversation" ? "selected" : ""}`}
            onClick={() => dispatch({ type: "TAB", tab: "conversation" })}
          >
            <span className="navicon">◌</span> Conversation{" "}
            <span className="nav-count">01</span>
          </button>
          <button
            className={`nav-item ${state.activeTab === "tickets" ? "selected" : ""}`}
            onClick={() => dispatch({ type: "TAB", tab: "tickets" })}
          >
            <span className="navicon">▤</span> Tickets{" "}
            <span className="nav-count">{state.tickets.length}</span>
          </button>
          <button
            className={`nav-item ${state.activeTab === "queue" ? "selected" : ""}`}
            onClick={() => dispatch({ type: "TAB", tab: "queue" })}
          >
            <span className="navicon">⇢</span> Handoff queue{" "}
            <span className="nav-count">{state.handoffs.length}</span>
          </button>
          <div className="rail-rule" />
          <div className="rail-label">DEMO CONTEXT</div>
          <div className="context-box">
            <span className="context-dot" />
            {supportUrl ? "Gemini 2.5 Flash Lite" : "Local assistant"}
            <span className="context-sub">
              {supportUrl
                ? "OpenRouter · local fallback"
                : "Naive Bayes · retrieval grounded"}
            </span>
          </div>
          <div className="rail-foot">
            <span className="privacy-icon">◈</span> No real customer data
            <br />
            <small>Session stays in this browser.</small>
            <button
              className="reset"
              onClick={() => {
                if (confirm("Clear this local demo session?")) {
                  localStorage.removeItem(STORE);
                  setShowTicket(false);
                  setShowRefs(false);
                  setTicketSubject("");
                  setOrderId("");
                  setInput("");
                  dispatch({ type: "RESET" });
                }
              }}
            >
              Reset demo session
            </button>
          </div>
        </aside>
        <main className="main">
          <div className="page-head">
            <div>
              <div className="crumb">
                CUSTOMER CARE <span>/</span> {state.activeTab.toUpperCase()}
              </div>
              <h1>
                {state.activeTab === "conversation"
                  ? "Support inbox"
                  : state.activeTab === "tickets"
                    ? "Support tickets"
                    : "Handoff queue"}
              </h1>
              <p>
                {state.activeTab === "conversation"
                  ? "Resolve the customer’s question with the order and policy details at hand."
                  : state.activeTab === "tickets"
                    ? "Tickets opened in this browser session."
                    : "A clear queue of customers waiting for a person."}
              </p>
            </div>
            <button
              className="outline-btn"
              onClick={() => setShowRefs((v) => !v)}
            >
              {showRefs ? "Hide" : "View"} knowledge base <span>↗</span>
            </button>
          </div>
          {showRefs && (
            <section className="kb-strip">
              <div className="kb-title">
                KNOWLEDGE BASE <span>LOCAL · {KB.length} SOURCES</span>
              </div>
              {KB.map((d) => (
                <div key={d.id} className="kb-entry">
                  <b>{d.title}</b>
                  <p>{d.text}</p>
                </div>
              ))}
            </section>
          )}
          {state.activeTab === "conversation" ? (
            <div className="conversation-layout">
              <section className="chat-panel">
                <div className="chat-top">
                  <div className="avatar">h</div>
                  <div>
                    <b>Hearth & Harbor care</b>
                    <span>Store support · Demo agent</span>
                  </div>
                  <span className="secure-pill">
                    <i /> Available
                  </span>
                </div>
                <div
                  className="chat-scroll"
                  ref={transcript}
                  role="log"
                  aria-label="Messages"
                >
                  <div className="day-divider">
                    <span>Today · demo session</span>
                  </div>
                  {state.messages.map((m) => (
                    <article className={`message ${m.role}`} key={m.id}>
                      <div className="msg-avatar">
                        {m.role === "assistant" ? "h" : "Y"}
                      </div>
                      <div className="msg-body">
                        <div className="msg-meta">
                          {m.role === "assistant" ? "Hearth & Harbor" : "You"}{" "}
                          <time>
                            {m.role === "assistant"
                              ? "Support assistant"
                              : "Just now"}
                          </time>
                        </div>
                        <div className="bubble">
                          {m.text.split("\n").map((line, i) => (
                            <React.Fragment key={i}>
                              {line}
                              {i < m.text.split("\n").length - 1 && <br />}
                            </React.Fragment>
                          ))}
                        </div>
                        {m.intent && (
                          <div className="intent-line">
                            <span>ROUTE</span>
                            <b>{m.route ?? m.intent.intent}</b>
                            {m.model ? (
                              <span className="model-label">
                                Model: {m.model}
                              </span>
                            ) : (
                              <>
                                <span className="confidence">
                                  {m.intent.intent} ·{" "}
                                  {Math.round(m.intent.confidence * 100)}%
                                </span>
                                <span className="model-label">
                                  local prediction
                                </span>
                              </>
                            )}
                          </div>
                        )}
                        {m.fallback && (
                          <div className="fallback-note">
                            Local fallback · hosted assistant unavailable
                          </div>
                        )}
                        {m.citations?.length > 0 && (
                          <div className="citation-wrap">
                            <span className="citation-label">GROUNDED IN</span>
                            {m.citations.map((c) => (
                              <span className="citation" key={c.id}>
                                ↗ {c.title}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
                {state.pending && (
                  <div className="confirm-box">
                    <div>
                      <b>
                        {state.pending.kind === "ticket"
                          ? "Open this support ticket?"
                          : "Send this request to the human queue?"}
                      </b>
                      <p>
                        {state.pending.kind === "ticket"
                          ? `${state.pending.details.subject}${state.pending.details.orderId ? ` · ${state.pending.details.orderId}` : ""}`
                          : "A handoff record will be added to the visible demo queue."}
                      </p>
                    </div>
                    <div className="confirm-actions">
                      <button
                        className="cancel-btn"
                        onClick={() => dispatch({ type: "CANCEL" })}
                      >
                        Cancel
                      </button>
                      <button
                        className="confirm-btn"
                        onClick={() =>
                          dispatch({
                            type: "CONFIRM",
                            token: state.pending.token,
                          })
                        }
                      >
                        Confirm{" "}
                        {state.pending.kind === "ticket" ? "ticket" : "handoff"}
                      </button>
                    </div>
                  </div>
                )}
                {showTicket && (
                  <form
                    className="ticket-draft"
                    onSubmit={(e) => {
                      e.preventDefault();
                      prepTicket();
                      setShowTicket(false);
                    }}
                  >
                    <div className="draft-title">
                      <b>Prepare a support ticket</b>
                      <button
                        type="button"
                        aria-label="Close ticket form"
                        onClick={() => setShowTicket(false)}
                      >
                        ×
                      </button>
                    </div>
                    <label>
                      What do you need help with?
                      <input
                        required
                        maxLength="120"
                        value={ticketSubject}
                        onChange={(e) => setTicketSubject(e.target.value)}
                        placeholder="e.g. Delivery update request"
                      />
                    </label>
                    <label>
                      Sample order number <span>(optional)</span>
                      <input
                        maxLength="16"
                        value={orderId}
                        onChange={(e) => setOrderId(e.target.value)}
                        placeholder="e.g. SF-20481"
                      />
                    </label>
                    <button
                      className="confirm-btn"
                      type="submit"
                      disabled={!!state.pending}
                    >
                      Review before opening
                    </button>
                  </form>
                )}
                <div className="privacy-notice">
                  {supportUrl ? (
                    <>
                      Hosted support is on. Messages you send are sent to
                      OpenRouter for AI processing. Don’t include personal,
                      payment, or sensitive information.
                      {requesting && " · Getting a hosted answer…"}
                    </>
                  ) : (
                    <>
                      Messages stay in this browser.{" "}
                      <a href="https://caiquesbrito-ai.higgsfield.app/SupportFlow/">
                        Chat with Gemini instead (sign in)
                      </a>
                    </>
                  )}
                </div>
                <div className="composer">
                  <div className="composer-line">
                    <input
                      maxLength={600}
                      disabled={!!state.pending || requesting}
                      aria-label="Message support"
                      placeholder="Write a message…"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) =>
                        e.key === "Enter" &&
                        !e.shiftKey &&
                        (e.preventDefault(), send())
                      }
                    />
                    <button
                      aria-label="Send message"
                      className="send-btn"
                      onClick={() => send(input)}
                      disabled={!!state.pending || requesting || !input.trim()}
                    >
                      ↑
                    </button>
                  </div>
                  <div className="composer-foot">
                    <span>Try a sample</span>
                    <div className="suggestions" inert={!!state.pending}>
                      <button onClick={() => send("Track order SF-20481")}>
                        Track SF-20481
                      </button>
                      <button
                        onClick={() => send("What is your return window?")}
                      >
                        Return policy
                      </button>
                      <button onClick={() => send("Show me your products")}>
                        Browse products
                      </button>
                      <button onClick={() => setShowTicket((v) => !v)}>
                        + Ticket
                      </button>
                    </div>
                    <span className="enter-hint">↵ Send</span>
                  </div>
                </div>
              </section>
              <aside className="details-panel">
                <div className="detail-head">
                  <span>LIVE CONTEXT</span>
                  <span className="context-live">
                    <i />
                    ACTIVE
                  </span>
                </div>
                <div className="detail-section">
                  <div className="section-title">
                    SAMPLE ORDERS <span>3</span>
                  </div>
                  {ORDERS.map((o) => (
                    <button
                      disabled={!!state.pending}
                      className="order-row"
                      key={o.id}
                      onClick={() => send(`Check order ${o.id}`)}
                    >
                      <span
                        className={`order-icon ${o.status === "Delivered" ? "delivered" : ""}`}
                      >
                        ⌑
                      </span>
                      <span className="order-info">
                        <b>{o.id}</b>
                        <small>{o.item}</small>
                      </span>
                      <span
                        className={`status ${o.status.toLowerCase().replace(" ", "-")}`}
                      >
                        {o.status}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="detail-section products-section">
                  <div className="section-title">
                    CATALOG SNAPSHOT <span>3</span>
                  </div>
                  {PRODUCTS.map((p) => (
                    <div className="product-row" key={p.sku}>
                      <div className="product-swatch">
                        {p.sku.split("-")[0].slice(0, 1)}
                      </div>
                      <div className="product-info">
                        <b>{p.name}</b>
                        <small>
                          {p.sku} · {p.price}
                        </small>
                      </div>
                      <button
                        disabled={!!state.pending}
                        aria-label={`Ask about ${p.name}`}
                        onClick={() => send(`Tell me about ${p.name}`)}
                      >
                        ↗
                      </button>
                    </div>
                  ))}
                </div>
                <div className="model-card">
                  <div className="model-heading">
                    <span className="spark">✳</span> How the assistant works
                  </div>
                  <div className="pipeline">
                    <span>Message</span>
                    <i>→</i>
                    <span>{supportUrl ? "OpenRouter" : "Naive Bayes"}</span>
                    <i>→</i>
                    <span>Grounded reply</span>
                  </div>
                  <p>
                    {supportUrl
                      ? "Hosted model replies are grounded in store support data, with the serving model shown on each answer."
                      : "Local mode uses the demo classifier and retrieval. No hosted model or API is called."}
                  </p>
                  <button onClick={() => setShowRefs(true)}>
                    Inspect source documents <span>↗</span>
                  </button>
                </div>
                <button
                  className="handoff-action"
                  onClick={prepHandoff}
                  disabled={!!state.pending}
                >
                  <span>⇢</span> Request a human handoff
                </button>
                <p className="demo-note">
                  Demo only — no real support team is connected.
                </p>
              </aside>
            </div>
          ) : state.activeTab === "tickets" ? (
            <section className="list-view">
              <div className="list-toolbar">
                <div>
                  <b>
                    {state.tickets.length} open ticket
                    {state.tickets.length === 1 ? "" : "s"}
                  </b>
                  <span>Records created during this session</span>
                </div>
                <button
                  className="solid-btn"
                  disabled={!!state.pending}
                  onClick={() => {
                    setTicketSubject("");
                    setOrderId("");
                    setShowTicket(true);
                    dispatch({ type: "TAB", tab: "conversation" });
                  }}
                >
                  + New ticket
                </button>
              </div>
              {state.tickets.length ? (
                state.tickets.map((t) => (
                  <div className="table-row" key={t.token}>
                    <span className="ticket-id">{t.id}</span>
                    <b>{t.subject}</b>
                    <span>{t.orderId || "No order linked"}</span>
                    <span className="status open">{t.status}</span>
                  </div>
                ))
              ) : (
                <div className="empty-state">
                  <span>▤</span>
                  <h2>No tickets yet</h2>
                  <p>
                    Create a ticket after describing the issue. You’ll confirm
                    before it’s added.
                  </p>
                  <button
                    className="solid-btn"
                    onClick={() =>
                      dispatch({ type: "TAB", tab: "conversation" })
                    }
                  >
                    Start a conversation
                  </button>
                </div>
              )}
            </section>
          ) : (
            <section className="list-view">
              <div className="list-toolbar">
                <div>
                  <b>{state.handoffs.length} waiting in queue</b>
                  <span>Synthetic records · no live agent integration</span>
                </div>
                <button
                  className="solid-btn"
                  disabled={!!state.pending}
                  onClick={prepHandoff}
                >
                  + Request handoff
                </button>
              </div>
              {state.handoffs.length ? (
                state.handoffs.map((h) => (
                  <div className="table-row" key={h.token}>
                    <span className="ticket-id">{h.id}</span>
                    <b>{h.reason}</b>
                    <span>{h.channel}</span>
                    <span className="status preparing">{h.status}</span>
                  </div>
                ))
              ) : (
                <div className="empty-state">
                  <span>⇢</span>
                  <h2>The queue is clear</h2>
                  <p>
                    Customer requests for a human operator will appear here
                    after confirmation.
                  </p>
                  <button
                    className="solid-btn"
                    onClick={() =>
                      dispatch({ type: "TAB", tab: "conversation" })
                    }
                  >
                    Return to conversation
                  </button>
                </div>
              )}
            </section>
          )}
          <footer className="footer">
            <span>
              SupportFlow sandbox <i>·</i> An independent AI engineer portfolio
              project
            </span>
            <span>
              {supportUrl
                ? "Hosted AI · OpenRouter · Synthetic sample data"
                : "Local mode · No API keys · Synthetic sample data"}
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
