import { useState } from "react";
import { login, login2fa, setToken } from "./api";
import { COLORS } from "./theme";
import ThemeToggle from "./ThemeToggle";


function LogoMark({ size = 44 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" style={{ flexShrink: 0 }}>
      <circle cx="20" cy="20" r="19" fill={COLORS.surface2} stroke={COLORS.accent} strokeWidth="1.4" />
      <circle cx="20" cy="20" r="15.5" fill="none" stroke={COLORS.accent} strokeWidth="0.6" opacity="0.5" />
      <text x="20" y="27" textAnchor="middle" fontFamily="'Space Grotesk', serif" fontSize="18" fontWeight="700" fill={COLORS.accent}>
        Z
      </text>
      <circle cx="20" cy="9.5" r="1.1" fill={COLORS.accent} />
    </svg>
  );
}

export default function Login({ onLoggedIn }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const r = challenge ? await login2fa(challenge, code) : await login(email.trim(), password);
      if (r.need2fa) { setChallenge(r.challenge); setCode(""); return; }
      setToken(r.token);
      onLoggedIn(r.user);
    } catch (err) {
      setError(err.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ background: COLORS.bg, minHeight: "100dvh", padding: "16px", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', sans-serif", color: COLORS.text }}>
      <form onSubmit={submit} style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: 28, width: "100%", maxWidth: 360 }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
          <LogoMark size={48} />
        </div>
        <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 19, marginBottom: 4, textAlign: "center" }}>Zaira's Collection</div>
        <div style={{ fontSize: 12.5, color: COLORS.textFaint, marginBottom: 22, textAlign: "center" }}>Sign in to Munshi</div>

        {challenge ? (
          <>
            <div style={{ fontSize: 13, marginBottom: 10 }}>Authenticator app ka 6 hindson wala code likhein (ya recovery code).</div>
            <input
              inputMode="numeric" autoFocus value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456"
              style={{ width: "100%", background: COLORS.surface2, border: `1px solid ${COLORS.border}`, color: COLORS.text, padding: "10px", borderRadius: 6, fontSize: 18, letterSpacing: 3, marginBottom: 14, boxSizing: "border-box", textAlign: "center" }}
            />
          </>
        ) : (<>
        <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Email</label>
        <input
          type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)}
          style={{ width: "100%", background: COLORS.surface2, border: `1px solid ${COLORS.border}`, color: COLORS.text, padding: "9px 10px", borderRadius: 6, fontSize: 13, marginBottom: 14, boxSizing: "border-box" }}
        />

        <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Password</label>
        <input
          type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
          style={{ width: "100%", background: COLORS.surface2, border: `1px solid ${COLORS.border}`, color: COLORS.text, padding: "9px 10px", borderRadius: 6, fontSize: 13, marginBottom: 14, boxSizing: "border-box" }}
        />
        </>)}

        {error && <div style={{ color: COLORS.negative, fontSize: 12, marginBottom: 12 }}>{error}</div>}

        <button
          type="submit" disabled={loading}
          style={{ width: "100%", background: COLORS.accent, color: COLORS.onAccent, border: "none", padding: "10px 14px", borderRadius: 6, fontSize: 13.5, fontWeight: 600, cursor: loading ? "default" : "pointer", opacity: loading ? 0.7 : 1 }}
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>
        <div style={{ marginTop: 14 }}><ThemeToggle /></div>
        <a href="/?track=1" style={{ display: "block", textAlign: "center", marginTop: 12, fontSize: 12, color: COLORS.textFaint }}>Customer hain? Apna order track karein</a>
      </form>
    </div>
  );
}
