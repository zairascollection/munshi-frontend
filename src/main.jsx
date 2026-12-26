import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import TrackPage from "./Track.jsx";
import { reportClientError } from "./api";
import "./theme"; // applies the saved Dark / Light choice before first paint

// ?track=1 opens the public "where is my order" page — no login needed.
const isTrack = new URLSearchParams(window.location.search).has("track");

// Every crash is sent to the owner's "App ki errors" list. Repeats are
// dropped and the total is capped, so one broken screen can't flood it.
const seen = new Map();
let sent = 0;
function report(message, stack) {
  const msg = String(message || "").slice(0, 300);
  if (!msg || /ResizeObserver|Script error|M_ID/i.test(msg)) return;
  const now = Date.now();
  if (now - (seen.get(msg) || 0) < 60000 || sent >= 8) return;
  seen.set(msg, now); sent += 1;
  let user = "";
  try { user = localStorage.getItem("munshi-user-label") || ""; } catch { /* ignore */ }
  reportClientError({ message: msg, stack, page: window.location.pathname + window.location.search, user, build: window.__MUNSHI_BUILD__ || "" });
}
// Errors thrown by a browser extension or another site's injected script
// are not ours and cannot be fixed here — only report what comes from this app.
const isForeign = (e) => {
  try { return Boolean(e.filename) && !String(e.filename).startsWith(window.location.origin); } catch { return false; }
};
window.addEventListener("error", (e) => { if (!isForeign(e)) report(e.message, e.error && e.error.stack); });
window.addEventListener("unhandledrejection", (e) => report(e.reason && (e.reason.message || e.reason), e.reason && e.reason.stack));

// If a screen throws while rendering, show a plain message instead of a
// blank page, and report it.
class Boundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { report(error && error.message, error && error.stack); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, background: "var(--mn-bg)", color: "var(--mn-text)", fontFamily: "'Inter', sans-serif", textAlign: "center" }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Kuch ghalat ho gaya</div>
          <div style={{ fontSize: 13.5, color: "var(--mn-textDim)", marginBottom: 16 }}>Ye ghalti owner ko khud bata di gayi hai. Page dobara kholein.</div>
          <button onClick={() => window.location.reload()} style={{ background: "var(--mn-accent)", color: "var(--mn-onAccent)", border: "none", padding: "11px 20px", borderRadius: 10, fontSize: 15, fontWeight: 700, cursor: "pointer" }}>Dobara kholein</button>
        </div>
      </div>
    );
  }
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Boundary>{isTrack ? <TrackPage /> : <App />}</Boundary>
  </React.StrictMode>
);
