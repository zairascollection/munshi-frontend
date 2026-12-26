import { useState } from "react";
import { trackOrder } from "./api";
import { COLORS } from "./theme";
import ThemeToggle from "./ThemeToggle";

// Public page — opened from a link like  https://<app>/?track=1  (no login).
// The customer types their order number and phone number and sees where
// the parcel is. Only a few harmless fields are returned by the server.
const STEPS = ["Pending", "Shipped", "Delivered"];
const LABEL = { Pending: "Order mil gaya", Shipped: "Dispatch ho gaya", Delivered: "Deliver ho gaya", Returned: "Wapis aa gaya" };

export default function TrackPage() {
  const params = new URLSearchParams(window.location.search);
  const [order, setOrder] = useState(params.get("order") || "");
  const [phone, setPhone] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setResult(null); setLoading(true);
    try { setResult(await trackOrder(order.trim(), phone.trim())); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  const idx = result ? STEPS.indexOf(result.status) : -1;
  const input = { background: COLORS.surface2, border: `1px solid ${COLORS.border}`, color: COLORS.text, padding: "12px 12px", borderRadius: 10, fontSize: 16, fontFamily: "inherit", width: "100%", boxSizing: "border-box" };

  return (
    <div style={{ background: COLORS.bg, minHeight: "100dvh", padding: 16, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', sans-serif", color: COLORS.text }}>
      <div style={{ width: "100%", maxWidth: 400 }}>
        <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: 24 }}>
          <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 20, textAlign: "center" }}>Zaira's Collection</div>
          <div style={{ fontSize: 13, color: COLORS.textFaint, textAlign: "center", marginBottom: 18 }}>Apna order track karein</div>
          <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <input style={input} placeholder="Order number (jaise INV-12345)" value={order} onChange={(e) => setOrder(e.target.value)} required />
            <input style={input} type="tel" inputMode="tel" placeholder="Order par likha phone number" value={phone} onChange={(e) => setPhone(e.target.value)} required />
            <button disabled={loading} style={{ background: COLORS.accent, color: COLORS.onAccent, border: "none", padding: "13px", borderRadius: 10, fontSize: 15, fontWeight: 700, cursor: "pointer", opacity: loading ? 0.7 : 1 }}>
              {loading ? "Dhoond rahe hain..." : "Track karein"}
            </button>
          </form>
          {error && <div style={{ marginTop: 14, padding: "10px 12px", borderRadius: 10, background: COLORS.negativeDim, color: COLORS.negative, fontSize: 13 }}>{error}</div>}
          {result && (
            <div style={{ marginTop: 18 }}>
              <div style={{ fontSize: 13, color: COLORS.textDim }}>{result.customer ? `${result.customer}, ` : ""}aap ka order <b style={{ color: COLORS.text }}>{result.orderNo}</b></div>
              <div style={{ fontSize: 12.5, color: COLORS.textFaint, margin: "4px 0 14px" }}>{result.product}</div>
              {result.status === "Returned" ? (
                <div style={{ padding: "10px 12px", borderRadius: 10, background: COLORS.negativeDim, color: COLORS.negative, fontSize: 13.5, fontWeight: 600 }}>{LABEL.Returned}</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {STEPS.map((s, i) => (
                    <div key={s} style={{ display: "flex", alignItems: "center", gap: 10, opacity: i <= idx ? 1 : 0.4 }}>
                      <div style={{ width: 22, height: 22, borderRadius: 99, background: i <= idx ? COLORS.positive : COLORS.surface2, color: "#fff", fontSize: 12, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>{i <= idx ? "✓" : ""}</div>
                      <div style={{ fontSize: 14, fontWeight: i === idx ? 700 : 500 }}>{LABEL[s]}</div>
                    </div>
                  ))}
                </div>
              )}
              {(result.courier || result.tracking) && (
                <div style={{ marginTop: 14, padding: "10px 12px", borderRadius: 10, background: COLORS.surface2, fontSize: 13 }}>
                  {result.courier && <div>Courier: <b>{result.courier}</b></div>}
                  {result.tracking && <div>Tracking no: <b>{result.tracking}</b></div>}
                </div>
              )}
            </div>
          )}
        </div>
        <div style={{ marginTop: 12 }}><ThemeToggle /></div>
      </div>
    </div>
  );
}
