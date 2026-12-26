// Shared palette and money formatter — imported by App.jsx, Login.jsx and Charts.jsx.
// Every colour is a CSS variable so Dark / Light can switch instantly with
// no re-render: the variables are defined below and swapped by data-theme.
const VARS = {
  // Black and gold.
  dark: {
    bg: "#0A0A0B", surface: "#131315", surface2: "#1C1B1E", border: "#2D2A22", borderSoft: "#211F1C",
    text: "#F4EFE3", textDim: "#AAA392", textFaint: "#757062",
    accent: "#D4AF37", accentDim: "#2C2610", onAccent: "#17120A",
    positive: "#3FB68A", positiveDim: "#12301F",
    negative: "#E2574C", negativeDim: "#38201D",
    info: "#5B9BD5", infoDim: "#1A2838",
    overlay: "rgba(0,0,0,0.65)",
  },
  light: {
    bg: "#FAF7EF", surface: "#FFFFFF", surface2: "#F3EEDF", border: "#E0D8C3", borderSoft: "#EDE7D6",
    text: "#17130A", textDim: "#5C5543", textFaint: "#857D68",
    accent: "#8F6B07", accentDim: "#F6EBC8", onAccent: "#FFFFFF",
    positive: "#1E8F67", positiveDim: "#D8F1E7",
    negative: "#CC3B30", negativeDim: "#FBE0DD",
    info: "#2F78C0", infoDim: "#DCEAF7",
    overlay: "rgba(23,19,10,0.4)",
  },
};

export const COLORS = Object.fromEntries(Object.keys(VARS.dark).map((k) => [k, `var(--mn-${k})`]));

export const CHART_COLORS = ["#D4AF37", "#5B9BD5", "#3FB68A", "#E2574C", "#9B7EDE", "#4FC3C7"];

const KEY = "munshi-theme";
const css = (t) => Object.entries(VARS[t]).map(([k, v]) => `--mn-${k}:${v};`).join("");

function injectStyles() {
  if (typeof document === "undefined" || document.getElementById("mn-theme-vars")) return;
  const el = document.createElement("style");
  el.id = "mn-theme-vars";
  el.textContent =
    `:root{${css("dark")}color-scheme:dark;}` +
    `:root[data-theme="light"]{${css("light")}color-scheme:light;}` +
    `body{background:var(--mn-bg);margin:0;transition:background .2s ease;}`;
  document.head.appendChild(el);
}

export function getTheme() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch { /* storage can be blocked — fall through */ }
  return "dark";
}

export function setTheme(t) {
  injectStyles();
  document.documentElement.setAttribute("data-theme", t);
  try { localStorage.setItem(KEY, t); } catch { /* ignore */ }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", VARS[t].bg);
}

injectStyles();
if (typeof document !== "undefined") setTheme(getTheme());

export const fmt = (n) =>
  "Rs " + Math.round(Number(n) || 0).toLocaleString("en-PK");
