import { useState, useEffect, useMemo, useCallback, useRef, Fragment, lazy, Suspense } from "react";
import {
  LayoutGrid, Boxes, Truck, Users, Wallet, Share2, Plus, Trash2,
  TrendingUp, TrendingDown, AlertTriangle, Search, X, ChevronRight,
  BarChart3, ImageIcon, ShieldCheck, User, Receipt, Minus, Printer, BookUser,
  Landmark, ScanLine, LogOut, RefreshCw, Pencil, Undo2, Megaphone,
  Settings as SettingsIcon, CalendarDays, FileText, History as HistoryIcon,
  MessageCircle, Truck as TruckIcon, PackagePlus, Factory, Menu, ShieldAlert, Check, Bell,
  PackageCheck, UserCheck, ChevronDown, Tag, Camera, Gift, Send,
} from "lucide-react";
import ThemeToggle from "./ThemeToggle";
import Login from "./Login";
import { COLORS, CHART_COLORS, fmt } from "./theme";
import { initialFormValues, diffForSync, createPayload, REMOVE_FILE, isTempId, duplicateNameWarning } from "./sync";

// recharts is loaded on demand — only the two screens that draw charts pay
// for it, and the rest of the app starts without waiting on 150 KB.
const RevenueProfitTrend = lazy(() => import("./Charts").then((m) => ({ default: m.RevenueProfitTrend })));
const OrdersByStatus = lazy(() => import("./Charts").then((m) => ({ default: m.OrdersByStatus })));
const StockByCategory = lazy(() => import("./Charts").then((m) => ({ default: m.StockByCategory })));
const DailyProfitTrend = lazy(() => import("./Charts").then((m) => ({ default: m.DailyProfitTrend })));

// Shown for the fraction of a second while the chart bundle arrives.
function ChartFallback() {
  return (
    <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: COLORS.textFaint, fontSize: 12.5 }}>
      Chart load ho raha hai...
    </div>
  );
}
import {
  api, getToken, setToken, me, syncWooCommerce, createUser, listUsers, removeUser,
  changePassword, sendLowStockAlert, getAuditLog, getAuditPeople, getVersion, setOrderItems,
  listSupplierReturns, getSupplierReturn, createSupplierReturn, updateSupplierReturn, removeSupplierReturn,
  savePurchaseBill, saveSupplierReturnBill, applyReturnStock,
  getDailyReport, getMyReports, saveDailyReport, getPerformance, getWaTemplates, saveWaTemplates,
  returnOrder, getSettings, saveSettings, getAnalytics, getMonthlySheet, getSavedSheets,
  listCustomers, customerRisk, saveCustomer,
  listPurchases, getPurchase, createPurchase, receivePurchase, removePurchase,
  whatsappHealth, sendConfirmation, sendConfirmationBulk, setConfirmationStatus, sendDigestNow,
  pushStockToWebsite, API_BASE_URL,
  listPayments, addPayment, removePayment, undoReturn,
  listConsignments, getConsignment, createConsignment, settleConsignment, removeConsignment, listSellers,
  getDailySummary, emailDailySummary, redeemPoints, undoAuditEntry,
  backupStatus, backupEmailStatus, sendBackupEmail, downloadBackup, restoreBackup,
  billItems, billMine, billCreate, getAttendance, setAttendance, setChangeReason,
  getClientErrors, clearClientErrors,
  getPendingPayments, sendPendingReminders, downloadStatementPdf,
  twoFaStatus, twoFaSetup, twoFaEnable, twoFaDisable, pushKey, pushSubscribe, pushTest, mediaStatus, mediaMigrate,
  getCommissions, getMyCommission, saveCommission, getSupplierLedger, getSupplierLedgerDetail, runWinbackNow,
  punchMe, punchRegisterOptions, punchRegister, punchRemoveFingerprints, punchOptions, punchSubmit, punchDay,
  boardNotifications, boardMessages, sendBoardMessage,
  listStockCounts, startStockCount, getStockCount, saveStockCountLines, finishStockCount, deleteStockCount,
  listBoard, boardUnread, createBoardPost, deleteBoardPost, ackBoardPost, doneBoardPost,
  getAlerts, downloadReportPdf, sendReportNow, listCustomerMessages, runRemindersNow, boardPeople,
} from "./api";
import { barcodeSvg } from "./barcode";



// Asks "kyun?" before an edit or delete and hands the answer to the API so
// the change history can show it. Returns false if they cancel or leave it
// empty, and the caller then stops.
function askReason(question) {
  const r = window.prompt(`${question}\n(Wajah likhna zaroori hai — owner ki History mein dikhegi)`);
  if (r === null) return false;
  if (!r.trim()) { window.alert("Wajah likhe baghair save nahi ho sakta."); return false; }
  setChangeReason(r.trim());
  return true;
}

const genId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// Local date, not UTC: in Pakistan (UTC+5) the UTC date is still "yesterday"
// until 5 am, which stamped early-morning bills with the wrong day.
const todayISO = () => new Date().toLocaleDateString("en-CA");

const paymentStatusOf = (o) => {
  const paid = Number(o.amountPaid || 0);
  const total = Number(o.sell || 0);
  if (total <= 0) return "Pending";
  if (paid >= total) return "Paid";
  if (paid > 0) return "Partial";
  return "Pending";
};
const amountDueOf = (o) => Math.max(0, Number(o.sell || 0) - Number(o.amountPaid || 0));

// Bump this whenever a build goes out. It is shown in the sidebar so a
// device running yesterday's app can be spotted in one look.
const APP_BUILD = "2026-12-28d";
if (typeof window !== "undefined") window.__MUNSHI_BUILD__ = APP_BUILD;

const NAV = [
  { id: "dashboard", label: "Dashboard", icon: LayoutGrid, ownerOnly: false },
  { id: "pos", label: "POS / Billing", icon: Receipt, ownerOnly: false },
  { id: "inventory", label: "Inventory", icon: Boxes, ownerOnly: false },
  { id: "orders", label: "Orders & parcels", icon: Truck, ownerOnly: false },
  { id: "customers", label: "Customers", icon: BookUser, ownerOnly: false },
  { id: "employees", label: "Employees", icon: Users, ownerOnly: false },
  { id: "returns", label: "Returns", icon: Undo2, ownerOnly: false },
  { id: "daily", label: "Daily report", icon: FileText, ownerOnly: false },
  { id: "board", label: "Team board", icon: Megaphone, ownerOnly: false },
  { id: "punch", label: "Meri hazri", icon: UserCheck, ownerOnly: false },
  { id: "commission", label: "Commission & target", icon: TrendingUp, ownerOnly: true, managerOk: true },
  { id: "supplierledger", label: "Supplier hisaab", icon: Factory, ownerOnly: true, managerOk: true },
  { id: "stockcount", label: "Stock gin'na", icon: Boxes, ownerOnly: true, managerOk: true },
  { id: "dayclose", label: "Day close", icon: CalendarDays, ownerOnly: true, managerOk: true },
  { id: "labels", label: "Barcode labels", icon: Tag, ownerOnly: false },
  { id: "insights", label: "Insights", icon: TrendingUp, ownerOnly: true, managerOk: true },
  { id: "attendance", label: "Attendance", icon: UserCheck, ownerOnly: true, managerOk: true },
  { id: "consignments", label: "Stock diya hua", icon: PackageCheck, ownerOnly: false },
  { id: "billsview", label: "Bills & analysis", icon: Receipt, ownerOnly: true, managerOk: true },
  { id: "supplierReturns", label: "Wholesaler ko wapis", icon: Undo2, ownerOnly: true, managerOk: true },
  { id: "reports", label: "Reports", icon: BarChart3, ownerOnly: false },
  { id: "profit", label: "Profit tracker", icon: TrendingUp, ownerOnly: true, managerOk: true },
  { id: "monthly", label: "Monthly sheet", icon: CalendarDays, ownerOnly: true, managerOk: true },
  { id: "adspend", label: "Ad spend", icon: Megaphone, ownerOnly: true, managerOk: true },
  { id: "purchases", label: "Purchases", icon: PackagePlus, ownerOnly: true, managerOk: true },
  { id: "suppliers", label: "Suppliers", icon: Factory, ownerOnly: true, managerOk: true },
  { id: "finance", label: "Finance", icon: Wallet, ownerOnly: true, managerOk: true },
  { id: "accounts", label: "Accounts", icon: Landmark, ownerOnly: true, managerOk: true },
  { id: "expenses", label: "Expenses", icon: TrendingDown, ownerOnly: true, managerOk: true },
  { id: "affiliates", label: "Affiliates", icon: Share2, ownerOnly: true, managerOk: true },
  { id: "team", label: "Team", icon: Users, ownerOnly: true },
  { id: "settings", label: "Cost settings", icon: SettingsIcon, ownerOnly: true, managerOk: true },
  { id: "history", label: "Change history", icon: HistoryIcon, ownerOnly: true },
];

// Sidebar sections — with 15 screens a flat list is hard to scan, so the
// nav is grouped by what you're actually trying to do.
// Couriers offered when booking a parcel. A different one can still be typed.
const COURIERS = ["TCS", "Leopards", "PostEx", "M&P (Muhammadi)", "Trax", "BlueEx", "Call Courier", "Daewoo Express", "Pakistan Post", "Rider (apna)", "Self delivery / Haath se", "Other"];

const NAV_SECTIONS = [
  { title: "Daily kaam", ids: ["pos", "inventory", "orders", "returns", "customers", "daily", "board", "punch", "dayclose", "insights"] },
  { title: "Stock aana / jana", ids: ["purchases", "supplierledger", "billsview", "consignments", "stockcount"] },
  { title: "Paisa", ids: ["profit", "commission", "reports", "finance", "expenses"] },
  { title: "Log & settings", ids: ["employees", "team", "settings", "history"] },
  // Rarely-used screens are tucked away so the daily list stays short.
  { title: "Zyada", ids: ["labels", "suppliers", "supplierReturns", "monthly", "accounts", "adspend", "attendance", "affiliates"] },
];


// Mirrors the server: managers can delete too, and every delete is written
// to the change history under their name.
const canDelete = (role) => role === "owner" || role === "manager";

const accountName = (accounts, id) => ((accounts || []).find((a) => a.id === id) || {}).name || "—";

// Phone/tablet detection. The whole app was built desktop-first, so
// instead of rewriting every screen the layout switches to a slide-over
// sidebar and tables get horizontal scroll wrappers below this width.
function useIsMobile(breakpoint = 820) {
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < breakpoint : false
  );
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < breakpoint);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [breakpoint]);
  return isMobile;
}

// Resources fetched on login. Owner-only ones are skipped for staff
// (the backend would 403 them anyway — no point making the calls).
// Nothing is withheld from a manager any more — they run the shop. The
// safeguard is that every change they make is written to the owner's
// change history with their name on it, not that screens are hidden.
const OWNER_ONLY_KEYS = new Set();
const MANAGER_OK_KEYS = new Set(["expenses", "affiliates", "ad-spend", "suppliers"]);
const ALL_KEYS = ["inventory", "orders", "employees", "affiliates", "accounts", "expenses", "ad-spend", "suppliers"];

export default function App() {
  const [user, setUser] = useState(null); // { id, name, email, role } once logged in
  const [authChecked, setAuthChecked] = useState(false);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState("dashboard");
  const [data, setData] = useState({ inventory: [], orders: [], employees: [], affiliates: [], accounts: [], expenses: [], "ad-spend": [], suppliers: [] });
  const [settings, setSettings] = useState({ default_delivery_charge: 0, default_return_charge: 0, cash_handling_pct: 0, tax_pct: 0, packaging_cost: 0 });
  const [toast, setToast] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [changingPw, setChangingPw] = useState(false);
  const isMobile = useIsMobile();
  const [navOpen, setNavOpen] = useState(false);
  const [posPrefill, setPosPrefill] = useState(null);
  useEffect(() => {
    try { localStorage.setItem("munshi-user-label", user ? `${user.name} (${user.role})` : ""); } catch { /* ignore */ }
  }, [user]);
  // Queue of list changes waiting to be pushed to the server — see update().
  const pendingSync = useRef([]);

  // Failure messages stay up much longer than confirmations. A "save nahi
  // hua" that disappears in two seconds is worse than no message at all —
  // the item looks saved and is gone after the next refresh.
  const toastTimer = useRef(null);
  const notify = (msg) => {
    const isError = /nahi|fail|error|nhi|couldn't|khali|maujood|qabool/i.test(String(msg || ""));
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), isError ? 8000 : 2200);
  };

  // Restore session from a saved token on page load.
  useEffect(() => {
    (async () => {
      const token = getToken();
      if (token) {
        try {
          const { user: u } = await me();
          setUser(u);
        } catch {
          setToken(null); // token expired/invalid
        }
      }
      setAuthChecked(true);
    })();
  }, []);

  // Inventory and orders drive the dashboard, POS and the first few tabs.
  // Everything else can arrive a moment later without anyone noticing.
  const PRIMARY_KEYS = ["inventory", "orders"];

  const [, setWaTick] = useState(0);
  useEffect(() => {
    if (!user) return;
    getWaTemplates().then((r) => { setWaTemplates(r.templates); setWaTick((n) => n + 1); }).catch(() => {});
  }, [user]);

  const loadAll = useCallback(async (role) => {
    const keys = ALL_KEYS.filter((k) => role === "owner" || (role === "manager" && !OWNER_ONLY_KEYS.has(k)) || (!OWNER_ONLY_KEYS.has(k) && !MANAGER_OK_KEYS.has(k)));
    const primary = keys.filter((k) => PRIMARY_KEYS.includes(k));
    const rest = keys.filter((k) => !PRIMARY_KEYS.includes(k));

    const apply = (ks, results) => setData((d) => {
      const next = { ...d };
      ks.forEach((k, i) => { next[k] = results[i]; });
      return next;
    });

    // Fire every request at once — the second group isn't waiting on the
    // first, we just stop blocking the screen once the first group lands.
    const restPromise = Promise.all(rest.map((k) => api.list(k).catch(() => [])));
    const primaryResults = await Promise.all(primary.map((k) => api.list(k).catch(() => [])));
    apply(primary, primaryResults);
    setReady(true);

    apply(rest, await restPromise);
  }, []);

  useEffect(() => {
    if (user && user.role !== "biller" && user.role !== "worker") loadAll(user.role);
  }, [user, loadAll]);

  // COD charge defaults — read by everyone so POS/Orders can pre-fill them.
  useEffect(() => {
    if (!user || user.role === "biller" || user.role === "worker") return;
    getSettings().then(setSettings).catch(() => {});
  }, [user]);

  const role = user?.role || "staff";
  const logout = () => { setToken(null); setUser(null); };

  // Diff-based sync: apply the same list-transform functions the UI already
  // uses (add/edit/delete via array ops), then push whatever changed to the
  // API in the background. Keeps every downstream component's code exactly
  // as it was in the window.storage version — only this function changed.
  // The server calls happen OUTSIDE the state updater. React may run an
  // updater more than once for a single change, and doing the saving in
  // there meant a double-click could fire two creates or two deletes.
  const update = (key, fn) => {
    setData((d) => {
      const oldList = d[key] || [];
      const newList = fn(oldList);
      pendingSync.current.push({ key, oldList, newList });
      return { ...d, [key]: newList };
    });
  };

  // Drains whatever the last render queued, once, after it has committed.
  useEffect(() => {
    if (pendingSync.current.length === 0) return;
    const queued = pendingSync.current;
    pendingSync.current = [];
    queued.forEach(({ key, oldList, newList }) => reconcile(key, oldList, newList));
  });

  // Staff may make bills and sell stock; adding, editing and deleting
  // records is for the owner and manager. The server enforces the same rule.
  const staffMayDo = (key, oldList, newList) => {
    const oldIds = new Set(oldList.map((x) => x.id));
    const newIds = new Set(newList.map((x) => x.id));
    if (key === "orders") {
      if (oldList.some((x) => !newIds.has(x.id))) return false;
      return newList.every((x) => {
        if (!oldIds.has(x.id)) return true;
        const b = oldList.find((o) => o.id === x.id);
        return Object.keys(diffForSync(b, x)).length === 0;
      });
    }
    if (key === "inventory") {
      if (newList.length !== oldList.length) return false;
      return newList.every((x) => {
        const b = oldList.find((o) => o.id === x.id);
        if (!b) return false;
        const patch = diffForSync(b, x);
        const keys = Object.keys(patch);
        return keys.length === 0 || (keys.length === 1 && keys[0] === "quantity" && Number(x.quantity) <= Number(b.quantity));
      });
    }
    return false;
  };

  const reconcile = (key, oldList, newList) => {
    if (role === "staff" && !staffMayDo(key, oldList, newList)) {
      notify("Sirf owner ya manager add / edit / delete kar sakta hai");
      loadAll(role);
      return;
    }
    const oldIds = new Set(oldList.map((x) => x.id));
    const newIds = new Set(newList.map((x) => x.id));

    oldList.forEach((item) => {
      if (!newIds.has(item.id)) {
        // A row whose create never succeeded only exists on screen, so
        // there is nothing on the server to delete.
        if (isTempId(item.id)) return;
        if (key === "inventory" || key === "orders") {
          if (!askReason(`"${item.name || item.orderNo || "Record"}" delete kyun kar rahe hain?`)) {
            setData((d) => ({ ...d, [key]: [...(d[key] || []), item] }));
            return;
          }
        }
        api.remove(key, item.id).catch((err) => {
          notify(`Delete nahi hua: ${err.message}`);
          // Put it back rather than leaving the screen showing something
          // that still exists on the server.
          setData((d) => ({ ...d, [key]: [...(d[key] || []), item] }));
        });
      }
    });

    newList.forEach((item) => {
      if (!oldIds.has(item.id)) {
        const tempId = item.id;
        api.create(key, createPayload(item))
          .then((created) => {
            setData((d) => ({
              ...d,
              [key]: d[key].map((x) => (x.id === tempId ? { ...x, ...created } : x)),
            }));
          })
          .catch((err) => {
            notify(`Save nahi hua: ${err.message}`);
            // Take the row back off the screen. Leaving it there is worse
            // than losing it: the shopkeeper thinks it is saved, and every
            // later edit or delete silently does nothing.
            setData((d) => ({ ...d, [key]: (d[key] || []).filter((x) => x.id !== tempId) }));
          });
      } else {
        const before = oldList.find((x) => x.id === item.id);
        if (!before) return;
        // Only what actually changed goes to the server — see src/sync.js.
        const patch = diffForSync(before, item);
        if (Object.keys(patch).length > 0) {
          api.update(key, item.id, patch)
            // Trust the server's copy over the screen's: it may have
            // adjusted or rejected part of the patch.
            .then((saved) => setData((d) => ({
              ...d,
              [key]: (d[key] || []).map((x) => (x.id === item.id ? { ...x, ...saved } : x)),
            })))
            .catch((err) => {
              // Put the old values straight back. Leaving the new ones on
              // screen is what made a failed save look like a successful
              // one until the next refresh threw the edit away.
              setData((d) => ({
                ...d,
                [key]: (d[key] || []).map((x) => (x.id === item.id ? before : x)),
              }));
              notify(`${before.name || before.title || before.orderNo || "Record"} save nahi hua: ${err.message}`);
            });
        }
      }
    });
  };

  const runSync = async () => {
    setSyncing(true);
    try {
      const res = await syncWooCommerce();
      notify(
        res.affiliates && !res.affiliates.skipped
          ? `Synced ${res.ordersSynced} order(s), ${res.affiliates.synced} affiliate(s)`
          : `Synced ${res.ordersSynced} order(s) from WooCommerce`
      );
      await loadAll(role);
    } catch (err) {
      notify(`Sync failed: ${err.message}`);
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => { setNavOpen(false); }, [tab]);

  useEffect(() => {
    const item = NAV.find((n) => n.id === tab);
    if (item && item.ownerOnly && !(role === "owner" || (item.managerOk && role === "manager"))) setTab("dashboard");
  }, [role, tab]);

  const metrics = useMemo(() => {
    const activeOrders = data.orders.filter((o) => o.status !== "Returned");
    const revenue = activeOrders.reduce((s, o) => s + Number(o.sell || 0), 0);
    const cogs = activeOrders.reduce((s, o) => s + Number(o.cost || 0), 0);
    const grossProfit = revenue - cogs;
    const salaries = data.employees.reduce((s, e) => s + Number(e.salary || 0), 0);
    const commissions = data.affiliates.reduce((s, a) => s + Number(a.commission || 0), 0);
    const totalExpenses = (data.expenses || []).reduce((s, x) => s + Number(x.amount || 0), 0);
    const netProfit = grossProfit - salaries - commissions - totalExpenses;
    const totalBalance = (data.accounts || []).reduce((s, a) => s + Number(a.balance || 0), 0);
    const receivable = data.orders
      .filter((o) => o.status !== "Returned")
      .reduce((s, o) => s + amountDueOf(o), 0);
    const payable =
      data.employees.filter((e) => e.status === "Pending").reduce((s, e) => s + Number(e.salary || 0), 0) +
      data.affiliates.filter((a) => a.payment === "Pending").reduce((s, a) => s + Number(a.commission || 0), 0);
    // Only items the owner opted into — see the "Low stock alert" checkbox.
    const lowStock = data.inventory.filter((i) => i.alertEnabled && Number(i.quantity) <= Number(i.reorder));
    const activeParcels = data.orders.filter((o) => o.status === "Pending" || o.status === "Shipped").length;
    const stockInvestment = data.inventory.reduce((s, i) => s + Number(i.cost || 0) * Number(i.quantity || 0), 0);
    const stockSaleValue = data.inventory.reduce((s, i) => s + Number(i.price || 0) * Number(i.quantity || 0), 0);
    const stockUnits = data.inventory.reduce((s, i) => s + Number(i.quantity || 0), 0);
    return { revenue, cogs, grossProfit, salaries, commissions, totalExpenses, netProfit, receivable, payable, lowStock, activeParcels, totalBalance, stockInvestment, stockSaleValue, stockUnits };
  }, [data]);

  if (!authChecked) {
    return (
      <div style={{ background: COLORS.bg, minHeight: 500, display: "flex", alignItems: "center", justifyContent: "center", color: COLORS.textDim, fontFamily: "Inter, sans-serif" }}>
        Loading Munshi...
      </div>
    );
  }

  if (!user) {
    return <Login onLoggedIn={setUser} />;
  }

  // Bill-only logins (staff / affiliate members) get just the bill screen.
  if (user.role === "biller") {
    return (
      <>
        <BillPortal user={user} onLogout={logout} onChangePassword={() => setChangingPw(true)} />
        {changingPw && <ChangePasswordForm onClose={() => setChangingPw(false)} notify={notify} />}
        {toast && (
          <div onClick={() => setToast(null)} style={{ position: "fixed", bottom: 80, left: 14, right: 14, background: COLORS.surface2, border: `1px solid ${COLORS.border}`, color: COLORS.text, padding: "10px 16px", borderRadius: 10, fontSize: 13, zIndex: 60 }}>{toast}</div>
        )}
      </>
    );
  }

  // Workers see only the daily report and the team board.
  if (user.role === "worker") {
    return (
      <>
        <WorkerPortal user={user} onLogout={logout} onChangePassword={() => setChangingPw(true)} notify={notify} />
        {changingPw && <ChangePasswordForm onClose={() => setChangingPw(false)} notify={notify} />}
        {toast && (
          <div onClick={() => setToast(null)} style={{ position: "fixed", bottom: 80, left: 14, right: 14, background: COLORS.surface2, border: `1px solid ${COLORS.border}`, color: COLORS.text, padding: "10px 16px", borderRadius: 10, fontSize: 13, zIndex: 60 }}>{toast}</div>
        )}
      </>
    );
  }

  if (!ready) {
    return (
      <div style={{ background: COLORS.bg, minHeight: 500, display: "flex", alignItems: "center", justifyContent: "center", color: COLORS.textDim, fontFamily: "Inter, sans-serif" }}>
        Loading your data...
      </div>
    );
  }

  return (
    <div style={{ background: COLORS.bg, height: "100dvh", display: "flex", fontFamily: "'Inter', sans-serif", color: COLORS.text, overflow: "hidden", paddingTop: "env(safe-area-inset-top)", paddingLeft: "env(safe-area-inset-left)", paddingRight: "env(safe-area-inset-right)" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        * { box-sizing: border-box; }
        .mn-num { font-family: 'Space Grotesk', sans-serif; }
        .mn-scroll::-webkit-scrollbar { width: 8px; height: 8px; }
        .mn-scroll::-webkit-scrollbar-thumb { background: ${COLORS.border}; border-radius: 4px; }
        .mn-input {
          background: ${COLORS.surface2}; border: 1px solid ${COLORS.border}; color: ${COLORS.text};
          padding: 9px 11px; border-radius: 9px; font-size: 13px; font-family: inherit; width: 100%;
          transition: border-color 0.15s ease, box-shadow 0.15s ease;
        }
        .mn-input:focus { outline: none; border-color: ${COLORS.accent}; box-shadow: 0 0 0 3px ${COLORS.accentDim}; }
        .mn-btn {
          display: inline-flex; align-items: center; gap: 6px; background: ${COLORS.accent}; color: ${COLORS.onAccent};
          border: none; padding: 9px 15px; border-radius: 9px; font-size: 13px; font-weight: 600; cursor: pointer;
          font-family: inherit; transition: filter 0.15s ease, transform 0.1s ease;
          box-shadow: 0 1px 2px rgba(0,0,0,0.25);
        }
        .mn-btn:hover { filter: brightness(1.08); transform: translateY(-1px); }
        .mn-btn:active { transform: translateY(0); }
        .mn-btn-ghost {
          display: inline-flex; align-items: center; gap: 6px; background: transparent; color: ${COLORS.textDim};
          border: 1px solid ${COLORS.border}; padding: 8px 13px; border-radius: 9px; font-size: 13px; cursor: pointer;
          font-family: inherit; transition: color 0.15s ease, border-color 0.15s ease, background 0.15s ease;
        }
        .mn-btn-ghost:hover { color: ${COLORS.text}; border-color: ${COLORS.textDim}; background: ${COLORS.surface2}; }
        .mn-table { width: 100%; border-collapse: collapse; font-size: 13px; }
        .mn-table th { text-align: left; color: ${COLORS.textFaint}; font-weight: 600; font-size: 11.5px; letter-spacing: 0.03em; text-transform: uppercase; padding: 0 12px 10px; border-bottom: 1px solid ${COLORS.border}; }
        .mn-table td { padding: 12px; border-bottom: 1px solid ${COLORS.borderSoft}; }
        .mn-table tbody tr { transition: background 0.12s ease; }
        .mn-table tbody tr:hover { background: ${COLORS.surface2}; }
        .mn-table tr.mn-day-header:hover { background: none; }
        .mn-table tr:last-child td { border-bottom: none; }
        select.mn-input { appearance: none; }
        .mn-spin { animation: mn-spin 1s linear infinite; }
        @keyframes mn-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

        /* --- Mobile --- the app was built desktop-first, so on small
           screens tables scroll sideways instead of squashing, grids
           collapse to one column, and the sidebar becomes a drawer. */
        .mn-tablewrap { width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; }
        @media (max-width: 820px) {
          .mn-table { font-size: 12.5px; min-width: 560px; }
          .mn-table th, .mn-table td { padding: 9px 8px; white-space: nowrap; }
          .mn-grid-2 { grid-template-columns: 1fr !important; }
          .mn-pad { padding: 14px 14px !important; }
          .mn-btn, .mn-btn-ghost { padding: 9px 12px; }
          .mn-input { font-size: 16px; } /* stops iOS zooming in on focus */
        }

        /* Printing used to send the whole app to the printer — sidebar,
           navigation and buttons around a small slip. Only the receipt
           prints now, on white paper, with the photos kept. */
        @media print {
          body * { visibility: hidden; }
          .mn-receipt, .mn-receipt * { visibility: visible; }
          .mn-receipt {
            position: absolute; left: 0; top: 0; width: 100%;
            max-width: none !important;
          }
          /* The on-screen slip is light text on a dark card. Inline styles
             set those colours per element, so they have to be overridden
             one by one or the bill prints white-on-white. */
          .mn-receipt, .mn-receipt * { color: #000 !important; }
          .mn-receipt > div {
            background: #fff !important; border: none !important; padding: 0 !important;
          }
          .mn-receipt img { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .mn-noprint { display: none !important; }
        }
      `}</style>

      {isMobile ? (
        navOpen && (
          <>
            <div
              onClick={() => setNavOpen(false)}
              style={{ position: "fixed", inset: 0, background: "var(--mn-overlay)", zIndex: 40 }}
            />
            <div style={{ position: "fixed", top: 0, bottom: 0, left: 0, zIndex: 41, display: "flex" }}>
              <Sidebar tab={tab} setTab={setTab} metrics={metrics} role={role} user={user} onLogout={logout} onSync={runSync} syncing={syncing} onChangePassword={() => setChangingPw(true)} />
            </div>
          </>
        )
      ) : (
        <Sidebar tab={tab} setTab={setTab} metrics={metrics} role={role} user={user} onLogout={logout} onSync={runSync} syncing={syncing} onChangePassword={() => setChangingPw(true)} />
      )}

      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0, minHeight: 0 }}>
        <TopBar tab={tab} role={role} isMobile={isMobile} onMenu={() => setNavOpen(true)} data={data} setTab={setTab} />
        <div className="mn-scroll mn-pad" style={{ flex: 1, minHeight: 0, overflowY: "auto", WebkitOverflowScrolling: "touch", padding: isMobile ? "16px 14px" : "24px 28px" }}>
          {tab === "dashboard" && <Dashboard data={data} metrics={metrics} setTab={setTab} role={role} notify={notify} settings={settings} setSettings={setSettings} />}
          {tab === "pos" && <POS data={data} update={update} notify={notify} user={user} role={role} prefill={posPrefill} onPrefillUsed={() => setPosPrefill(null)} />}
          {tab === "inventory" && <Inventory items={data.inventory} update={(fn) => update("inventory", fn)} notify={notify} role={role} />}
          {tab === "orders" && <Orders orders={data.orders} inventory={data.inventory} accounts={data.accounts || []} update={(fn) => update("orders", fn)} updateAccounts={(fn) => update("accounts", fn)} notify={notify} role={role} user={user} settings={settings} reload={() => loadAll(role)} onExchange={(o) => { setPosPrefill({ customer: o.customer, phone: o.phone, city: o.city }); setTab("pos"); }} />}
          {tab === "returns" && <Returns orders={data.orders} notify={notify} role={role} settings={settings} reload={() => loadAll(role)} />}
          {tab === "daily" && <DailyReports user={user} role={role} notify={notify} />}
          {tab === "board" && <TeamBoard user={user} role={role} notify={notify} />}
          {tab === "punch" && <PunchPage user={user} role={role} notify={notify} />}
          {tab === "commission" && (role === "owner" || role === "manager") && <Commissions role={role} notify={notify} />}
          {tab === "supplierledger" && (role === "owner" || role === "manager") && <SupplierLedger notify={notify} />}
          {tab === "stockcount" && (role === "owner" || role === "manager") && <StockCount notify={notify} />}
          {tab === "billsview" && (role === "owner" || role === "manager") && <BillsAnalysis notify={notify} />}
          {tab === "consignments" && <Consignments inventory={data.inventory} affiliates={data.affiliates || []} orders={data.orders} notify={notify} role={role} reload={() => loadAll(role)} />}
          {tab === "customers" && <>{(role === "owner" || role === "manager") && <PendingPayments notify={notify} />}<Customers orders={data.orders} notify={notify} role={role} /></>}
          {tab === "employees" && <Employees employees={data.employees} accounts={data.accounts || []} update={(fn) => update("employees", fn)} updateAccounts={(fn) => update("accounts", fn)} notify={notify} role={role} />}
          {tab === "dayclose" && (role === "owner" || role === "manager") && <DayClose data={data} />}
          {tab === "labels" && <Labels items={data.inventory} update={(fn) => update("inventory", fn)} notify={notify} />}
          {tab === "insights" && (role === "owner" || role === "manager") && <Insights data={data} settings={settings} setSettings={setSettings} role={role} notify={notify} />}
          {tab === "attendance" && (role === "owner" || role === "manager") && <Attendance employees={data.employees || []} notify={notify} />}
          {tab === "reports" && <Reports data={data} role={role} />}
          {tab === "profit" && (role === "owner" || role === "manager") && <ProfitTracker notify={notify} />}
          {tab === "monthly" && (role === "owner" || role === "manager") && <MonthlySheet notify={notify} />}
          {tab === "adspend" && (role === "owner" || role === "manager") && <AdSpend rows={data["ad-spend"] || []} update={(fn) => update("ad-spend", fn)} notify={notify} role={role} />}
          {tab === "suppliers" && (role === "owner" || role === "manager") && <Suppliers suppliers={data.suppliers || []} update={(fn) => update("suppliers", fn)} notify={notify} role={role} />}
          {tab === "supplierReturns" && (role === "owner" || role === "manager") && <SupplierReturns suppliers={data.suppliers || []} inventory={data.inventory} notify={notify} role={role} reload={() => loadAll(role)} />}
          {tab === "purchases" && (role === "owner" || role === "manager") && <Purchases suppliers={data.suppliers || []} inventory={data.inventory} notify={notify} role={role} reload={() => loadAll(role)} />}
          {tab === "finance" && (role === "owner" || role === "manager") && <Finance data={data} metrics={metrics} />}
          {tab === "accounts" && (role === "owner" || role === "manager") && <Accounts accounts={data.accounts || []} update={(fn) => update("accounts", fn)} notify={notify} />}
          {tab === "expenses" && (role === "owner" || role === "manager") && <Expenses expenses={data.expenses || []} accounts={data.accounts || []} update={(fn) => update("expenses", fn)} updateAccounts={(fn) => update("accounts", fn)} notify={notify} />}
          {tab === "affiliates" && (role === "owner" || role === "manager") && <Affiliates affiliates={data.affiliates} accounts={data.accounts || []} update={(fn) => update("affiliates", fn)} updateAccounts={(fn) => update("accounts", fn)} notify={notify} />}
          {tab === "team" && role === "owner" && <Team notify={notify} currentUserId={user.id} />}
          {tab === "settings" && (role === "owner" || role === "manager") && <><CostSettings settings={settings} onSaved={setSettings} notify={notify} /><AutoMessages role={role} settings={settings} onSaved={setSettings} notify={notify} /><SecurityPanel role={role} notify={notify} />{role === "owner" && <MediaPanel notify={notify} />}<WaTemplatesEditor notify={notify} /></>}
          {tab === "history" && role === "owner" && <><AuditLogPanel notify={notify} /><ErrorsPanel notify={notify} /></>}
        </div>
        {isMobile && (
          // Thumb-reach navigation: the four screens used all day, plus
          // the full menu. Sits below the scroll area, so it never covers
          // content, and respects the iPhone home-bar inset.
          <nav style={{ display: "flex", background: COLORS.surface, borderTop: `1px solid ${COLORS.border}`, paddingBottom: "env(safe-area-inset-bottom)" }}>
            {[["dashboard", "Home", LayoutGrid], ["pos", "Bill", Receipt], ["orders", "Orders", Truck], ["inventory", "Stock", Boxes]].map(([id, label, Icon]) => (
              <button key={id} onClick={() => { setTab(id); setNavOpen(false); }} style={{ flex: 1, background: "none", border: "none", padding: "9px 2px 8px", display: "flex", flexDirection: "column", alignItems: "center", gap: 3, cursor: "pointer", color: tab === id ? COLORS.accent : COLORS.textFaint, fontFamily: "inherit", fontSize: 10.5, fontWeight: 600 }}>
                <Icon size={19} />{label}
              </button>
            ))}
            <button onClick={() => setNavOpen(true)} style={{ flex: 1, background: "none", border: "none", padding: "9px 2px 8px", display: "flex", flexDirection: "column", alignItems: "center", gap: 3, cursor: "pointer", color: COLORS.textFaint, fontFamily: "inherit", fontSize: 10.5, fontWeight: 600 }}>
              <Menu size={19} />Menu
            </button>
          </nav>
        )}
      </div>

      {changingPw && <ChangePasswordForm onClose={() => setChangingPw(false)} notify={notify} />}

      {toast && (
        <div
          onClick={() => setToast(null)} title="Band karein"
          style={{ position: "fixed", bottom: isMobile ? 76 : 20, right: 20, left: isMobile ? 14 : "auto", maxWidth: isMobile ? "none" : 340, cursor: "pointer", background: COLORS.surface2, border: `1px solid ${COLORS.border}`, color: COLORS.text, padding: "10px 16px", borderRadius: 8, fontSize: 13, zIndex: 60 }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

function Sidebar({ tab, setTab, metrics, role, user, onLogout, onSync, syncing, onChangePassword }) {
  const alerts = metrics.lowStock.length;
  // Each heading is a dropdown. The one holding the open screen is always
  // shown; the rest remember whether they were left open.
  const [openSecs, setOpenSecs] = useState(() => {
    try { return JSON.parse(localStorage.getItem("munshi-nav-open") || "null") || { "Daily kaam": true }; } catch { return { "Daily kaam": true }; }
  });
  const toggleSec = (title) => setOpenSecs((m) => {
    const next = { ...m, [title]: !m[title] };
    try { localStorage.setItem("munshi-nav-open", JSON.stringify(next)); } catch { /* storage blocked */ }
    return next;
  });
  const renderNavItem = (n) => {
    const Icon = n.icon;
    const active = tab === n.id;
    const showAlert = n.id === "inventory" && alerts > 0;
    return (
      <button
        key={n.id}
        onClick={() => setTab(n.id)}
        style={{
          display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 7,
          background: active ? COLORS.surface2 : "transparent",
          border: "none", cursor: "pointer", textAlign: "left", width: "100%",
          color: active ? COLORS.text : COLORS.textDim, fontSize: 13, fontFamily: "inherit",
          fontWeight: active ? 600 : 400,
        }}
      >
        <Icon size={15} style={{ flexShrink: 0, color: active ? COLORS.accent : COLORS.textFaint }} />
        <span style={{ flex: 1 }}>{n.label}</span>
        {showAlert && (
          <span style={{ background: COLORS.negative, color: "#fff", fontSize: 10.5, fontWeight: 600, borderRadius: 10, padding: "1px 6px" }}>
            {alerts}
          </span>
        )}
      </button>
    );
  };
  const visibleNav = NAV.filter((n) => !n.ownerOnly || role === "owner" || (n.managerOk && role === "manager"));
  return (
    <div style={{ width: 208, background: COLORS.surface, borderRight: `1px solid ${COLORS.border}`, padding: "20px 14px", display: "flex", flexDirection: "column", overflowY: "auto", minHeight: 0, flexShrink: 0, paddingBottom: "calc(20px + env(safe-area-inset-bottom))" }}>
      <div style={{ padding: "0 8px", marginBottom: 16, display: "flex", alignItems: "center", gap: 10 }}>
        <LogoMark size={34} />
        <div>
          <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 17, color: COLORS.text, lineHeight: 1.2 }}>Zaira's Collection</div>
          <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 2 }}>Business Manager</div>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, background: COLORS.surface2, border: `1px solid ${COLORS.border}`, borderRadius: 7, padding: "8px 10px", marginBottom: 4 }}>
        {role === "owner" ? <ShieldCheck size={14} color={COLORS.accent} /> : <User size={14} color={COLORS.info} />}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12.5, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{user?.name}</div>
          <div style={{ fontSize: 10.5, color: COLORS.textFaint }}>{role === "owner" ? "Owner" : role === "manager" ? "Manager" : "Staff"}</div>
        </div>
        <button onClick={onLogout} title="Log out" style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer", padding: 2 }}>
          <LogOut size={14} />
        </button>
      </div>
      <button onClick={onChangePassword} style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer", fontSize: 11, textAlign: "left", padding: "2px 8px 12px", textDecoration: "underline" }}>
        Change password
      </button>
      <div style={{ padding: "0 0 12px" }}><ThemeToggle /></div>
      {role === "owner" && (
        <button
          onClick={onSync} disabled={syncing} className="mn-btn-ghost"
          style={{ width: "100%", justifyContent: "center", marginBottom: 18, opacity: syncing ? 0.6 : 1 }}
        >
          <RefreshCw size={13} className={syncing ? "mn-spin" : ""} /> {syncing ? "Syncing..." : "Sync WooCommerce"}
        </button>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 2, overflowY: "auto" }} className="mn-scroll">
        {visibleNav.find((n) => n.id === "dashboard") && renderNavItem(visibleNav.find((n) => n.id === "dashboard"))}
        {NAV_SECTIONS.map((section) => {
          const items = section.ids.map((id) => visibleNav.find((n) => n.id === id)).filter(Boolean);
          if (items.length === 0) return null;
          const open = Boolean(openSecs[section.title]) || items.some((n) => n.id === tab);
          return (
            <Fragment key={section.title}>
              <button
                onClick={() => toggleSec(section.title)}
                aria-expanded={open}
                style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 11, fontWeight: 600, letterSpacing: "0.05em", textTransform: "uppercase", color: open ? COLORS.accent : COLORS.textDim, padding: "12px 10px 6px", width: "100%" }}
              >
                <span>{section.title} <span style={{ color: COLORS.textFaint, fontWeight: 400 }}>({items.length})</span></span>
                <ChevronDown size={14} style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
              </button>
              {open && items.map(renderNavItem)}
            </Fragment>
          );
        })}
      </div>
      <div style={{ marginTop: "auto", padding: "12px 10px", borderTop: `1px solid ${COLORS.borderSoft}`, fontSize: 11.5, color: COLORS.textFaint }}>
        {role === "staff" ? "Staff view — finance & profit hidden." : role === "manager" ? "Manager view — sab kuch edit/delete, har change history mein." : "Owner view — full access."} Data saves automatically.
        <BuildInfo role={role} />
      </div>
    </div>
  );
}

// Three facts, small, in the corner: which app build this device is running,
// which backend it is talking to, and what role the server thinks you are.
// Every "it's still not working" in this app has so far come down to one of
// those three being different from what we assumed — now it is readable
// from the screen instead of guessed at.
function BuildInfo({ role }) {
  const [api, setApi] = useState("…");
  useEffect(() => {
    let alive = true;
    getVersion()
      .then((v) => { if (alive) setApi(v.build || "?"); })
      .catch(() => { if (alive) setApi("no reply"); });
    return () => { alive = false; };
  }, []);
  return (
    <div style={{ marginTop: 8, fontSize: 10, lineHeight: 1.5, color: COLORS.textFaint, opacity: 0.75 }}>
      App {APP_BUILD}<br />
      Server {api}<br />
      Role {role}
    </div>
  );
}

function TopBar({ tab, role, isMobile, onMenu, data, setTab }) {
  const [searching, setSearching] = useState(false);
  useEffect(() => {
    const onKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearching(true); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const label = NAV.find((n) => n.id === tab)?.label || "";
  const date = new Date().toLocaleDateString("en-GB", isMobile
    ? { day: "numeric", month: "short" }
    : { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return (
    <div style={{ padding: isMobile ? "13px 14px" : "18px 28px", borderBottom: `1px solid ${COLORS.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
        {isMobile && (
          <button onClick={onMenu} aria-label="Menu" style={{ background: "none", border: "none", color: COLORS.text, cursor: "pointer", padding: 2, display: "flex" }}>
            <Menu size={20} />
          </button>
        )}
        <h2 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: isMobile ? 16 : 19, fontWeight: 600, margin: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</h2>
        <Badge text={role === "owner" ? "Owner view" : role === "manager" ? "Manager view" : "Staff view"} tone={role === "owner" ? "accent" : "info"} />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <button className="mn-btn-ghost" onClick={() => setSearching(true)} style={{ fontSize: 12, padding: "6px 10px" }} aria-label="Search">
          <Search size={14} /> {!isMobile && "Dhoondein"}
        </button>
        <NotificationBell onOpen={() => setTab("board")} />
        <span style={{ fontSize: 12.5, color: COLORS.textFaint, whiteSpace: "nowrap" }}>{date}</span>
      </div>
      {searching && <GlobalSearch data={data} onClose={() => setSearching(false)} onGo={(t) => { setSearching(false); setTab(t); }} />}
    </div>
  );
}

// One search box for everything: type a name, phone, order number or item
// and see matching orders, customers and stock together.
function GlobalSearch({ data, onClose, onGo }) {
  const [q, setQ] = useState("");
  const term = q.trim().toLowerCase();
  const digits = term.replace(/[^0-9]/g, "");
  const results = useMemo(() => {
    if (term.length < 2) return null;
    const orders = (data.orders || []).filter((o) =>
      `${o.orderNo || ""} ${o.customer || ""} ${o.product || ""}`.toLowerCase().includes(term) ||
      (digits.length >= 4 && String(o.phone || "").replace(/[^0-9]/g, "").includes(digits))
    ).slice(0, 8);
    const seen = new Map();
    (data.orders || []).forEach((o) => {
      const key = String(o.phone || "").replace(/[^0-9]/g, "").slice(-10) || String(o.customer || "").toLowerCase();
      if (!key || seen.has(key)) return;
      const hit = String(o.customer || "").toLowerCase().includes(term) || (digits.length >= 4 && key.includes(digits));
      if (hit) seen.set(key, { name: o.customer, phone: o.phone });
    });
    const items = (data.inventory || []).filter((i) => `${i.name || ""} ${i.sku || ""}`.toLowerCase().includes(term)).slice(0, 8);
    return { orders, customers: [...seen.values()].slice(0, 6), items };
  }, [term, digits, data.orders, data.inventory]);

  const group = (title, tabId, rows, render) => rows.length > 0 && (
    <div style={{ marginTop: 12 }}>
      <div style={{ fontSize: 10.5, letterSpacing: "0.06em", textTransform: "uppercase", color: COLORS.textFaint, marginBottom: 4 }}>{title}</div>
      {rows.map((r, i) => (
        <button key={i} onClick={() => onGo(tabId)} style={{ display: "block", width: "100%", textAlign: "left", background: "transparent", border: "none", borderBottom: `1px solid ${COLORS.borderSoft}`, padding: "8px 4px", cursor: "pointer", color: COLORS.text, fontFamily: "inherit", fontSize: 13 }}>
          {render(r)}
        </button>
      ))}
    </div>
  );

  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "var(--mn-overlay)", zIndex: 60, display: "flex", justifyContent: "center", alignItems: "flex-start", padding: "8vh 14px 0" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 560, maxHeight: "80dvh", overflowY: "auto", background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 16 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Search size={16} color={COLORS.textFaint} />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Escape" && onClose()}
            placeholder="Naam, phone, order number ya item..." style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: COLORS.text, fontSize: 15, fontFamily: "inherit" }} />
          <button onClick={onClose} aria-label="Band karein" style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer" }}><X size={16} /></button>
        </div>
        {!results ? (
          <div style={{ fontSize: 12.5, color: COLORS.textFaint, marginTop: 14 }}>Kam az kam 2 harf likhein. (Ctrl+K se kahin se bhi khul jata hai)</div>
        ) : results.orders.length + results.customers.length + results.items.length === 0 ? (
          <div style={{ fontSize: 12.5, color: COLORS.textFaint, marginTop: 14 }}>Kuch nahi mila.</div>
        ) : (
          <>
            {group("Orders", "orders", results.orders, (o) => (
              <span><b>{o.orderNo}</b> · {o.customer} <span style={{ color: COLORS.textFaint }}>· {o.product || "—"} · {fmt(o.sell)} · {o.status}</span></span>
            ))}
            {group("Customers", "customers", results.customers, (c) => (
              <span><b>{c.name}</b> <span style={{ color: COLORS.textFaint }}>· {c.phone || "—"}</span></span>
            ))}
            {group("Stock", "inventory", results.items, (i) => (
              <span><b>{i.name}</b> <span style={{ color: COLORS.textFaint }}>· {i.sku || "—"} · {i.quantity} bacha</span></span>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, tone }) {
  const toneColor = tone === "positive" ? COLORS.positive : tone === "negative" ? COLORS.negative : COLORS.text;
  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: "16px 18px" }}>
      <div style={{ fontSize: 12, color: COLORS.textDim, marginBottom: 8 }}>{label}</div>
      <div className="mn-num" style={{ fontSize: 23, fontWeight: 600, color: toneColor }}>{value}</div>
      {sub && <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

function Badge({ text, tone }) {
  const map = {
    positive: [COLORS.positiveDim, COLORS.positive],
    negative: [COLORS.negativeDim, COLORS.negative],
    info: [COLORS.infoDim, COLORS.info],
    accent: [COLORS.accentDim, COLORS.accent],
  };
  const [bg, fg] = map[tone] || [COLORS.surface2, COLORS.textDim];
  return (
    <span style={{ background: bg, color: fg, fontSize: 11.5, fontWeight: 600, padding: "3px 9px", borderRadius: 5, whiteSpace: "nowrap" }}>
      {text}
    </span>
  );
}

const orderStatusTone = { Pending: "accent", Shipped: "info", Delivered: "positive", Returned: "negative" };
const paymentTone = { Paid: "positive", Partial: "accent", Pending: "negative" };

function Dashboard({ data, metrics, setTab, role, notify, settings = {}, setSettings = () => {} }) {
  const recentOrders = [...data.orders].slice(-5).reverse();
  const isOwner = role === "owner";
  const [sendingAlert, setSendingAlert] = useState(false);

  const handleSendAlert = async () => {
    setSendingAlert(true);
    try {
      const res = await sendLowStockAlert();
      notify(res.sent ? `Alert sent (${res.count} item${res.count > 1 ? "s" : ""})` : res.reason || "Not sent");
    } catch (err) {
      notify(`Couldn't send alert: ${err.message}`);
    } finally {
      setSendingAlert(false);
    }
  };
  const isManagerOrAbove = role === "owner" || role === "manager";
  // One-tap shortcuts for the five things done most often, so nobody has
  // to hunt through the sidebar for routine work.
  const quickActions = [
    { id: "pos", label: "Nayi sale", icon: Receipt },
    { id: "inventory", label: "Stock add", icon: Boxes },
    { id: "returns", label: "Return record", icon: Undo2 },
    ...(isManagerOrAbove ? [{ id: "profit", label: "Aaj ka munafa", icon: TrendingUp }] : []),
    ...(isManagerOrAbove ? [{ id: "monthly", label: "Monthly sheet", icon: CalendarDays }] : []),
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {quickActions.map((q) => {
          const Icon = q.icon;
          return (
            <button key={q.id} className="mn-btn-ghost" onClick={() => setTab(q.id)} style={{ fontSize: 12.5 }}>
              <Icon size={14} /> {q.label}
            </button>
          );
        })}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px,1fr))", gap: 12 }}>
        <StatCard label="Total revenue" value={fmt(metrics.revenue)} />
        <StatCard label="Net profit" value={fmt(metrics.netProfit)} tone={metrics.netProfit >= 0 ? "positive" : "negative"} />
        <StatCard label="Cash & bank balance" value={fmt(metrics.totalBalance)} sub="Across all accounts" />
        <StatCard label="Pending to receive" value={fmt(metrics.receivable)} tone="negative" sub="From customers" />
        <StatCard label="Pending to pay" value={fmt(metrics.payable)} tone="negative" sub="Salaries + commissions" />
        <StatCard label="Active parcels" value={metrics.activeParcels} sub="In transit or pending" />
        <StatCard label="Low stock items" value={metrics.lowStock.length} tone={metrics.lowStock.length ? "negative" : undefined} />
        <StatCard label="Stock investment" value={fmt(metrics.stockInvestment)} sub={`${metrics.stockUnits} units at cost price`} />
        {isManagerOrAbove && <StatCard label="Stock value at sale price" value={fmt(metrics.stockSaleValue)} sub="If everything sells" />}
      </div>

      {isOwner && <BackupReminder onGo={() => setTab("settings")} />}
      {isManagerOrAbove && <AlertsCard role={role} notify={notify} setTab={setTab} />}
      {isManagerOrAbove && <DailySummaryCard role={role} notify={notify} />}
      <TargetBar orders={data.orders} settings={settings} role={role} notify={notify} onSaved={(n) => setSettings((s) => ({ ...s, monthly_target: n }))} />

      <div className="mn-grid-2" style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 16 }}>
        <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
          <SectionHeading title="Recent orders" action={() => setTab("orders")} />
          {recentOrders.length === 0 ? (
            <EmptyRow text="No orders yet." />
          ) : (
            <div className="mn-tablewrap"><table className="mn-table">
              <thead><tr><th>Order</th><th>Customer</th><th>Amount</th><th>Status</th><th>Payment</th></tr></thead>
              <tbody>
                {recentOrders.map((o) => (
                  <tr key={o.id}>
                    <td>{o.orderNo}</td>
                    <td>{o.customer}</td>
                    <td className="mn-num">{fmt(o.sell)}</td>
                  {/* Cost is what the goods cost — POS copies it from each
                      item's real cost in inventory when the bill is made.
                      Profit also subtracts the courier and return money,
                      so a returned parcel shows the loss it actually was. */}
                  {isManagerOrAbove && <td className="mn-num" style={{ color: COLORS.textDim }}>{fmt(o.cost)}</td>}
                  {isManagerOrAbove && (() => {
                    const returned = o.status === "Returned";
                    const profit = returned
                      ? -(Number(o.deliveryCharge || 0) + Number(o.returnCharge || 0) + Number(o.refundAmount || 0))
                      : Number(o.sell || 0) - Number(o.cost || 0) - Number(o.deliveryCharge || 0);
                    const margin = !returned && Number(o.sell) > 0 ? Math.round((profit / Number(o.sell)) * 100) : null;
                    return (
                      <td className="mn-num" style={{ color: profit >= 0 ? COLORS.positive : COLORS.negative }}>
                        {fmt(profit)}
                        {margin !== null && <span style={{ color: COLORS.textFaint, fontSize: 11 }}> · {margin}%</span>}
                      </td>
                    );
                  })()}
                    <td><Badge text={o.status} tone={orderStatusTone[o.status]} /></td>
                    <td><Badge text={paymentStatusOf(o)} tone={paymentTone[paymentStatusOf(o)]} /></td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
        </div>

        <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <SectionHeading title="Low stock alerts" action={() => setTab("inventory")} />
            {(role === "owner" || role === "manager") && metrics.lowStock.length > 0 && (
              <button className="mn-btn-ghost" disabled={sendingAlert} onClick={handleSendAlert} style={{ fontSize: 11, padding: "5px 9px" }}>
                {sendingAlert ? "Sending..." : "Send alert (WhatsApp/SMS)"}
              </button>
            )}
          </div>
          {metrics.lowStock.length === 0 ? (
            <EmptyRow text="Sab kuch stock mein hai." />
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {metrics.lowStock.map((i) => (
                <div key={i.id} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13 }}>
                  <AlertTriangle size={14} color={COLORS.negative} style={{ flexShrink: 0 }} />
                  <span style={{ flex: 1 }}>{i.name}</span>
                  <span className="mn-num" style={{ color: COLORS.negative }}>{i.quantity} left</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SectionHeading({ title, action, actionLabel }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
      <h3 style={{ fontSize: 14.5, fontWeight: 600, margin: 0 }}>{title}</h3>
      {action && (
        <button onClick={action} style={{ background: "none", border: "none", color: COLORS.textFaint, fontSize: 12, display: "flex", alignItems: "center", gap: 2, cursor: "pointer", fontFamily: "inherit" }}>
          {actionLabel || "View all"} <ChevronRight size={13} />
        </button>
      )}
    </div>
  );
}

function EmptyRow({ text }) {
  return <div style={{ color: COLORS.textFaint, fontSize: 13, padding: "20px 0", textAlign: "center" }}>{text}</div>;
}

function Panel({ title, count, onAdd, addLabel, children, extra }) {
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <div style={{ fontSize: 13, color: COLORS.textDim }}>{count}</div>
        <div style={{ display: "flex", gap: 8 }}>
          {extra}
          {onAdd && <button className="mn-btn" onClick={onAdd}><Plus size={14} /> {addLabel}</button>}
        </div>
      </div>
      <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, overflow: "hidden" }}>
        {children}
      </div>
    </div>
  );
}

function LogoMark({ size = 36 }) {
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

// `warn` returns a sentence when the values look like a mistake worth
// mentioning. It never blocks the save — the shopkeeper may well mean it.
function AddForm({ fields, onCancel, onSave, title, initialValues, footer, warn }) {
  const [vals, setVals] = useState(() => initialFormValues(fields, initialValues));
  const set = (k, v) => setVals((s) => ({ ...s, [k]: v }));
  const submit = () => {
    for (const f of fields) {
      if (f.required && !String(vals[f.key]).trim()) return;
    }
    onSave(vals);
  };

  // Resizes/compresses the picked image in the browser and turns it into a
  // base64 data URL, which is stored directly in the existing `image` text
  // column — no file storage server needed for a small product catalog.
  const handleImageFile = (key, file) => {
    if (!file) return;
    const img = new Image();
    const reader = new FileReader();
    reader.onload = (e) => {
      img.onload = () => {
        const maxDim = 420;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        set(key, canvas.toDataURL("image/jpeg", 0.72));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div style={{ padding: 18, borderBottom: `1px solid ${COLORS.border}`, background: COLORS.surface2 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <span style={{ fontSize: 13.5, fontWeight: 600 }}>{title}</span>
        <button onClick={onCancel} style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer" }}><X size={16} /></button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px,1fr))", gap: 10 }}>
        {fields.map((f) => (
          <div key={f.key}>
            <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>{f.label}</label>
            {f.type === "combo" ? (
              <ComboField
                value={vals[f.key]} options={f.options} placeholder={f.placeholder}
                onChange={(v) => set(f.key, v)}
              />
            ) : f.type === "seller" ? (
              <SellerPicker
                label={null} compact
                value={vals[f.key]} type={vals[f.typeKey || "soldByType"]}
                onChange={(name, kind) => setVals((v) => ({ ...v, [f.key]: name, [f.typeKey || "soldByType"]: kind }))}
              />
            ) : f.type === "checkbox" ? (
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: COLORS.textDim, paddingTop: 6 }}>
                <input
                  type="checkbox"
                  checked={Boolean(vals[f.key])}
                  onChange={(e) => setVals((v) => ({ ...v, [f.key]: e.target.checked }))}
                />
                {f.hint || "Haan"}
              </label>
            ) : f.type === "select" ? (
              <select className="mn-input" value={vals[f.key]} onChange={(e) => set(f.key, e.target.value)}>
                {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            ) : f.type === "file" ? (
              (() => {
                const removed = vals[f.key] === REMOVE_FILE;
                const preview = removed ? null : (vals[f.key] || initialValues?.image || initialValues?.imageUrl);
                const hasPhoto = Boolean(preview);
                return (
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Thumb url={preview} size={44} />
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      <input
                        type="file" accept="image/*"
                        onChange={(e) => handleImageFile(f.key, e.target.files[0])}
                        style={{ fontSize: 11, color: COLORS.textDim, maxWidth: 130 }}
                      />
                      {hasPhoto && (
                        <button
                          type="button"
                          onClick={() => set(f.key, REMOVE_FILE)}
                          style={{ background: "none", border: "none", color: COLORS.negative, cursor: "pointer", fontSize: 11, padding: 0, textAlign: "left", fontFamily: "inherit" }}
                        >
                          Tasveer hatayein
                        </button>
                      )}
                      {removed && (
                        <span style={{ fontSize: 10.5, color: COLORS.textFaint }}>
                          Save karne par tasveer hat jayegi
                        </span>
                      )}
                    </div>
                  </div>
                );
              })()
            ) : (
              <input
                className="mn-input"
                type={f.type || "text"}
                value={vals[f.key]}
                placeholder={f.placeholder || ""}
                onChange={(e) => set(f.key, e.target.value)}
              />
            )}
          </div>
        ))}
      </div>
      {footer && footer(vals)}
      {warn && warn(vals) && (
        <div style={{ marginTop: 10, fontSize: 11.5, color: COLORS.accent, background: COLORS.accentDim, border: `1px solid ${COLORS.accent}`, borderRadius: 7, padding: "8px 10px" }}>
          {warn(vals)}
        </div>
      )}
      <div style={{ marginTop: 14, display: "flex", gap: 8 }}>
        <button className="mn-btn" onClick={submit}>Save</button>
        <button className="mn-btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

// Pick from what already exists, or press + to type a new one.
//
// Typing a category by hand every time produced "Winter", "winter" and
// "Winer" as three separate categories, which then split the reports. The
// list is built from what is actually in the data, so it stays correct
// without anyone maintaining it.
// Seed list for a brand-new shop with nothing in stock yet. Once items
// exist, their own categories are merged in and this stops mattering.
// Categories describe WHAT the item is. "Sale", "New Arrival", "Summer"
// are tags, not categories, so they are not offered here (items that
// already use them keep working).
const DEFAULT_CATEGORIES = [
  "Unstitched 1pc", "Unstitched 2pc", "Unstitched 3pc",
  "Stitched 1pc (Kurti / Shirt)", "Stitched 2pc", "Stitched 3pc",
  "Co-ord set", "Formal / Party wear", "Bridal",
  "Dupatta / Shawl", "Trouser / Shalwar", "Abaya / Hijab",
  "Kids", "Fabric (per meter)", "Accessories",
];

// Looks at an item's name and proposes a category. Returns null if unsure.
function guessCategory(item) {
  const text = `${item.name || ""} ${item.parentName || ""}`.toLowerCase();
  const pc = text.match(/\b([123])\s*-?\s*(?:pc|pcs|piece|pieces)\b/);
  const n = pc ? pc[1] : null;
  const un = /un\s*-?\s*stitched|unstitch/.test(text);
  const st = !un && /stitched|ready\s*to\s*wear|\brtw\b|ready\s*made|readymade/.test(text);
  if (/bridal|barat|walima/.test(text)) return "Bridal";
  if (/co-?\s?ord/.test(text)) return "Co-ord set";
  if (/abaya|hijab|burqa|scarf/.test(text)) return "Abaya / Hijab";
  if (/dupatta|shawl|stole|chadar/.test(text) && !n) return "Dupatta / Shawl";
  if (/trouser|shalwar|salwar|palazzo|cigarette|capri|pant\b/.test(text) && !n) return "Trouser / Shalwar";
  if (/\bkids?\b|\bbaby\b|\bgirls?\b|\bboys?\b/.test(text)) return "Kids";
  if (/per\s*meter|\bmeter\b|\bfabric\b/.test(text) && !n) return "Fabric (per meter)";
  if (un && n) return `Unstitched ${n}pc`;
  if (st && n) return n === "1" ? "Stitched 1pc (Kurti / Shirt)" : `Stitched ${n}pc`;
  if (/kurti|kurta|shirt|top\b/.test(text) && !un) return "Stitched 1pc (Kurti / Shirt)";
  if (/formal|party|festive|wedding/.test(text)) return "Formal / Party wear";
  return null;
}

function ComboField({ value, options, onChange, placeholder }) {
  const known = [...new Set((options || []).filter(Boolean).map((o) => String(o).trim()))]
    .sort((a, b) => a.localeCompare(b));
  // A value that is not in the list means it was just typed — stay in
  // typing mode so it is not silently dropped.
  const [creating, setCreating] = useState(Boolean(value) && !known.includes(value));

  if (creating) {
    return (
      <div style={{ display: "flex", gap: 6 }}>
        <input
          className="mn-input" autoFocus value={value || ""} placeholder={placeholder || "Naya naam"}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button" className="mn-btn-ghost" title="List se chunein"
          style={{ padding: "4px 8px", fontSize: 11 }}
          onClick={() => { setCreating(false); onChange(""); }}
        >
          List
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", gap: 6 }}>
      <select className="mn-input" value={value || ""} onChange={(e) => onChange(e.target.value)}>
        <option value="">— chunein —</option>
        {known.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
      <button
        type="button" className="mn-btn-ghost" title="Nayi bana'ein"
        style={{ padding: "4px 10px", fontSize: 15, lineHeight: 1 }}
        onClick={() => { setCreating(true); onChange(""); }}
      >
        +
      </button>
    </div>
  );
}

// A cart line carries its own photo, but if it doesn't — an older bill, or
// a line built somewhere else — fall back to looking the product up in
// stock by id. Without this the row shows a grey box and it looks like the
// picture feature is broken.
function linePhoto(line, inventory = []) {
  if (line.image) return line.image;
  const inv = inventory.find((x) => x.id === line.id);
  return (inv && (inv.image || inv.imageUrl)) || null;
}

// The product column of a bill. The server matches each line of the
// order's product summary back to inventory, so even an order placed
// before photos existed shows its pictures now.
function OrderProductCell({ order, size = 30, onFix }) {
  const items = Array.isArray(order.items) ? order.items : [];
  const withPhotos = items.filter((it) => it.imageUrl);
  // Same name, several products — the server refused to guess. Better the
  // owner knows the picture is missing than trusts a wrong one.
  const unsure = items.some((it) => it.ambiguous);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      {withPhotos.length > 0 && (
        <div style={{ display: "flex", gap: 3, flexShrink: 0 }}>
          {/* Three is enough to recognise the parcel; the rest are counted. */}
          {withPhotos.slice(0, 3).map((it, i) => (
            <Thumb key={`${it.inventoryId || it.name}-${i}`} url={it.imageUrl} size={size} />
          ))}
          {withPhotos.length > 3 && (
            <span style={{ fontSize: 10.5, color: COLORS.textFaint, alignSelf: "center" }}>+{withPhotos.length - 3}</span>
          )}
        </div>
      )}
      <span style={{ color: COLORS.textDim, minWidth: 0 }}>
        {order.product}{order.qty ? ` \u00d7${order.qty}` : ""}
        {unsure && withPhotos.length === 0 && (
          <div style={{ fontSize: 10, color: COLORS.textFaint }}>
            Isi naam ke kai items hain{onFix ? " — " : ""}
            {onFix && (
              <button
                onClick={onFix}
                style={{ background: "none", border: "none", padding: 0, color: COLORS.accent, fontSize: 10, cursor: "pointer" }}
              >
                product chunein
              </button>
            )}
          </div>
        )}
      </span>
    </div>
  );
}

// Choosing a product, with the product visible.
//
// A plain <select> cannot show a picture, so every form that picked an
// item showed the photo only AFTER it had been chosen — which is too
// late to notice you picked the wrong "3PC". This shows the photo, the
// stock on hand and the rate while you are choosing, and it is the one
// picker used everywhere inventory is selected.
function ProductPicker({ items, value, onPick, placeholder = "— item chunein —", showStock = true }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  const list = items || [];
  const chosen = list.find((i) => i.id === value) || null;
  const needle = q.trim().toLowerCase();
  const shown = (needle
    ? list.filter((i) =>
        `${i.name || ""} ${i.sku || ""} ${i.parentName || ""} ${i.color || ""} ${i.size || ""} ${i.category || ""}`
          .toLowerCase().includes(needle))
    : list
  ).slice(0, 60);

  const detail = (i) => [i.parentName, i.color, i.size, i.sku].filter(Boolean).join(" · ");

  return (
    <div style={{ position: "relative", minWidth: 200 }}>
      <button
        type="button" onClick={() => setOpen((v) => !v)}
        style={{
          width: "100%", display: "flex", alignItems: "center", gap: 8, textAlign: "left",
          background: COLORS.surface2, border: `1px solid ${COLORS.border}`, borderRadius: 7,
          padding: 6, color: COLORS.text, cursor: "pointer",
        }}
      >
        <Thumb url={chosen ? (chosen.image || chosen.imageUrl) : null} size={38} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {chosen ? chosen.name : placeholder}
          </div>
          {chosen && (
            <div style={{ fontSize: 10.5, color: COLORS.textFaint }}>
              {detail(chosen)}{showStock ? `${detail(chosen) ? " · " : ""}stock ${Number(chosen.quantity || 0)}` : ""}
            </div>
          )}
        </span>
        <ChevronDown size={14} color={COLORS.textFaint} />
      </button>

      {open && (
        <div
          style={{
            position: "absolute", zIndex: 50, left: 0, right: 0, marginTop: 4, minWidth: 280,
            background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 8,
            padding: 8, boxShadow: "0 10px 30px rgba(0,0,0,0.45)",
          }}
        >
          <input
            className="mn-input" autoFocus placeholder="Naam, SKU, rang ya design"
            value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 8 }}
          />
          <div className="mn-scroll" style={{ maxHeight: 280, overflowY: "auto", display: "flex", flexDirection: "column", gap: 4 }}>
            {shown.length === 0 ? <EmptyRow text="Koi item nahi mila." /> : shown.map((i) => (
              <button
                key={i.id} type="button"
                onClick={() => { onPick(i); setOpen(false); setQ(""); }}
                style={{
                  display: "flex", alignItems: "center", gap: 9, textAlign: "left", cursor: "pointer",
                  background: i.id === value ? COLORS.surface2 : "none",
                  border: `1px solid ${i.id === value ? COLORS.accent : COLORS.borderSoft}`,
                  borderRadius: 7, padding: 6, color: COLORS.text,
                }}
              >
                <Thumb url={i.image || i.imageUrl} size={40} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12.5 }}>{i.name}</div>
                  <div style={{ fontSize: 10.5, color: COLORS.textFaint }}>{detail(i) || "—"}</div>
                </span>
                <span style={{ textAlign: "right" }}>
                  {showStock && (
                    <div style={{ fontSize: 11, color: Number(i.quantity || 0) > 0 ? COLORS.textDim : COLORS.negative }}>
                      {Number(i.quantity || 0)} pcs
                    </div>
                  )}
                  <div className="mn-num" style={{ fontSize: 11, color: COLORS.textFaint }}>{fmt(i.price)}</div>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Thumb({ url, size = 34, eager = false }) {
  const [broken, setBroken] = useState(false);
  // url is either a freshly-picked "data:..." string or a relative
  // "/inventory/<id>/image?v=..." path served by the API host.
  const src = url && url.startsWith("/") ? `${API_BASE_URL}${url}` : url;
  useEffect(() => { setBroken(false); }, [src]);
  return (
    <div style={{ width: size, height: size, borderRadius: 6, overflow: "hidden", background: COLORS.surface2, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      {src && !broken ? (
        // A lazy image that has not loaded yet prints as a blank box, so
        // anything on the bill is loaded eagerly.
        <img src={src} onError={() => setBroken(true)} loading={eager ? "eager" : "lazy"} decoding="async" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      ) : (
        <ImageIcon size={Math.round(size * 0.4)} color={COLORS.textFaint} />
      )}
    </div>
  );
}

function Inventory({ items, update, notify, role }) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [q, setQ] = useState("");
  // Sold out items drop out of the working list on their own, but the
  // record is NOT deleted: old bills point at it for their photo, and the
  // change history refers to it. Deleting would break both. "Khatam ho
  // gaya" brings them back into view so stock can be added again.
  const [showSoldOut, setShowSoldOut] = useState(false);
  const [catHelper, setCatHelper] = useState(false);
  const isOwner = role === "owner";
  const soldOut = items.filter((i) => Number(i.quantity || 0) <= 0);
  const matches = (i) =>
    `${i.name || ""}${i.sku || ""}${i.category || ""}${i.parentName || ""}${i.size || ""}${i.color || ""}`
      .toLowerCase().includes(q.toLowerCase());
  const filtered = items
    .filter((i) => (showSoldOut ? Number(i.quantity || 0) <= 0 : Number(i.quantity || 0) > 0))
    .filter(matches);
  const editingItem = items.find((i) => i.id === editingId);

  // Rows sharing a "Design / group name" are shown under one heading so a
  // shirt in five sizes reads as one product, not five unrelated lines.
  const grouped = useMemo(() => {
    const groups = [];
    const byParent = {};
    filtered.forEach((i) => {
      const parent = (i.parentName || "").trim();
      if (!parent) { groups.push({ parent: `__single_${i.id}`, isGroup: false, items: [i] }); return; }
      if (!byParent[parent]) {
        byParent[parent] = { parent, isGroup: true, items: [] };
        groups.push(byParent[parent]);
      }
      byParent[parent].items.push(i);
    });
    return groups.map((g) => ({
      ...g,
      totalQty: g.items.reduce((t, x) => t + Number(x.quantity || 0), 0),
      lowCount: g.items.filter((x) => x.alertEnabled && Number(x.quantity) <= Number(x.reorder)).length,
    }));
  }, [filtered]);

  // Category and group lists are built from what is already in the stock,
  // so the shopkeeper picks an existing one instead of retyping it (and
  // "Summer" / "summer " never become two categories). The + button on the
  // field is there for a genuinely new one.
  const categoryOptions = useMemo(
    () => [...new Set([...DEFAULT_CATEGORIES, ...items.map((i) => (i.category || "").trim())])].filter(Boolean),
    [items]
  );
  const groupOptions = useMemo(
    () => [...new Set(items.map((i) => (i.parentName || "").trim()))].filter(Boolean),
    [items]
  );
  const colorOptions = useMemo(
    () => [...new Set(items.map((i) => (i.color || "").trim()))].filter(Boolean),
    [items]
  );

  const baseFields = [
    { key: "name", label: "Item name", required: true },
    { key: "sku", label: "SKU", required: true },
    // Variants: each size/colour is its own row with its own stock and
    // cost, but rows sharing a Design name are grouped together below.
    { key: "parentName", label: "Design / group name", type: "combo", options: groupOptions, placeholder: "Naya design naam" },
    { key: "size", label: "Size", type: "select", options: ["", "XS", "S", "M", "L", "XL", "XXL", "Free size", "Unstitched"] },
    { key: "color", label: "Colour", type: "combo", options: colorOptions, placeholder: "Naya rang" },
    { key: "category", label: "Category", type: "combo", options: categoryOptions, placeholder: "Nayi category" },
    { key: "image", label: "Photo (optional)", type: "file" },
    { key: "quantity", label: "Quantity", type: "number", default: 0 },
    { key: "reorder", label: "Reorder level", type: "number", default: 5 },
    // Real (purchase) cost is visible and editable for EVERY role — staff,
    // manager and owner. Nothing is hidden; instead every edit is written to
    // the change history so the owner can see who changed what.
    { key: "cost", label: "Real cost — purchase (Rs)", type: "number", default: 0 },
    { key: "price", label: "Selling price (Rs)", type: "number", default: 0 },
    // Opt-in per item. Without this every one-off piece with qty 1 fires
    // an alert and the badge becomes noise nobody looks at.
    { key: "alertEnabled", label: "Low stock alert", type: "checkbox", hint: "Is item par alert bhejein", default: false },
  ];

  if (catHelper) return <CategoryHelper items={items} update={update} notify={notify} onClose={() => setCatHelper(false)} />;
  return (
    <Panel
      title="Inventory" addLabel="Add item" onAdd={() => setAdding(true)}
      count={`${items.length - soldOut.length} mojood${soldOut.length ? ` · ${soldOut.length} khatam` : ""}`}
      extra={(
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <SearchBox value={q} onChange={setQ} />
          {(role === "owner" || role === "manager") && <button className="mn-btn-ghost" style={{ fontSize: 12, whiteSpace: "nowrap" }} onClick={() => setCatHelper(true)}>Categories theek karein</button>}
          <button
            className={showSoldOut ? "mn-btn" : "mn-btn-ghost"} style={{ fontSize: 12, whiteSpace: "nowrap" }}
            onClick={() => setShowSoldOut((v) => !v)}
          >
            {showSoldOut ? `Mojood stock (${items.length - soldOut.length})` : `Khatam ho gaya (${soldOut.length})`}
          </button>
        </div>
      )}
    >
      <div style={{ padding: "10px 18px", fontSize: 11.5, color: COLORS.textFaint, borderBottom: `1px solid ${COLORS.borderSoft}` }}>
        Real cost sab ko dikhti hai aur sab edit kar sakte hain — lekin har tabdeeli owner ke <b style={{ color: COLORS.textDim }}>Change history</b> mein save hoti hai (kis ne, kab, kya se kya kiya). Low stock alert sirf un items par aata hai jin par ghanti <b style={{ color: COLORS.accent }}>on</b> ki gayi ho.
      </div>
      {adding && (
        <AddForm
          title="New inventory item" fields={baseFields} onCancel={() => setAdding(false)}
          // Ek hi naam ke kai items hon to bill par yeh pata nahi chalta
          // ke kaun sa becha gaya. Naam likhte waqt hi bata dena behtar
          // hai — baad mein har bill alag se theek karna parta hai.
          warn={(vals) => duplicateNameWarning(items, vals.name)}
          onSave={(v) => {
            update((list) => [...list, { id: genId(), ...v, quantity: Number(v.quantity), reorder: Number(v.reorder), cost: Number(v.cost || 0), price: Number(v.price) }]);
            setAdding(false);
            notify("Item added");
          }}
        />
      )}
      {editingItem && (
        <AddForm
          // Remount per item, otherwise the form keeps the previous item's
          // values and the category field keeps its typing/list mode.
          key={editingId}
          title={`Edit — ${editingItem.name}`} fields={baseFields} initialValues={editingItem} onCancel={() => setEditingId(null)}
          onSave={(v) => {
            // Every edit must say why — it lands in the owner's history.
            if (!askReason("Is item mein badlav kyun kar rahe hain?")) return;
            update((list) => list.map((x) => x.id === editingId
              ? { ...x, ...v, quantity: Number(v.quantity), reorder: Number(v.reorder), cost: Number(v.cost || 0), price: Number(v.price) }
              : x
            ));
            setEditingId(null);
            notify("Item updated");
          }}
        />
      )}
      {filtered.length === 0 ? <EmptyRow text="Koi item nahi mila." /> : (
        <div className="mn-tablewrap"><table className="mn-table">
          <thead><tr><th></th><th>Item</th><th>SKU</th><th>Category</th><th>Qty</th><th>Real cost</th><th>Price</th><th>Margin</th><th>Stock value</th><th></th></tr></thead>
          <tbody>
            {grouped.map((g) => (
              <Fragment key={g.parent}>
                {g.isGroup && (
                  <tr>
                    <td colSpan={10} style={{ background: COLORS.surface2, padding: "8px 12px", fontSize: 12.5, fontWeight: 600 }}>
                      {g.parent}
                      <span style={{ color: COLORS.textFaint, fontWeight: 400, marginLeft: 8 }}>
                        {g.items.length} variants · total {g.totalQty} pcs
                        {g.lowCount > 0 && <span style={{ color: COLORS.negative }}> · {g.lowCount} low</span>}
                      </span>
                    </td>
                  </tr>
                )}
                {g.items.map((i) => {
              const low = i.alertEnabled && Number(i.quantity) <= Number(i.reorder);
              const margin = Number(i.price) > 0
                ? Math.round(((Number(i.price) - Number(i.cost || 0)) / Number(i.price)) * 100)
                : 0;
              const variantLabel = [i.size, i.color].filter(Boolean).join(" · ");
              return (
                <tr key={i.id}>
                  {/* Same size for every row — variants and standalone
                      items alike, so the column lines up cleanly. */}
                  <td><Thumb url={i.image || i.imageUrl} size={74} /></td>
                  <td style={g.isGroup ? { paddingLeft: 26 } : undefined}>
                    {g.isGroup ? (variantLabel || i.name) : i.name}
                    {!g.isGroup && variantLabel && <span style={{ color: COLORS.textFaint, fontSize: 11.5, marginLeft: 6 }}>{variantLabel}</span>}
                  </td>
                  <td style={{ color: COLORS.textFaint }}>{i.sku}</td>
                  <td style={{ color: COLORS.textDim }}>{i.category}</td>
                  <td className="mn-num" style={{ color: low ? COLORS.negative : COLORS.text }}>{i.quantity}{low && " ⚠"}</td>
                  <td className="mn-num">{fmt(i.cost)}</td>
                  <td className="mn-num">{fmt(i.price)}</td>
                  <td className="mn-num" style={{ color: margin >= 30 ? COLORS.positive : margin > 0 ? COLORS.accent : COLORS.negative }}>{margin}%</td>
                  <td className="mn-num" style={{ color: COLORS.textDim }}>{fmt(Number(i.cost || 0) * Number(i.quantity || 0))}</td>
                  <td style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                    {/* One-click alert toggle — turning it on for a dozen
                        items shouldn't mean opening a dozen edit forms. */}
                    <button
                      onClick={() => update((list) => list.map((x) => (x.id === i.id ? { ...x, alertEnabled: !x.alertEnabled } : x)))}
                      title={i.alertEnabled ? "Alert on — band karne ke liye click karein" : "Alert off — chalu karne ke liye click karein"}
                      style={{ background: "none", border: "none", color: i.alertEnabled ? COLORS.accent : COLORS.textFaint, cursor: "pointer", padding: 2, opacity: i.alertEnabled ? 1 : 0.45 }}
                    >
                      <Bell size={14} />
                    </button>
                    <button onClick={() => setEditingId(i.id)} title="Edit" style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer", padding: 2 }}>
                      <Pencil size={14} />
                    </button>
                    {canDelete(role) && <DeleteBtn onClick={() => update((list) => list.filter((x) => x.id !== i.id))} />}
                  </td>
                </tr>
              );
                })}
              </Fragment>
            ))}
          </tbody>
        </table></div>
      )}
    </Panel>
  );
}

function PaymentEditor({ order, accounts, onSave, onClose }) {
  const [amountPaid, setAmountPaid] = useState(order.amountPaid || 0);
  const [dueDate, setDueDate] = useState(order.dueDate || "");
  const [accountId, setAccountId] = useState((accounts && accounts[0] && accounts[0].id) || "");
  const due = Math.max(0, Number(order.sell || 0) - Number(amountPaid || 0));
  const delta = Number(amountPaid || 0) - Number(order.amountPaid || 0);
  return (
    <div style={{ position: "absolute", zIndex: 10, background: COLORS.surface2, border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: 12, width: 230, boxShadow: "0 8px 20px rgba(0,0,0,0.35)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 600 }}>Record payment</span>
        <button onClick={onClose} style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer" }}><X size={14} /></button>
      </div>
      <label style={{ fontSize: 10.5, color: COLORS.textFaint, display: "block", marginBottom: 3 }}>Total bill: {fmt(order.sell)}</label>
      <label style={{ fontSize: 10.5, color: COLORS.textFaint, display: "block", marginBottom: 3, marginTop: 6 }}>Amount received (Rs)</label>
      <input className="mn-input" type="number" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} />
      <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
        <button className="mn-btn-ghost" style={{ fontSize: 11, padding: "5px 8px" }} onClick={() => setAmountPaid(0)}>Mark udhar</button>
        <button className="mn-btn-ghost" style={{ fontSize: 11, padding: "5px 8px" }} onClick={() => setAmountPaid(order.sell)}>Mark full paid</button>
      </div>
      <div style={{ fontSize: 11, color: due > 0 ? COLORS.negative : COLORS.positive, margin: "8px 0" }}>
        {due > 0 ? `Due: ${fmt(due)}` : "Fully paid"}
      </div>
      {due > 0 && (
        <>
          <label style={{ fontSize: 10.5, color: COLORS.textFaint, display: "block", marginBottom: 3 }}>Due date (optional)</label>
          <input className="mn-input" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </>
      )}
      {delta > 0 && accounts && accounts.length > 0 && (
        <>
          <label style={{ fontSize: 10.5, color: COLORS.textFaint, display: "block", marginBottom: 3, marginTop: 8 }}>Received into account</label>
          <select className="mn-input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </>
      )}
      <button className="mn-btn" style={{ width: "100%", justifyContent: "center", marginTop: 10 }} onClick={() => onSave({ amountPaid: Number(amountPaid) || 0, dueDate: due > 0 ? dueDate : "" }, delta > 0 ? accountId : null, delta)}>Save</button>
    </div>
  );
}

function Orders({ orders, inventory, accounts, update, updateAccounts, notify, role, user, settings, reload, onExchange }) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [returning, setReturning] = useState(null);
  const [paying, setPaying] = useState(null);
  const [viewingBill, setViewingBill] = useState(null);
  const [fixingLine, setFixingLine] = useState(null);
  const [dueOnly, setDueOnly] = useState(false);
  const [sellerFilter, setSellerFilter] = useState("");
  const [sendingBulk, setSendingBulk] = useState(false);
  const [confirmOnly, setConfirmOnly] = useState(false);
  const [exchangeFrom, setExchangeFrom] = useState(null);
  const isOwner = role === "owner";
  const isManagerOrAbove = role === "owner" || role === "manager";

  // Pending parcels that haven't been confirmed yet — these are the ones
  // that turn into returns if they go out unchecked.
  const unconfirmed = orders.filter(
    (o) => o.status === "Pending" && o.phone && !["Confirmed", "Sent", "Cancelled"].includes(o.confirmationStatus)
  );

  const sendAllConfirmations = async () => {
    setSendingBulk(true);
    try {
      const res = await sendConfirmationBulk(unconfirmed.map((o) => o.id));
      notify(`${res.sent} message bheje${res.failed.length ? `, ${res.failed.length} fail` : ""}`);
      reload && reload();
    } catch (err) {
      notify(`WhatsApp failed: ${err.message}`);
    } finally { setSendingBulk(false); }
  };

  // Orders still owing money — the udhaar list.
  const withDue = orders.filter((o) => o.status !== "Returned" && Number(o.sell || 0) - Number(o.amountPaid || 0) > 0);
  const totalDue = withDue.reduce((t, o) => t + (Number(o.sell || 0) - Number(o.amountPaid || 0)), 0);
  const sellerNames = [...new Set(orders.map((o) => o.soldBy).filter(Boolean))].sort();
  const shown = (confirmOnly ? unconfirmed : dueOnly ? withDue : orders).filter((o) => !sellerFilter || o.soldBy === sellerFilter);

  const fields = [
    { key: "orderNo", label: "Order No", default: "ORD-" + Math.floor(1000 + Math.random() * 9000), required: true },
    { key: "customer", label: "Customer name", required: true },
    { key: "phone", label: "Phone (WhatsApp)" },
    { key: "customerEmail", label: "Email (zaroori nahi)" },
    { key: "city", label: "City" },
    { key: "product", label: "Product" },
    { key: "qty", label: "Qty", type: "number", default: 1 },
    { key: "sell", label: "Sale amount (Rs)", type: "number", default: 0 },
    ...(isManagerOrAbove ? [{ key: "cost", label: "Cost amount (Rs)", type: "number", default: 0 }] : []),
    { key: "courier", label: "Courier", type: "combo", options: COURIERS, placeholder: "Courier chunein ya naya likhein" },
    { key: "tracking", label: "Tracking No" },
    { key: "channel", label: "Sales channel", type: "select", options: ["Website", "Instagram", "WhatsApp", "Facebook", "Walk-in / POS", "Other"] },
    { key: "deliveryCharge", label: "Delivery charge (Rs)", type: "number", default: settings?.default_delivery_charge || 0 },
    { key: "status", label: "Status", type: "select", options: ["Pending", "Shipped", "Delivered", "Returned"] },
    { key: "amountPaid", label: "Amount received now (Rs)", type: "number", default: 0 },
    { key: "method", label: "Payment method", type: "select", options: ["COD", "Bank Transfer", "JazzCash", "EasyPaisa"] },
    // Who wrote this bill. Pre-filled with the logged-in user but editable,
    // so an owner entering yesterday's counter sales can credit the right person.
    { key: "billedBy", label: "Billed by", default: user?.name || "" },
    // Kis ke through sale hui — staff, affiliate, ya koi aur. Baad mein
    // koi masla ho to yahi batata hai ke order kahan se aya tha.
    { key: "soldBy", label: "Sold by — kis ke through", type: "seller", default: user?.name || "" },
  ];

  // Clicking the status badge cycles Pending -> Shipped -> Delivered.
  // Returns are deliberately NOT part of the cycle any more — they open the
  // proper return form instead (reason + refund + return charge + restock).
  const cycleStatus = (o) => {
    if (o.status === "Returned") return;
    const order = ["Pending", "Shipped", "Delivered"];
    const idx = order.indexOf(o.status);
    const next = order[(idx + 1) % order.length];
    const patch = { status: next };
    if (next === "Delivered") patch.deliveredAt = todayISO();
    update((list) => list.map((x) => (x.id === o.id ? { ...x, ...patch } : x)));
  };
  const savePayment = (o, patch, accountId, delta) => {
    update((list) => list.map((x) => (x.id === o.id ? { ...x, ...patch } : x)));
    if (accountId && delta > 0 && updateAccounts) {
      updateAccounts((list) => list.map((a) => (a.id === accountId ? { ...a, balance: Number(a.balance || 0) + delta } : a)));
    }
    setEditingId(null);
  };

  // Reprinting an old bill. The line items come from the server, which
  // matched the order's product summary back to stock — so a sale from
  // months ago prints with its photos. Per-line prices were never stored
  // on an order, only the total, so the lines show what was sold and the
  // totals below show the money.
  if (viewingBill) {
    const lines = viewingBill.items || [];
    const pickProduct = async (chosen) => {
      // Keep every other line as it was; only the one being corrected
      // changes. Prices already on the bill are preserved.
      const next = lines.map((l, i) => (
        i === fixingLine
          ? { id: chosen.id, qty: l.qty || 1, price: l.price ?? chosen.price }
          : { id: l.inventoryId, qty: l.qty || 1, price: l.price }
      ));
      if (next.some((l) => !l.id)) {
        notify("Pehle har line ka product chunein");
        return;
      }
      try {
        const saved = await setOrderItems(viewingBill.id, next);
        setViewingBill(saved);
        setFixingLine(null);
        // Deliberately NOT update(): that runs the generic diff-sync,
        // which would push this row — line items, photo urls and all —
        // straight back at the server and undo the correction that was
        // just saved. The server already has the truth; re-read it.
        if (reload) reload();
        notify("Bill theek ho gaya");
      } catch (err) {
        notify(`Save nahi hua: ${err.message}`);
      }
    };

    const bill = {
      ...viewingBill,
      items: (viewingBill.items || []).map((it, i) => ({
        id: it.inventoryId || `${viewingBill.id}-${i}`,
        name: it.name,
        qty: it.qty,
        price: it.price,
        image: it.imageUrl,
      })),
      subtotal: Number(viewingBill.sell || 0) + Number(viewingBill.discount || 0),
      discount: 0,
    };
    return (
      <div>
        <ReceiptView
          receipt={bill} inventory={inventory || []} backLabel="Wapas"
          onNew={() => { setViewingBill(null); setFixingLine(null); }}
          onFixItems={(idx) => setFixingLine(idx)}
        />
        {fixingLine !== null && lines[fixingLine] && (
          <div className="mn-noprint" style={{ maxWidth: 380, margin: "0 auto" }}>
            <ItemFixer
              line={lines[fixingLine]} allItems={inventory || []}
              onPick={pickProduct} onCancel={() => setFixingLine(null)}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <Panel
      title="Orders & parcels" addLabel="Add order" onAdd={() => setAdding(true)}
      count={`${shown.length} orders${totalDue > 0 ? ` · baqaya ${fmt(totalDue)}` : ""}`}
      extra={(
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {sellerNames.length > 0 && (
            <select
              className="mn-input" style={{ width: 170 }}
              value={sellerFilter} onChange={(e) => setSellerFilter(e.target.value)}
            >
              <option value="">Sold by — sab</option>
              {sellerNames.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          )}
          <button
            className={dueOnly ? "mn-btn" : "mn-btn-ghost"} style={{ fontSize: 12 }}
            onClick={() => { setDueOnly((v) => !v); setConfirmOnly(false); }}
          >
            <Wallet size={13} /> Udhaar {withDue.length > 0 ? `(${withDue.length})` : ""}
          </button>
          {unconfirmed.length > 0 && (
            <button className={confirmOnly ? "mn-btn" : "mn-btn-ghost"} style={{ fontSize: 12 }} onClick={() => { setConfirmOnly((v) => !v); setDueOnly(false); }}>
              <Check size={13} /> Confirm baaqi ({unconfirmed.length})
            </button>
          )}
          {unconfirmed.length > 0 && (
            <button className="mn-btn-ghost" style={{ fontSize: 12 }} disabled={sendingBulk} onClick={sendAllConfirmations}>
              <MessageCircle size={13} /> {sendingBulk ? "Bhej raha hai..." : `WhatsApp ${unconfirmed.length} ko`}
            </button>
          )}
        </div>
      )}
    >
      {adding && (
        <AddForm
          title="New order" fields={fields} onCancel={() => setAdding(false)}
          footer={(vals) => <CustomerRiskBanner phone={vals.phone} />}
          onSave={(v) => {
            update((list) => [...list, { id: genId(), ...v, qty: Number(v.qty), sell: Number(v.sell), cost: Number(v.cost || 0), amountPaid: Number(v.amountPaid || 0), dueDate: "", date: todayISO() }]);
            setAdding(false);
            notify("Order added");
          }}
        />
      )}
      {paying && (
        <PaymentPanel
          order={paying} accounts={accounts} notify={notify}
          onCancel={() => setPaying(null)}
          onDone={() => { setPaying(null); reload && reload(); }}
        />
      )}
      {returning && (
        <ReturnForm
          order={returning}
          settings={settings}
          onCancel={() => { setReturning(null); setExchangeFrom(null); }}
          onDone={(msg) => {
            const ex = exchangeFrom;
            setReturning(null); setExchangeFrom(null); notify(msg); reload && reload();
            // Exchange: the old piece is now returned (stock back, refund
            // recorded); carry on straight into a new bill for the same customer.
            if (ex && onExchange) onExchange(ex);
          }}
        />
      )}
      {shown.length === 0 ? <EmptyRow text={dueOnly ? "Kisi customer par udhaar baqi nahi." : "Abhi tak koi order nahi."} /> : (
        <div className="mn-tablewrap"><table className="mn-table">
          <thead><tr><th>Order</th><th>Customer</th><th>Product</th><th>Amount</th>{isManagerOrAbove && <th>Cost</th>}{isManagerOrAbove && <th>Profit</th>}<th>Courier / Tracking</th><th>Status</th><th>Confirmation</th><th>Sold by</th><th>Billed by</th><th>Payment</th><th></th>{canDelete(role) && <th></th>}</tr></thead>
          <tbody>
            {shown.map((o) => {
              const pStatus = paymentStatusOf(o);
              const due = amountDueOf(o);
              return (
                <tr key={o.id}>
                  <td>{o.orderNo}</td>
                  <td>
                    {o.customer}
                    {o.phone && <div style={{ fontSize: 11, color: COLORS.textFaint }}>{o.phone}</div>}
                  </td>
                  <td><OrderProductCell order={o} onFix={() => { setViewingBill(o); setFixingLine(0); }} /></td>
                  <td className="mn-num">{fmt(o.sell)}</td>
                  <td style={{ color: COLORS.textFaint, fontSize: 12 }}>{o.courier || "—"}{o.tracking ? ` · ${o.tracking}` : ""}</td>
                  <td>
                    <button onClick={() => cycleStatus(o)} style={{ background: "none", border: "none", cursor: "pointer", padding: 0 }}><Badge text={o.status} tone={orderStatusTone[o.status]} /></button>
                    {o.status === "Returned" && o.returnReason && <div style={{ fontSize: 10.5, color: COLORS.textFaint, marginTop: 3 }}>{o.returnReason}</div>}
                  </td>
                  <td>
                    <ConfirmationCell order={o} notify={notify} onChanged={reload} />
                    <WaButton phone={o.phone} text={orderWaText(o)} style={{ marginTop: 4 }} />
                  </td>
                  {/* Sold by = kis ke through. Badge marks an affiliate
                      sale so it stands out from an in-house one. */}
                  <td style={{ fontSize: 12 }}>
                    {o.soldBy ? (
                      <>
                        <div style={{ color: COLORS.text }}>{o.soldBy}</div>
                        {o.soldByType === "Affiliate" && <Badge text="Affiliate" tone="info" />}
                      </>
                    ) : <span style={{ color: COLORS.textFaint }}>—</span>}
                  </td>
                  <td style={{ color: COLORS.textFaint, fontSize: 12 }}>{o.billedBy || "—"}</td>
                  <td style={{ position: "relative" }}>
                    <button onClick={() => setEditingId(editingId === o.id ? null : o.id)} style={{ background: "none", border: "none", cursor: "pointer", padding: 0, textAlign: "left" }}>
                      <Badge text={pStatus} tone={paymentTone[pStatus]} />
                      {due > 0 && <div style={{ fontSize: 10.5, color: COLORS.textFaint, marginTop: 3 }}>Due {fmt(due)}{o.dueDate ? ` · ${o.dueDate}` : ""}</div>}
                    </button>
                    {editingId === o.id && (
                      <PaymentEditor order={o} accounts={accounts || []} onClose={() => setEditingId(null)} onSave={(patch, accountId, delta) => savePayment(o, patch, accountId, delta)} />
                    )}
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                      {/* Reprint any bill, including ones made before the
                          photos existed — the lines are rebuilt from the
                          order and matched back to stock. */}
                      <button className="mn-btn-ghost" style={{ fontSize: 11, padding: "4px 8px" }} onClick={() => setViewingBill(o)}>
                        <Receipt size={12} /> Bill
                      </button>
                      {o.status !== "Returned" && Number(o.sell || 0) - Number(o.amountPaid || 0) > 0 && (
                        <button className="mn-btn-ghost" style={{ fontSize: 11, padding: "4px 8px", color: COLORS.accent }} onClick={() => setPaying(o)}>
                          <Wallet size={12} /> Payment
                        </button>
                      )}
                      {o.status !== "Returned" && (
                        <button className="mn-btn-ghost" style={{ fontSize: 11, padding: "4px 8px" }} onClick={() => setReturning(o)}>
                          <Undo2 size={12} /> Return
                        </button>
                      )}
                      {o.status !== "Returned" && (
                        <button className="mn-btn-ghost" style={{ fontSize: 11, padding: "4px 8px" }} title="Purana wapis lein, naya dein" onClick={() => { setExchangeFrom(o); setReturning(o); }}>
                          <RefreshCw size={12} /> Exchange
                        </button>
                      )}
                    </div>
                  </td>
                  {canDelete(role) && <td><DeleteBtn onClick={() => update((list) => list.filter((x) => x.id !== o.id))} /></td>}
                </tr>
              );
            })}
          </tbody>
        </table></div>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------
// Return form — one screen that does the whole return:
// reason, refund given back, courier's return charge, and whether the
// stock goes back on the shelf. The backend does all four in one
// transaction and writes it to the change history.
// ---------------------------------------------------------------
const RETURN_REASONS = ["Size issue", "Quality issue", "Wrong item sent", "Customer changed mind", "Damaged in transit", "Not received / refused", "Other"];

function ReturnForm({ order, settings, onCancel, onDone }) {
  const [reason, setReason] = useState(RETURN_REASONS[0]);
  const [note, setNote] = useState("");
  const [refundAmount, setRefundAmount] = useState(Number(order.amountPaid || 0));
  const [returnCharge, setReturnCharge] = useState(Number(settings?.default_return_charge || 0));
  const [restock, setRestock] = useState(true);
  const [saving, setSaving] = useState(false);

  const loss = Number(returnCharge || 0) + Number(refundAmount || 0) + Number(order.deliveryCharge || 0);

  const submit = async () => {
    setSaving(true);
    try {
      const fullReason = note.trim() ? `${reason} — ${note.trim()}` : reason;
      const res = await returnOrder(order.id, {
        reason: fullReason,
        refundAmount: Number(refundAmount) || 0,
        returnCharge: Number(returnCharge) || 0,
        restock,
      });
      const back = (res.restocked || []).map((r) => `${r.name} +${r.added}`).join(", ");
      onDone(back ? `Return saved. Stock wapas: ${back}` : "Return saved");
    } catch (err) {
      onDone(`Return failed: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ padding: 18, borderBottom: `1px solid ${COLORS.border}`, background: COLORS.surface2 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <span style={{ fontSize: 13.5, fontWeight: 600 }}>Return — {order.orderNo} · {order.customer}</span>
        <button onClick={onCancel} style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer" }}><X size={16} /></button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px,1fr))", gap: 10 }}>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Return reason</label>
          <select className="mn-input" value={reason} onChange={(e) => setReason(e.target.value)}>
            {RETURN_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Detail (optional)</label>
          <input className="mn-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. medium chahiye tha" />
        </div>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Refund to customer (Rs)</label>
          <input className="mn-input" type="number" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} />
        </div>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Courier return charge (Rs)</label>
          <input className="mn-input" type="number" value={returnCharge} onChange={(e) => setReturnCharge(e.target.value)} />
        </div>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Stock wapas inventory mein?</label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, paddingTop: 6 }}>
            <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />
            {restock ? "Haan — quantity add ho jayegi" : "Nahi — item damaged / khatam"}
          </label>
        </div>
      </div>
      <div style={{ marginTop: 12, fontSize: 12.5, color: COLORS.negative }}>
        Is return ka total nuqsan: <span className="mn-num">{fmt(loss)}</span>
        <span style={{ color: COLORS.textFaint }}> (delivery + return charge + refund)</span>
      </div>
      <div style={{ marginTop: 14, display: "flex", gap: 8 }}>
        <button className="mn-btn" onClick={submit} disabled={saving}>{saving ? "Saving..." : "Confirm return"}</button>
        <button className="mn-btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

// Dedicated Returns tab — every returned order in one place with the
// reasons, the money lost, and a reason-wise summary so patterns show up.
function Returns({ orders, notify, role, settings, reload }) {
  const [returning, setReturning] = useState(null);
  const [undoing, setUndoing] = useState(null);
  const [q, setQ] = useState("");
  const returned = orders.filter((o) => o.status === "Returned");
  const totalLoss = returned.reduce(
    (t, o) => t + Number(o.returnCharge || 0) + Number(o.refundAmount || 0) + Number(o.deliveryCharge || 0), 0
  );
  const returnRate = orders.length ? Math.round((returned.length / orders.length) * 1000) / 10 : 0;

  const byReason = useMemo(() => {
    const map = {};
    returned.forEach((o) => {
      const key = (o.returnReason || "Not specified").split(" — ")[0];
      map[key] = (map[key] || 0) + 1;
    });
    return Object.entries(map).map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count);
  }, [returned]);

  // Searchable, because after a few hundred orders scrolling to find the
  // right one is hopeless. Shows all matches, not just the newest 25.
  const pending = orders
    .filter((o) => o.status !== "Returned")
    .filter((o) => `${o.orderNo || ""} ${o.customer || ""} ${o.phone || ""} ${o.product || ""}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px,1fr))", gap: 12 }}>
        <StatCard label="Returned orders" value={returned.length} sub={`${returnRate}% of all orders`} tone={returnRate > 20 ? "negative" : undefined} />
        <StatCard label="Total return loss" value={fmt(totalLoss)} sub="Delivery + return charge + refunds" tone="negative" />
        <StatCard label="Top reason" value={byReason[0]?.reason || "—"} sub={byReason[0] ? `${byReason[0].count} orders` : "Koi return nahi"} />
      </div>

      {returning && (
        <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9 }}>
          <ReturnForm
            order={returning} settings={settings}
            onCancel={() => setReturning(null)}
            onDone={(msg) => { setReturning(null); notify(msg); reload && reload(); }}
          />
        </div>
      )}

      {undoing && (
        <UndoReturnForm
          order={undoing} notify={notify}
          onCancel={() => setUndoing(null)}
          onDone={() => { setUndoing(null); reload && reload(); }}
        />
      )}

      <Panel title="Returned orders" count={`${returned.length} returns`}>
        {returned.length === 0 ? <EmptyRow text="Abhi tak koi return nahi — achi baat hai." /> : (
          <div className="mn-tablewrap"><table className="mn-table">
            <thead><tr><th>Order</th><th>Customer</th><th>City</th><th>Product</th><th>Reason</th><th>Refund</th><th>Return charge</th><th>Restocked</th><th>Date</th><th></th></tr></thead>
            <tbody>
              {returned.map((o) => (
                <tr key={o.id}>
                  <td>{o.orderNo}</td>
                  <td>{o.customer}</td>
                  <td style={{ color: COLORS.textDim }}>{o.city || "—"}</td>
                  <td><OrderProductCell order={{ ...o, qty: null }} size={26} /></td>
                  <td style={{ fontSize: 12 }}>{o.returnReason || "—"}</td>
                  <td className="mn-num">{fmt(o.refundAmount)}</td>
                  <td className="mn-num">{fmt(o.returnCharge)}</td>
                  <td>{o.restocked ? <Badge text="Yes" tone="positive" /> : <Badge text="No" />}</td>
                  <td style={{ color: COLORS.textFaint, fontSize: 12 }}>{o.returnedAt || o.date}</td>
                  <td style={{ textAlign: "right" }}>
                    <button className="mn-btn-ghost" style={{ fontSize: 11, padding: "4px 8px" }} onClick={() => setUndoing(o)}>
                      <RefreshCw size={11} /> Undo
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Panel>

      <Panel title="Naya return record karein" count={`${pending.length} active orders`} extra={<SearchBox value={q} onChange={setQ} />}>
        {pending.length === 0 ? <EmptyRow text="Koi active order nahi." /> : (
          <div className="mn-tablewrap"><table className="mn-table">
            <thead><tr><th>Order</th><th>Customer</th><th>Amount</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {pending.slice(0, 60).map((o) => (
                <tr key={o.id}>
                  <td>{o.orderNo}</td>
                  <td>{o.customer}</td>
                  <td className="mn-num">{fmt(o.sell)}</td>
                  <td><Badge text={o.status} tone={orderStatusTone[o.status]} /></td>
                  <td style={{ textAlign: "right" }}>
                    <button className="mn-btn-ghost" style={{ fontSize: 11, padding: "4px 8px" }} onClick={() => setReturning(o)}>
                      <Undo2 size={12} /> Mark returned
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Panel>

      {byReason.length > 0 && (
        <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
          <SectionHeading title="Return reasons" />
          {byReason.map((r) => (
            <div key={r.reason} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "6px 0" }}>
              <span>{r.reason}</span>
              <span className="mn-num" style={{ color: COLORS.accent }}>{r.count}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Employees({ employees, accounts, update, updateAccounts, notify, role }) {
  const [adding, setAdding] = useState(false);
  const isOwner = role === "owner";
  // Salary and the "pay from" action are open to the manager too — the
  // history records who marked a salary paid and from which account.
  const canSeePay = role === "owner" || role === "manager";
  const fields = [
    { key: "name", label: "Name", required: true },
    { key: "role", label: "Role" },
    { key: "image", label: "Photo (optional)", type: "file" },
    { key: "salary", label: "Monthly salary (Rs)", type: "number", default: 0 },
    { key: "phone", label: "Phone" },
    { key: "joined", label: "Join date", type: "date", default: todayISO() },
    { key: "status", label: "This month's salary", type: "select", options: ["Pending", "Paid"] },
  ];
  const markPaid = (e, accountId) => {
    if (accountId && updateAccounts) updateAccounts((list) => list.map((a) => (a.id === accountId ? { ...a, balance: Number(a.balance || 0) - Number(e.salary || 0) } : a)));
    update((list) => list.map((x) => (x.id === e.id ? { ...x, status: "Paid", paidFrom: accountId || "" } : x)));
  };
  const markPending = (e) => {
    if (e.paidFrom && updateAccounts) updateAccounts((list) => list.map((a) => (a.id === e.paidFrom ? { ...a, balance: Number(a.balance || 0) + Number(e.salary || 0) } : a)));
    update((list) => list.map((x) => (x.id === e.id ? { ...x, status: "Pending", paidFrom: "" } : x)));
  };

  return (
    <Panel title="Employees" addLabel="Add employee" onAdd={() => setAdding(true)} count={`${employees.length} employees`}>
      {adding && (
        <AddForm
          title="New employee" fields={fields} onCancel={() => setAdding(false)}
          onSave={(v) => {
            update((list) => [...list, { id: genId(), ...v, salary: Number(v.salary), paidFrom: "" }]);
            setAdding(false);
            notify("Employee added");
          }}
        />
      )}
      {employees.length === 0 ? <EmptyRow text="Koi employee add nahi hua." /> : (
        <div className="mn-tablewrap"><table className="mn-table">
          <thead><tr><th></th><th>Name</th><th>Role</th>{canSeePay && <th>Salary</th>}<th>Phone</th><th>Joined</th>{canSeePay && <th>This month</th>}{canDelete(role) && <th></th>}</tr></thead>
          <tbody>
            {employees.map((e) => (
              <tr key={e.id}>
                <td><Thumb url={e.image} /></td>
                <td>{e.name}</td>
                <td style={{ color: COLORS.textDim }}>{e.role}</td>
                {canSeePay && <td className="mn-num">{fmt(e.salary)}</td>}
                <td style={{ color: COLORS.textFaint, fontSize: 12 }}>{e.phone}</td>
                <td style={{ color: COLORS.textFaint, fontSize: 12 }}>{e.joined}</td>
                {canSeePay && (
                  <td>
                    {e.status === "Paid" ? (
                      <button onClick={() => markPending(e)} style={{ background: "none", border: "none", cursor: "pointer", padding: 0 }}><Badge text="Paid" tone="positive" /></button>
                    ) : (
                      <select className="mn-input" style={{ fontSize: 11, padding: "4px 6px", width: 130 }} value="" onChange={(ev) => { if (ev.target.value) markPaid(e, ev.target.value); }}>
                        <option value="">Pay from...</option>
                        {(accounts || []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                      </select>
                    )}
                  </td>
                )}
                {canDelete(role) && <td><DeleteBtn onClick={() => update((list) => list.filter((x) => x.id !== e.id))} /></td>}
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </Panel>
  );
}

function Affiliates({ affiliates, accounts, update, updateAccounts, notify }) {
  const [adding, setAdding] = useState(false);
  const fields = [
    { key: "name", label: "Affiliate / partner", required: true },
    { key: "platform", label: "Platform", type: "select", options: ["Website", "Instagram", "TikTok", "Facebook", "Pinterest", "WhatsApp", "Other"] },
    { key: "rate", label: "Commission rate (%)", type: "number", default: 10 },
    { key: "sales", label: "Sales generated (Rs)", type: "number", default: 0 },
    { key: "commission", label: "Commission owed (Rs)", type: "number", default: 0 },
    { key: "status", label: "Status", type: "select", options: ["Active", "Inactive"] },
  ];
  const markPaid = (a, accountId) => {
    if (accountId && updateAccounts) updateAccounts((list) => list.map((x) => (x.id === accountId ? { ...x, balance: Number(x.balance || 0) - Number(a.commission || 0) } : x)));
    update((list) => list.map((x) => (x.id === a.id ? { ...x, payment: "Paid", paidFrom: accountId || "" } : x)));
  };
  const markPending = (a) => {
    if (a.paidFrom && updateAccounts) updateAccounts((list) => list.map((x) => (x.id === a.paidFrom ? { ...x, balance: Number(x.balance || 0) + Number(a.commission || 0) } : x)));
    update((list) => list.map((x) => (x.id === a.id ? { ...x, payment: "Pending", paidFrom: "" } : x)));
  };

  return (
    <Panel title="Affiliates" addLabel="Add affiliate" onAdd={() => setAdding(true)} count={`${affiliates.length} partners`}>
      {adding && (
        <AddForm
          title="New affiliate" fields={fields} onCancel={() => setAdding(false)}
          onSave={(v) => {
            update((list) => [...list, { id: genId(), ...v, rate: Number(v.rate), sales: Number(v.sales), commission: Number(v.commission), payment: "Pending", paidFrom: "" }]);
            setAdding(false);
            notify("Affiliate added");
          }}
        />
      )}
      {affiliates.length === 0 ? <EmptyRow text="Koi affiliate add nahi hua." /> : (
        <>
          <div className="mn-tablewrap"><table className="mn-table">
            <thead><tr><th>Partner</th><th>Platform</th><th>Rate</th><th>Sales</th><th>Commission</th><th>Net profit</th><th>Status</th><th>Payment</th><th></th></tr></thead>
            <tbody>
              {affiliates.map((a) => {
                const netProfit = Number(a.sales || 0) - Number(a.commission || 0);
                return (
                  <tr key={a.id}>
                    <td>{a.name}</td>
                    <td style={{ color: COLORS.textDim }}>{a.platform}</td>
                    <td className="mn-num">{a.rate}%</td>
                    <td className="mn-num">{fmt(a.sales)}</td>
                    <td className="mn-num">{fmt(a.commission)}</td>
                    <td className="mn-num" style={{ color: netProfit >= 0 ? COLORS.positive : COLORS.negative }}>{fmt(netProfit)}</td>
                    <td><Badge text={a.status} tone={a.status === "Active" ? "info" : undefined} /></td>
                    <td>
                      {a.payment === "Paid" ? (
                        <button onClick={() => markPending(a)} style={{ background: "none", border: "none", cursor: "pointer", padding: 0 }}><Badge text="Paid" tone="positive" /></button>
                      ) : (
                        <select className="mn-input" style={{ fontSize: 11, padding: "4px 6px", width: 130 }} value="" onChange={(ev) => { if (ev.target.value) markPaid(a, ev.target.value); }}>
                          <option value="">Pay from...</option>
                          {(accounts || []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                        </select>
                      )}
                    </td>
                    <td><DeleteBtn onClick={() => update((list) => list.filter((x) => x.id !== a.id))} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
          {(() => {
            const totalSales = affiliates.reduce((s, a) => s + Number(a.sales || 0), 0);
            const totalCommission = affiliates.reduce((s, a) => s + Number(a.commission || 0), 0);
            const totalNet = totalSales - totalCommission;
            return (
              <div style={{ display: "flex", gap: 24, padding: "12px 18px", borderTop: `1px solid ${COLORS.borderSoft}`, fontSize: 12.5 }}>
                <span style={{ color: COLORS.textFaint }}>Total sales: <b style={{ color: COLORS.text }}>{fmt(totalSales)}</b></span>
                <span style={{ color: COLORS.textFaint }}>Total commission: <b style={{ color: COLORS.text }}>{fmt(totalCommission)}</b></span>
                <span style={{ color: COLORS.textFaint }}>Net profit: <b style={{ color: totalNet >= 0 ? COLORS.positive : COLORS.negative }}>{fmt(totalNet)}</b></span>
              </div>
            );
          })()}
        </>
      )}
    </Panel>
  );
}

function Team({ notify, currentUserId }) {
  const [users, setUsers] = useState(null); // null = loading
  const [adding, setAdding] = useState(false);

  const load = () => {
    listUsers()
      .then(setUsers)
      .catch((err) => notify(`Couldn't load team: ${err.message}`));
  };
  useEffect(load, []);

  const fields = [
    { key: "name", label: "Full name", required: true },
    { key: "email", label: "Email", type: "email", required: true },
    { key: "password", label: "Temporary password", required: true },
    { key: "role", label: "Access level (biller = sirf bill portal, worker = sirf daily report + board)", type: "select", options: ["staff", "manager", "owner", "biller", "worker"], default: "staff" },
    { key: "sellerType", label: "Sirf biller ke liye: Staff ya Affiliate?", type: "select", options: ["Staff", "Affiliate"], default: "Staff" },
  ];

  const addUser = (v) => {
    createUser(v)
      .then((created) => {
        setUsers((list) => [...(list || []), created]);
        setAdding(false);
        notify(`${created.name} can now log in`);
      })
      .catch((err) => notify(`Couldn't add: ${err.message}`));
  };

  const remove = (u) => {
    if (!window.confirm(`Remove ${u.name}'s login? They won't be able to sign in anymore.`)) return;
    removeUser(u.id)
      .then(() => {
        setUsers((list) => list.filter((x) => x.id !== u.id));
        notify(`${u.name} removed`);
      })
      .catch((err) => notify(`Couldn't remove: ${err.message}`));
  };

  return (
    <Panel title="Team" addLabel="Add teammate" onAdd={() => setAdding(true)} count={users ? `${users.length} logins` : "Loading..."}>
      {adding && (
        <AddForm
          title="New login" fields={fields} onCancel={() => setAdding(false)}
          onSave={addUser}
        />
      )}
      {!users ? (
        <EmptyRow text="Loading team..." />
      ) : users.length === 0 ? (
        <EmptyRow text="No teammates added yet." />
      ) : (
        <div className="mn-tablewrap"><table className="mn-table">
          <thead><tr><th>Name</th><th>Email</th><th>Access</th><th>Added</th><th></th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td>
                <td style={{ color: COLORS.textDim }}>{u.email}</td>
                <td><Badge text={u.role === "owner" ? "Owner" : u.role === "manager" ? "Manager" : u.role === "biller" ? `Bill portal · ${u.seller_type || "Staff"}` : u.role === "worker" ? "Worker (sirf report)" : "Staff"} tone={u.role === "owner" ? "accent" : u.role === "manager" ? "info" : u.role === "biller" ? "positive" : undefined} /></td>
                <td style={{ color: COLORS.textFaint, fontSize: 12 }}>{String(u.created_at).slice(0, 10)}</td>
                <td>{u.id !== currentUserId && <DeleteBtn onClick={() => remove(u)} />}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      <div style={{ padding: "12px 18px", fontSize: 11.5, color: COLORS.textFaint, borderTop: `1px solid ${COLORS.borderSoft}` }}>
        Staff logins see Inventory, Orders, POS, Employees, Customers, and Reports — salary, finance, accounts, expenses, affiliates, delete buttons, and Team stay hidden. Managers see everything staff sees plus cost, salary, profit, finance, expenses, and affiliates — but can't delete records or manage Accounts/Team. Owner logins see and can do everything. "biller" logins (staff ya affiliate members) sirf Bill portal dekhte hain: stock se article chun kar bill banate hain — cost, profit aur baaqi app unhe nahi dikhta.
      </div>
    </Panel>
  );
}

function ChangePasswordForm({ onClose, notify }) {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (newPassword.length < 6) return setError("New password must be at least 6 characters");
    if (newPassword !== confirm) return setError("New passwords don't match");
    setLoading(true);
    try {
      await changePassword(oldPassword, newPassword);
      notify("Password changed");
      onClose();
    } catch (err) {
      setError(err.message || "Couldn't change password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "var(--mn-overlay)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }}>
      <form onSubmit={submit} style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: 26, width: 300 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
          <span style={{ fontSize: 14, fontWeight: 600 }}>Change password</span>
          <button type="button" onClick={onClose} style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer" }}><X size={16} /></button>
        </div>

        <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Current password</label>
        <input type="password" required value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} className="mn-input" style={{ marginBottom: 12 }} />

        <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>New password</label>
        <input type="password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="mn-input" style={{ marginBottom: 12 }} />

        <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Confirm new password</label>
        <input type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} className="mn-input" style={{ marginBottom: 12 }} />

        {error && <div style={{ color: COLORS.negative, fontSize: 12, marginBottom: 10 }}>{error}</div>}

        <button className="mn-btn" disabled={loading} style={{ width: "100%", justifyContent: "center" }}>
          {loading ? "Saving..." : "Save"}
        </button>
      </form>
    </div>
  );
}

function Customers({ orders, notify, role }) {
  const [q, setQ] = useState("");
  const [expanded, setExpanded] = useState(null);
  const [ledger, setLedger] = useState(null);
  const [editing, setEditing] = useState(null);
  const isManagerOrAbove = role === "owner" || role === "manager";

  const load = () => listCustomers().then(setLedger).catch((err) => notify(`Customers load failed: ${err.message}`));
  useEffect(() => { load(); }, []);

  const rows = ledger?.customers || [];
  const filtered = rows.filter((c) => `${c.name || ""} ${c.phone || ""} ${c.city || ""}`.toLowerCase().includes(q.toLowerCase()));
  const riskyCount = rows.filter((c) => c.risky).length;
  // VIP: 3 or more kept orders, or Rs 30,000+ of purchases. Points: 1 per Rs 100.
  const isVip = (c) => !c.risky && !c.cod_blocked && ((c.orders - c.returned) >= 3 || c.lifetime_value >= 30000);
  const pointsLeft = (c) => Math.max(0, (c.points_earned || 0) - (c.points_redeemed || 0));
  const vipCount = rows.filter(isVip).length;
  const redeem = async (c) => {
    const left = pointsLeft(c);
    const raw = window.prompt(`${c.name || c.phone} ke paas ${left} points hain (1 point = Rs 1 discount).\nKitne points kharch karne hain?`, String(left));
    if (raw === null) return;
    const pts = Math.floor(Number(raw));
    if (!pts || pts <= 0) return notify("Points sahi likhein");
    try { await redeemPoints(c.phone, pts); notify(`${pts} points kharch hue — bill par Rs ${pts} kam karein`); load(); }
    catch (err) { notify(err.message); }
  };
  const blockedCount = rows.filter((c) => c.cod_blocked).length;
  const historyFor = (phoneKey) =>
    orders.filter((o) => String(o.phone || "").replace(/[^0-9]/g, "").slice(-10) === phoneKey);

  const toggleBlock = async (c) => {
    try {
      await saveCustomer(c.phone, { name: c.name, city: c.city, notes: c.notes, cod_blocked: !c.cod_blocked });
      notify(!c.cod_blocked ? "COD block laga diya" : "COD block hata diya");
      load();
    } catch (err) { notify(`Failed: ${err.message}`); }
  };

  if (!ledger) return <EmptyRow text="Customers load ho rahe hain..." />;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px,1fr))", gap: 12 }}>
        <StatCard label="Customers" value={rows.length} sub="Phone number ke hisaab se" />
        <StatCard label="Risky customers" value={riskyCount} sub={`${ledger.threshold}+ returns wale`} tone={riskyCount ? "negative" : undefined} />
        <StatCard label="COD blocked" value={blockedCount} sub="Sirf advance par bhejein" tone={blockedCount ? "negative" : undefined} />
        <StatCard label="VIP customers" value={vipCount} sub="3+ orders ya Rs 30,000+" tone={vipCount ? "positive" : undefined} />
      </div>

      {editing && (
        <CustomerEditor
          customer={editing}
          onCancel={() => setEditing(null)}
          onSaved={() => { setEditing(null); notify("Customer updated"); load(); }}
          notify={notify}
        />
      )}

      <Panel title="Customers" count={`${rows.length} customers`} extra={<SearchBox value={q} onChange={setQ} />}>
        {filtered.length === 0 ? <EmptyRow text="Koi customer nahi mila." /> : (
          <div className="mn-tablewrap"><table className="mn-table">
            <thead><tr>
              <th>Customer</th><th>Phone</th><th>City</th><th>Orders</th><th>Returns</th>
              <th>Lifetime value</th><th>Points</th><th>Baqaya</th>{isManagerOrAbove && <th>Return cost</th>}<th>Last order</th><th></th>
            </tr></thead>
            <tbody>
              {filtered.map((c) => (
                <Fragment key={c.phone_key}>
                  <tr style={c.cod_blocked ? { background: COLORS.negativeDim } : undefined}>
                    <td>
                      {c.name || "—"}
                      {c.cod_blocked && <span style={{ marginLeft: 6 }}><Badge text="COD blocked" tone="negative" /></span>}
                      {!c.cod_blocked && c.risky && <span style={{ marginLeft: 6 }}><Badge text="Risky" tone="negative" /></span>}
                      {isVip(c) && <span style={{ marginLeft: 6 }}><Badge text="VIP" tone="positive" /></span>}
                      {c.notes && <div style={{ fontSize: 11, color: COLORS.textFaint, marginTop: 3 }}>{c.notes}</div>}
                    </td>
                    <td style={{ color: COLORS.textDim }}>{c.phone || "—"}</td>
                    <td style={{ color: COLORS.textDim }}>{c.city || "—"}</td>
                    <td className="mn-num">{c.orders}</td>
                    <td className="mn-num" style={{ color: c.returned ? COLORS.negative : COLORS.textFaint }}>
                      {c.returned || "—"}{c.returned ? ` (${c.returnRate}%)` : ""}
                    </td>
                    <td className="mn-num">{fmt(c.lifetime_value)}</td>
                    <td className="mn-num" style={{ color: pointsLeft(c) > 0 ? COLORS.accent : COLORS.textFaint }}>{pointsLeft(c) || "—"}</td>
                    <td className="mn-num" style={{ color: c.outstanding > 0 ? COLORS.negative : COLORS.textFaint }}>{c.outstanding > 0 ? fmt(c.outstanding) : "—"}</td>
                    {isManagerOrAbove && <td className="mn-num" style={{ color: COLORS.textDim }}>{c.return_cost ? fmt(c.return_cost) : "—"}</td>}
                    <td style={{ color: COLORS.textFaint, fontSize: 12 }}>{c.last_order}</td>
                    <td>
                      <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                        {isManagerOrAbove && pointsLeft(c) > 0 && (
                          <button className="mn-btn-ghost" style={{ fontSize: 11, padding: "4px 8px", color: COLORS.accent }} onClick={() => redeem(c)}>
                            <Gift size={11} /> Points
                          </button>
                        )}
                        <button className="mn-btn-ghost" style={{ fontSize: 11, padding: "4px 8px" }} onClick={() => setEditing(c)}>
                          <Pencil size={11} /> Note
                        </button>
                        <button className="mn-btn-ghost" style={{ fontSize: 11, padding: "4px 8px", color: c.cod_blocked ? COLORS.positive : COLORS.negative }} onClick={() => toggleBlock(c)}>
                          {c.cod_blocked ? "Unblock" : "Block COD"}
                        </button>
                        <button className="mn-btn-ghost" style={{ fontSize: 11, padding: "4px 8px" }} onClick={() => setExpanded(expanded === c.phone_key ? null : c.phone_key)}>
                          {expanded === c.phone_key ? "Hide" : "History"}
                        </button>
                      </div>
                    </td>
                  </tr>
                  {expanded === c.phone_key && (
                    <tr>
                      <td colSpan={isManagerOrAbove ? 11 : 10} style={{ background: COLORS.surface2, padding: 12 }}>
                        {historyFor(c.phone_key).length === 0 ? (
                          <span style={{ fontSize: 12, color: COLORS.textFaint }}>Is number par koi order nahi mila.</span>
                        ) : historyFor(c.phone_key).map((o) => (
                          <div key={o.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, padding: "4px 0", gap: 12 }}>
                            <span style={{ color: COLORS.textDim }}>{o.date} · {o.orderNo}</span>
                            <span style={{ flex: 1, color: COLORS.textFaint }}>{o.product}</span>
                            <span className="mn-num">{fmt(o.sell)}</span>
                            <Badge text={o.status} tone={orderStatusTone[o.status]} />
                          </div>
                        ))}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table></div>
        )}
      </Panel>

      {isManagerOrAbove && <Broadcast rows={rows} isVip={isVip} />}
    </div>
  );
}

// Naye collection / sale ka message apne purane customers ko — ek ek karke,
// WhatsApp khud khulta hai aur aap "Send" dabate hain. Koi automatic
// bulk-send nahi, is liye number block hone ka khatra kam rehta hai.
function Broadcast({ rows, isVip }) {
  const [open, setOpen] = useState(false);
  const [segment, setSegment] = useState("vip");
  const [text, setText] = useState(WA_TPL.newcollection);
  const [sent, setSent] = useState({});
  const [limit, setLimit] = useState(20);
  const daysAgo = (c) => (c.last_order ? (Date.now() - new Date(c.last_order).getTime()) / 86400000 : 9999);
  const SEGMENTS = {
    vip: ["VIP customers", (c) => isVip(c)],
    lapsed30: ["30+ din se nahi aaye", (c) => daysAgo(c) >= 30 && !c.risky && !c.cod_blocked],
    lapsed90: ["90+ din se nahi aaye", (c) => daysAgo(c) >= 90 && !c.risky && !c.cod_blocked],
    all: ["Sab (risky aur blocked chhor kar)", (c) => !c.risky && !c.cod_blocked],
  };
  const list = rows.filter((c) => c.phone && SEGMENTS[segment][1](c));
  const msg = (c) => fillTpl(text, { naam: String(c.name || "").split(" ")[0] || "", dukan: SHOP_NAME });
  const sentCount = list.filter((c) => sent[c.phone_key]).length;
  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
      <button onClick={() => setOpen((v) => !v)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", background: "none", border: "none", cursor: "pointer", color: COLORS.text, fontFamily: "inherit", padding: 0 }}>
        <span style={{ fontWeight: 700, fontSize: 14 }}><Send size={14} style={{ verticalAlign: -2, marginRight: 6 }} />Customers ko message bhejein</span>
        <ChevronDown size={16} style={{ transform: open ? "rotate(180deg)" : "none" }} />
      </button>
      {open && (
        <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {Object.entries(SEGMENTS).map(([key, [label]]) => (
              <button key={key} className={segment === key ? "mn-btn" : "mn-btn-ghost"} style={{ fontSize: 12, padding: "5px 10px" }} onClick={() => { setSegment(key); setLimit(20); }}>{label}</button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 12, color: COLORS.textFaint }}>
            Tayyar message:
            {[["newcollection", "Naya collection"], ["sale", "Sale"], ["thanks", "Shukriya"]].map(([k, label]) => (
              <button key={k} className="mn-btn-ghost" style={{ fontSize: 11.5, padding: "3px 9px" }} onClick={() => setText(WA_TPL[k])}>{label}</button>
            ))}
          </div>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4}
            style={{ width: "100%", background: COLORS.surface2, color: COLORS.text, border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: 10, fontFamily: "inherit", fontSize: 13, resize: "vertical", boxSizing: "border-box" }} />
          <div style={{ fontSize: 11.5, color: COLORS.textFaint }}>
            {"{naam}"} ki jagah customer ka pehla naam lag jata hai. {list.length} customers · {sentCount} ko bhej diya.
            Din mein 20-30 se zyada na bhejein, warna WhatsApp aap ka number block kar sakta hai.
          </div>
          {list.length === 0 ? <EmptyRow text="Is group mein koi customer nahi." /> : (
            <div>
              {list.slice(0, limit).map((c) => (
                <div key={c.phone_key} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0", borderBottom: `1px solid ${COLORS.borderSoft}`, opacity: sent[c.phone_key] ? 0.5 : 1 }}>
                  <div style={{ flex: 1, minWidth: 0, fontSize: 13 }}>{c.name || "—"} <span style={{ color: COLORS.textFaint, fontSize: 11.5 }}>· {c.phone}</span></div>
                  <a href={waLink(c.phone, msg(c))} target="_blank" rel="noreferrer" className="mn-btn-ghost"
                    onClick={() => setSent((m) => ({ ...m, [c.phone_key]: true }))}
                    style={{ fontSize: 11, padding: "4px 8px", textDecoration: "none" }}>
                    {sent[c.phone_key] ? <><Check size={12} /> Bheja</> : <><MessageCircle size={12} /> Bhejein</>}
                  </a>
                </div>
              ))}
              {list.length > limit && <button className="mn-btn-ghost" style={{ marginTop: 10, fontSize: 12 }} onClick={() => setLimit((n) => n + 20)}>Aur dikhayein ({list.length - limit})</button>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CustomerEditor({ customer, onCancel, onSaved, notify }) {
  const [notes, setNotes] = useState(customer.notes || "");
  const [name, setName] = useState(customer.name || "");
  const [city, setCity] = useState(customer.city || "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await saveCustomer(customer.phone, { name, city, notes, cod_blocked: customer.cod_blocked });
      onSaved();
    } catch (err) {
      notify(`Save failed: ${err.message}`);
    } finally { setSaving(false); }
  };

  return (
    <div style={{ background: COLORS.surface2, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
        <span style={{ fontSize: 13.5, fontWeight: 600 }}>{customer.phone}</span>
        <button onClick={onCancel} style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer" }}><X size={16} /></button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px,1fr))", gap: 10 }}>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Name</label>
          <input className="mn-input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>City</label>
          <input className="mn-input" value={city} onChange={(e) => setCity(e.target.value)} />
        </div>
        <div style={{ gridColumn: "1 / -1" }}>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Note (order likhte waqt dikhega)</label>
          <input className="mn-input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. 2 baar parcel refuse kiya — advance lein" />
        </div>
      </div>
      <div style={{ marginTop: 14, display: "flex", gap: 8 }}>
        <button className="mn-btn" onClick={save} disabled={saving}>{saving ? "Saving..." : "Save"}</button>
        <button className="mn-btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

// The history feed carries three kinds of entry, and they read very
// differently: a field edit (old → new), an "Added" line, and a "Deleted"
// line holding a summary of what the record contained. The deleted one is
// the only surviving record that the thing ever existed, so it gets the
// most visual weight.
const ACTION_STYLE = {
  Added: { label: "Added", color: COLORS.positive },
  Deleted: { label: "Deleted", color: COLORS.negative },
};

function AuditLogPanel({ notify }) {
  const [entries, setEntries] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const undo = async (e) => {
    if (!window.confirm(`Ye tabdeeli wapis karein?\n${e.record_label || ""}: ${e.field}\n"${e.new_value || "khali"}" → "${e.old_value || "khali"}"`)) return;
    try { await undoAuditEntry(e.id); notify("Purani value wapis aa gayi — page refresh karein"); setReloadKey((k) => k + 1); }
    catch (err) { notify(err.message); }
  };
  const [people, setPeople] = useState([]);
  const [resourceFilter, setResourceFilter] = useState("");
  const [personFilter, setPersonFilter] = useState("");
  const [actionFilter, setActionFilter] = useState("");

  useEffect(() => {
    setEntries(null);
    let cancelled = false;
    getAuditLog({
      resource: resourceFilter || undefined,
      changedBy: personFilter || undefined,
      action: actionFilter || undefined,
    })
      .then((rows) => { if (!cancelled) setEntries(rows); })
      .catch((err) => { if (!cancelled) notify(`Couldn't load history: ${err.message}`); });
    return () => { cancelled = true; };
  }, [resourceFilter, personFilter, actionFilter, reloadKey]);

  // Loaded once — the list of people rarely changes and the filter should
  // not flicker every time the feed reloads.
  useEffect(() => { getAuditPeople().then(setPeople).catch(() => {}); }, []);

  const filters = (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <select className="mn-input" style={{ width: 140 }} value={resourceFilter} onChange={(e) => setResourceFilter(e.target.value)}>
        <option value="">All records</option>
        <option value="inventory">Inventory</option>
        <option value="orders">Bills / orders</option>
        <option value="employees">Employees</option>
        <option value="expenses">Expenses</option>
        <option value="ad_spend">Ad spend</option>
        <option value="suppliers">Suppliers</option>
        <option value="affiliates">Affiliates</option>
        <option value="accounts">Accounts</option>
        <option value="settings">Cost settings</option>
        <option value="consignments">Stock diya gaya</option>
        <option value="purchases">Purchases</option>
        <option value="supplier_returns">Wholesaler ko wapis</option>
        <option value="customers">Customers</option>
      </select>
      <select className="mn-input" style={{ width: 130 }} value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
        <option value="">Sab kuch</option>
        <option value="added">Added only</option>
        <option value="edited">Edited only</option>
        <option value="deleted">Deleted only</option>
      </select>
      <select className="mn-input" style={{ width: 140 }} value={personFilter} onChange={(e) => setPersonFilter(e.target.value)}>
        <option value="">Kisi ne bhi</option>
        {people.map((p) => <option key={p} value={p}>{p}</option>)}
      </select>
    </div>
  );

  // The owner's whole ask for this screen is "date wise sab kuch maintain
  // ho" — a day-by-day business diary, not a flat change log. Entries
  // already arrive newest-first, so grouping them by calendar day and
  // dropping in one sticky header row per day turns the same data into
  // "26 Nov: 3 bills, 1 return, 2 inventory changes" at a glance.
  const grouped = useMemo(() => {
    if (!entries) return [];
    const days = [];
    let current = null;
    for (const e of entries) {
      const day = String(e.changed_at).slice(0, 10);
      if (!current || current.day !== day) {
        current = { day, rows: [] };
        days.push(current);
      }
      current.rows.push(e);
    }
    return days;
  }, [entries]);

  const dayLabel = (iso) => {
    const d = new Date(`${iso}T00:00:00`);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const yday = new Date(today); yday.setDate(yday.getDate() - 1);
    if (iso === today.toISOString().slice(0, 10)) return "Aaj";
    if (iso === yday.toISOString().slice(0, 10)) return "Kal";
    return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  };

  return (
    <Panel title="History — Date Wise" count={entries ? `${entries.length} changes` : "Loading..."} extra={filters}>
      {!entries ? (
        <EmptyRow text="Loading..." />
      ) : entries.length === 0 ? (
        <EmptyRow text="Is filter par koi change record nahi hui." />
      ) : (
        <div className="mn-tablewrap"><table className="mn-table">
          <thead><tr><th>When</th><th>Record</th><th>What</th><th>Old value</th><th>New value</th><th>Changed by</th><th></th></tr></thead>
          <tbody>
            {grouped.map((group) => (
              <Fragment key={group.day}>
                <tr className="mn-day-header">
                  <td colSpan={7} style={{
                    background: COLORS.accentDim,
                    color: COLORS.accent, fontWeight: 700, fontSize: 12.5,
                    padding: "7px 10px", borderTop: `1px solid ${COLORS.border}`,
                  }}>
                    {dayLabel(group.day)} <span style={{ color: COLORS.textFaint, fontWeight: 500 }}>· {group.rows.length} activity</span>
                  </td>
                </tr>
                {group.rows.map((e) => {
                  const action = ACTION_STYLE[e.field];
                  return (
                    <tr key={e.id}>
                      <td style={{ color: COLORS.textFaint, fontSize: 12, whiteSpace: "nowrap" }}>
                        {String(e.changed_at).slice(11, 16)}
                      </td>
                      <td>
                        {/* The photo makes an inventory line recognisable at a
                            glance — far faster than decoding a SKU. */}
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          {e.resource === "inventory" && <Thumb url={e.image_url} size={30} />}
                          <div style={{ minWidth: 0 }}>
                            <div style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                              {e.record_label || String(e.record_id || "").slice(0, 8)}
                            </div>
                            <div style={{ fontSize: 10.5, color: COLORS.textFaint }}>{e.resource}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ color: action ? action.color : COLORS.textDim, fontWeight: action ? 600 : 400 }}>
                        {action ? action.label : e.field}
                        {e.reason && <div style={{ fontSize: 11, fontWeight: 400, fontStyle: "italic", color: COLORS.textFaint, marginTop: 2 }}>Wajah: {e.reason}</div>}
                      </td>
                      {action ? (
                        // Added / Deleted have no before-and-after; the summary of
                        // what the record held spans both value columns.
                        <td colSpan={2} style={{ fontSize: 12, color: COLORS.textDim }}>
                          {e.new_value || e.old_value || "—"}
                        </td>
                      ) : (
                        <>
                          <td className="mn-num" style={{ color: COLORS.negative }}>{e.old_value || "—"}</td>
                          <td className="mn-num" style={{ color: COLORS.positive }}>{e.new_value || "—"}</td>
                        </>
                      )}
                      <td style={{ color: COLORS.textFaint, fontSize: 12 }}>{e.changed_by}</td>
                      <td>
                        {!action && e.field !== "Undo" && ["inventory", "orders", "employees", "affiliates", "accounts", "ad_spend", "expenses", "suppliers"].includes(e.resource) && (
                          <button className="mn-btn-ghost" style={{ fontSize: 11, padding: "3px 8px" }} onClick={() => undo(e)}><Undo2 size={11} /> Undo</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </Fragment>
            ))}
          </tbody>
        </table></div>
      )}
    </Panel>
  );
}

// Day close — the end-of-day check. Everything here is read from data the
// app already has: that day's bills, returns and expenses. The owner types
// in the cash actually counted and the screen shows the gap, so a missed
// entry or a wrong amount is caught the same evening, not at month end.
function DayClose({ data }) {
  const todayStr = () => new Date().toLocaleDateString("en-CA");
  const [day, setDay] = useState(todayStr());
  const [counted, setCounted] = useState("");
  const dOf = (v) => (v ? String(v).slice(0, 10) : "");
  const s = useMemo(() => {
    const orders = (data.orders || []).filter((o) => dOf(o.date) === day && o.status !== "Returned");
    const returns = (data.orders || []).filter((o) => o.status === "Returned" && dOf(o.returnedAt || o.date) === day);
    const expenses = (data.expenses || []).filter((x) => dOf(x.date) === day);
    const sales = orders.reduce((t, o) => t + Number(o.sell || 0), 0);
    const received = orders.reduce((t, o) => t + Number(o.amountPaid || 0), 0);
    const udhar = Math.max(0, sales - received);
    const spent = expenses.reduce((t, x) => t + Number(x.amount || 0), 0);
    const refunded = returns.reduce((t, o) => t + Number(o.refundAmount || 0), 0);
    const byStaff = {};
    orders.forEach((o) => { const k = o.billedBy || o.soldBy || "—"; byStaff[k] = (byStaff[k] || 0) + Number(o.sell || 0); });
    return { orders, returns, expenses, sales, received, udhar, spent, refunded, expected: received - spent - refunded, byStaff };
  }, [data.orders, data.expenses, day]);
  const diff = counted === "" ? null : Number(counted) - s.expected;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Panel title="Day close" count={day} extra={
        <input type="date" className="mn-input" style={{ width: 160 }} value={day} onChange={(e) => setDay(e.target.value || todayStr())} />
      }>
        <div className="mn-grid-2" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, padding: 16 }}>
          <StatCard label="Aaj ki sale" value={fmt(s.sales)} sub={`${s.orders.length} bills`} />
          <StatCard label="Wasool hua" value={fmt(s.received)} sub={s.udhar > 0 ? `Udhar baqi: ${fmt(s.udhar)}` : "Koi udhar nahi"} tone="positive" />
          <StatCard label="Kharcha" value={fmt(s.spent)} sub={`${s.expenses.length} entries`} tone={s.spent > 0 ? "negative" : undefined} />
          <StatCard label="Returns" value={s.returns.length} sub={s.refunded ? `Refund: ${fmt(s.refunded)}` : "Refund nahi"} tone={s.returns.length ? "negative" : undefined} />
          <StatCard label="Cash hona chahiye" value={fmt(s.expected)} sub="wasool − kharcha − refund" />
          <StatCard label="Farq" value={diff === null ? "—" : fmt(diff)} sub={diff === null ? "Neeche cash likhein" : diff === 0 ? "Hisaab barabar" : diff > 0 ? "Zyada cash hai" : "Cash kam hai"} tone={diff === null ? undefined : diff === 0 ? "positive" : "negative"} />
        </div>
        <div style={{ padding: "0 16px 16px", maxWidth: 320 }}>
          <label style={{ fontSize: 11.5, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Gin kar asli cash (Rs)</label>
          <input className="mn-input" type="number" value={counted} onChange={(e) => setCounted(e.target.value)} placeholder="Drawer mein kitna cash hai" />
        </div>
      </Panel>
      <Panel title="Staff ke hisaab se bills" count={Object.keys(s.byStaff).length}>
        {Object.keys(s.byStaff).length === 0 ? <EmptyRow text="Is din koi bill nahi bana." /> : (
          <div className="mn-tablewrap"><table className="mn-table">
            <thead><tr><th>Staff</th><th>Sale</th></tr></thead>
            <tbody>{Object.entries(s.byStaff).map(([k, v]) => <tr key={k}><td>{k}</td><td className="mn-num">{fmt(v)}</td></tr>)}</tbody>
          </table></div>
        )}
      </Panel>
    </div>
  );
}

// =====================================================================
// WhatsApp helpers — a plain wa.me link opens the chat with the message
// already typed, so no API, no cost, and it works from any phone.
// =====================================================================
const waNumber = (phone) => {
  let d = String(phone || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0")) d = "92" + d.slice(1);
  else if (d.length === 10 && d.startsWith("3")) d = "92" + d;
  return d;
};
const waLink = (phone, text) => `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text)}`;
const trackLink = (o) =>
  `${window.location.origin}/?track=1&order=${encodeURIComponent(o.orderNo || "")}`;

// Message formats live on the server (Settings > WhatsApp messages) so the
// owner can reword them. These are the fallbacks used until they load.
const SHOP_NAME = "Zaira's Collection";
let WA_TPL = {
  confirm: "Assalam o Alaikum {naam},\nAap ka order {order} ({item}) Rs {amount} ka hai. Kya aap confirm karte hain? Apna address aur number bhi check kar lein.\n\n— {dukan}",
  shipped: "Assalam o Alaikum {naam},\nAap ka order {order} ({item}) dispatch ho gaya hai.\nCourier: {courier}\nTracking: {tracking}\nStatus dekhein: {link}\n\n— {dukan}",
  delivered: "Assalam o Alaikum {naam},\nAap ka order {order} deliver ho gaya. Shukriya! Pasand aaye to hamein zaroor batayein.\n\n— {dukan}",
  payment: "Assalam o Alaikum {naam},\nAap ke order {order} ka Rs {baqaya} baqi hai. Meherbani kar ke jaldi ada kar dein. Shukriya!\n\n— {dukan}",
  returned: "Assalam o Alaikum {naam},\nAap ka order {order} wapis aa gaya hai. Koi masla ho to bata dein, hum madad ke liye hazir hain.\n\n— {dukan}",
  thanks: "Assalam o Alaikum {naam},\nKhareedari ka shukriya! Aap ke saath kaam karke khushi hui. Dobara zaroor aaiyega.\n\n— {dukan}",
  newcollection: "Assalam o Alaikum {naam}!\n{dukan} mein naya collection aa gaya hai. Dekhne ke liye reply karein. Shukriya!",
  sale: "Assalam o Alaikum {naam}!\n{dukan} mein sale lag gayi hai. Limited stock, jaldi order karein. Details ke liye reply karein.",
};
const setWaTemplates = (t) => { WA_TPL = { ...WA_TPL, ...(t || {}) }; };

// Fills {placeholders}. A line whose value is empty (no tracking number yet,
// say) is dropped instead of leaving "Tracking: ".
function fillTpl(text, vars) {
  return String(text || "").split("\n")
    .filter((line) => !(line.match(/\{(\w+)\}/g) || []).some((k) => vars[k.slice(1, -1)] === ""))
    .map((line) => line.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`)))
    .join("\n");
}

function orderWaText(o) {
  const due = Math.max(0, Number(o.sell || 0) - Number(o.amountPaid || 0));
  const money = (v) => Math.round(Number(v) || 0).toLocaleString("en-PK");
  const vars = {
    naam: String(o.customer || "").split(" ")[0] || "",
    order: o.orderNo || "", item: o.product || "", amount: money(o.sell), baqaya: money(due),
    courier: o.courier || "", tracking: o.tracking || "", link: trackLink(o), dukan: SHOP_NAME,
  };
  let key = "confirm";
  if (o.status === "Returned") key = "returned";
  else if (o.status === "Shipped") key = "shipped";
  else if (o.status === "Delivered") key = due > 0 ? "payment" : "delivered";
  return fillTpl(WA_TPL[key], vars);
}

function WaButton({ phone, text, label = "WhatsApp", style }) {
  if (!phone) return null;
  return (
    <a
      href={waLink(phone, text)} target="_blank" rel="noreferrer" className="mn-btn-ghost"
      style={{ fontSize: 11, padding: "4px 8px", textDecoration: "none", ...style }}
    >
      <MessageCircle size={12} /> {label}
    </a>
  );
}

// =====================================================================
// Monthly target — a bar on the Dashboard and in Insights. The owner sets
// the number; it fills as this month's sales (returns left out) come in.
// =====================================================================
function TargetBar({ orders, settings, role, notify, onSaved }) {
  const month = todayISO().slice(0, 7);
  const target = Number(settings.monthly_target || 0);
  const sold = orders
    .filter((o) => String(o.date).slice(0, 7) === month && o.status !== "Returned")
    .reduce((t, o) => t + Number(o.sell || 0), 0);
  const pct = target > 0 ? Math.min(100, Math.round((sold / target) * 100)) : 0;
  const dayOfMonth = new Date().getDate();
  const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
  const pace = dayOfMonth > 0 ? Math.round((sold / dayOfMonth) * daysInMonth) : 0;

  const editTarget = async () => {
    const v = window.prompt("Is mahine ka sale target (Rs):", target || "");
    if (v === null) return;
    const n = Number(String(v).replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(n) || n < 0) return notify("Sahi number likhein");
    try {
      await saveSettings({ monthly_target: n });
      onSaved && onSaved(n);
      notify("Target save ho gaya");
    } catch (err) { notify(`Target save nahi hua: ${err.message}`); }
  };

  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: "14px 16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <div style={{ fontSize: 12.5, color: COLORS.textDim }}>Is mahine ka target</div>
        {role === "owner" && <button className="mn-btn-ghost" style={{ fontSize: 11, padding: "3px 9px" }} onClick={editTarget}><Pencil size={11} /> {target > 0 ? "Badlein" : "Set karein"}</button>}
      </div>
      {target > 0 ? (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
            <span className="mn-num" style={{ fontSize: 20, fontWeight: 600 }}>{fmt(sold)}</span>
            <span style={{ fontSize: 12, color: COLORS.textFaint }}>/ {fmt(target)} · {pct}%</span>
          </div>
          <div style={{ height: 9, background: COLORS.surface2, borderRadius: 99, overflow: "hidden" }}>
            <div style={{ width: `${pct}%`, height: "100%", background: pct >= 100 ? COLORS.positive : COLORS.accent, borderRadius: 99, transition: "width .4s ease" }} />
          </div>
          <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 8 }}>
            {pct >= 100 ? "Target poora! Mubarak ho." : `Is raftar se mahine ke end tak ~${fmt(pace)}${pace >= target ? " — target ho jayega" : " — target se kam rahega"}.`}
          </div>
        </>
      ) : (
        <div style={{ fontSize: 12.5, color: COLORS.textFaint }}>{role === "owner" ? "Target set karein — progress yahan dikhega." : "Owner ne abhi target set nahi kiya."}</div>
      )}
    </div>
  );
}

// =====================================================================
// Bill portal — the whole app for bill-only logins (staff / affiliate
// members). Pick articles from inventory, type the customer's name and
// number (email optional), save. The server does the stock check and
// deduction, so a bill can't half-save and nobody here sees cost.
// =====================================================================
function BillPortal({ user, onLogout, onChangePassword }) {
  const [stock, setStock] = useState(null);
  const [cart, setCart] = useState({});          // id -> qty
  const [search, setSearch] = useState("");
  const [customer, setCustomer] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [delivery, setDelivery] = useState("instore");
  const [city, setCity] = useState("");
  const [mode, setMode] = useState("Paid");
  const [partial, setPartial] = useState("");
  const [method, setMethod] = useState("Cash");
  const [saving, setSaving] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [msg, setMsg] = useState("");
  const [view, setView] = useState("new");      // new | mine
  const [scanning, setScanning] = useState(false);
  const [mine, setMine] = useState(null);

  const loadStock = () => billItems().then(setStock).catch((e) => setMsg(`Stock load nahi hua: ${e.message}`));
  useEffect(() => { loadStock(); }, []);
  useEffect(() => { if (view === "mine") billMine().then(setMine).catch((e) => setMsg(e.message)); }, [view, receipt]);
  const flash = (m) => { setMsg(m); setTimeout(() => setMsg(""), 5000); };

  const byId = useMemo(() => Object.fromEntries((stock || []).map((i) => [i.id, i])), [stock]);
  const lines = Object.entries(cart).filter(([, q]) => q > 0).map(([id, qty]) => ({ ...byId[id], qty })).filter((l) => l.id);
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const units = lines.reduce((s, l) => s + l.qty, 0);

  const setQty = (item, qty) => {
    const q = Math.max(0, Math.min(qty, item.quantity));
    if (qty > item.quantity) flash(`${item.name}: sirf ${item.quantity} baqi hain`);
    setCart((c) => ({ ...c, [item.id]: q }));
  };

  const visible = (stock || [])
    .filter((i) => i.quantity > 0 || cart[i.id] > 0)
    .filter((i) => `${i.name} ${i.sku || ""} ${i.category || ""} ${i.parentName || ""} ${i.size || ""} ${i.color || ""}`.toLowerCase().includes(search.toLowerCase()));

  const submit = async () => {
    if (lines.length === 0) return flash("Pehle kam az kam ek article chunein");
    if (!customer.trim()) return flash("Customer ka naam likhna zaroori hai");
    if (phone.replace(/\D/g, "").length < 10) return flash("Customer ka sahi phone number likhna zaroori hai");
    if (mode === "Partial" && !(Number(partial) > 0)) return flash("Kitne paise mile, wo likhein");
    setSaving(true);
    try {
      const res = await billCreate({
        customer: customer.trim(), phone: phone.trim(), email: email.trim(), city: city.trim(),
        delivery, mode, amountPaid: Number(partial) || 0, method,
        items: lines.map((l) => ({ id: l.id, qty: l.qty })),
      });
      const o = res.order;
      setReceipt({
        orderNo: o.order_no, date: o.date, customer: o.customer, phone: o.phone,
        items: res.items, subtotal: res.subtotal, discount: res.discount, sell: res.total,
        amountPaid: Number(o.amount_paid || 0), method: o.method, billedBy: o.billed_by, soldBy: o.sold_by,
      });
      setCart({}); setCustomer(""); setPhone(""); setEmail(""); setCity(""); setPartial(""); setMode("Paid"); setDelivery("instore");
      loadStock();
    } catch (err) {
      flash(err.message);
    } finally { setSaving(false); }
  };

  const field = { display: "flex", flexDirection: "column", gap: 4 };
  const lab = { fontSize: 11.5, color: COLORS.textFaint };
  const seg = (active) => ({
    flex: 1, padding: "10px 6px", borderRadius: 9, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
    border: `1px solid ${active ? COLORS.accent : COLORS.border}`,
    background: active ? COLORS.accentDim : "transparent", color: active ? COLORS.accent : COLORS.textDim,
  });
  const card = { background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 14 };

  return (
    <div style={{ background: COLORS.bg, height: "100dvh", display: "flex", flexDirection: "column", fontFamily: "'Inter', sans-serif", color: COLORS.text, paddingTop: "env(safe-area-inset-top)" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        * { box-sizing: border-box; }
        .mn-input { background: ${COLORS.surface2}; border: 1px solid ${COLORS.border}; color: ${COLORS.text}; padding: 11px 12px; border-radius: 10px; font-size: 16px; font-family: inherit; width: 100%; }
        .mn-input:focus { outline: none; border-color: ${COLORS.accent}; box-shadow: 0 0 0 3px ${COLORS.accentDim}; }
        .mn-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; background: ${COLORS.accent}; color: ${COLORS.onAccent}; border: none; padding: 12px 16px; border-radius: 10px; font-size: 15px; font-weight: 700; cursor: pointer; font-family: inherit; }
        .mn-btn:disabled { opacity: .6; }
        .mn-btn-ghost { display: inline-flex; align-items: center; gap: 6px; background: transparent; color: ${COLORS.textDim}; border: 1px solid ${COLORS.border}; padding: 9px 13px; border-radius: 10px; font-size: 13px; cursor: pointer; font-family: inherit; }
        .mn-num { font-variant-numeric: tabular-nums; }
        @media print { body * { visibility: hidden; } .mn-receipt, .mn-receipt * { visibility: visible; } .mn-receipt { position: absolute; left: 0; top: 0; width: 100%; } .mn-receipt, .mn-receipt * { color: #000 !important; } .mn-receipt > div { background: #fff !important; border: none !important; } .mn-noprint { display: none !important; } }
      `}</style>

      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", background: COLORS.surface, borderBottom: `1px solid ${COLORS.border}` }}>
        <LogoMark size={30} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 15, lineHeight: 1.2 }}>Bill portal</div>
          <div style={{ fontSize: 11.5, color: COLORS.textFaint, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {user.name} · {user.sellerType === "Affiliate" ? "Affiliate" : "Staff"}
          </div>
        </div>
        <NotificationBell onOpen={() => setView("board")} />
        <ThemeToggle style={{ width: "auto", padding: "7px 10px" }} />
        <button className="mn-btn-ghost" onClick={onChangePassword} title="Password badlein" style={{ padding: "7px 10px" }}>Password</button>
        <button className="mn-btn-ghost" onClick={onLogout} title="Log out" style={{ padding: "7px 10px" }}><LogOut size={14} /></button>
      </div>

      <div style={{ display: "flex", gap: 8, padding: "10px 14px 0" }}>
        <button style={seg(view === "new")} onClick={() => { setView("new"); setReceipt(null); }}>Naya bill</button>
        <button style={seg(view === "mine")} onClick={() => setView("mine")}>Mere bills</button>
        <button style={seg(view === "report")} onClick={() => setView("report")}>Meri report</button>
        <button style={seg(view === "board")} onClick={() => setView("board")}>Board</button>
        <button style={seg(view === "punch")} onClick={() => setView("punch")}>Hazri</button>
      </div>

      {msg && (
        <div onClick={() => setMsg("")} style={{ margin: "10px 14px 0", padding: "10px 12px", borderRadius: 10, fontSize: 13, background: /nahi|zaroori|sirf|theek|fail|error/i.test(msg) ? COLORS.negativeDim : COLORS.positiveDim, color: /nahi|zaroori|sirf|theek|fail|error/i.test(msg) ? COLORS.negative : COLORS.positive }}>
          {msg}
        </div>
      )}

      <div style={{ flex: 1, overflowY: "auto", WebkitOverflowScrolling: "touch", padding: "12px 14px 16px" }}>
        {view === "mine" && <MyTarget />}
        {view === "punch" ? (
          <PunchPage user={user} role="biller" notify={setMsg} />
        ) : view === "board" ? (
          <TeamBoard user={user} role="biller" notify={setMsg} />
        ) : view === "report" ? (
          <DailyReports user={user} role="biller" notify={setMsg} />
        ) : view === "mine" ? (
          mine === null ? <div style={{ color: COLORS.textFaint, padding: 20 }}>Loading...</div> :
          mine.length === 0 ? <div style={{ color: COLORS.textFaint, padding: 20, textAlign: "center" }}>Abhi tak aap ka koi bill nahi.</div> : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {mine.map((o) => (
                <div key={o.id} style={card}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                    <b>{o.order_no}</b><span className="mn-num">{fmt(o.sell)}</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: COLORS.textDim, marginTop: 4 }}>{o.customer}{o.phone ? ` · ${o.phone}` : ""}</div>
                  <div style={{ fontSize: 12, color: COLORS.textFaint, marginTop: 2 }}>{o.product}</div>
                  <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 4 }}>{billDate(o.date)} · mila {fmt(o.amount_paid)}{Number(o.sell) > Number(o.amount_paid) ? ` · baqi ${fmt(Number(o.sell) - Number(o.amount_paid))}` : ""}</div>
                </div>
              ))}
            </div>
          )
        ) : receipt ? (
          <div>
            <ReceiptView receipt={receipt} inventory={stock || []} onNew={() => setReceipt(null)} />
            <div className="mn-noprint" style={{ display: "flex", justifyContent: "center", marginTop: 10 }}>
              <WaButton
                phone={receipt.phone} label="Bill WhatsApp par bhejein"
                text={`Assalam o Alaikum ${String(receipt.customer).split(" ")[0]}, aap ka bill ${receipt.orderNo}\n${receipt.items.map((i) => `${i.name} x${i.qty}`).join(", ")}\nTotal: Rs ${Math.round(receipt.sell).toLocaleString("en-PK")}\nShukriya! — Zaira's Collection`}
              />
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={card}>
              <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 10 }}>1. Article chunein</div>
              <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                <input className="mn-input" placeholder="Naam / SKU se dhoondein" value={search} onChange={(e) => setSearch(e.target.value)} />
                <button type="button" className="mn-btn-ghost" onClick={() => setScanning(true)} title="Camera se scan"><Camera size={16} /></button>
              </div>
              {scanning && <CameraScanner onClose={() => setScanning(false)} onCode={(code) => {
                const hit = (stock || []).find((i) => String(i.sku || "").toLowerCase() === String(code).trim().toLowerCase());
                if (!hit) return flash(`"${code}" inventory mein nahi mila`);
                setCart((c) => {
                  const q = Math.min((c[hit.id] || 0) + 1, hit.quantity);
                  return { ...c, [hit.id]: q };
                });
                flash(`${hit.name} add ho gaya`);
              }} />}
              {!stock ? <div style={{ color: COLORS.textFaint, padding: 12 }}>Stock load ho raha hai...</div> :
               visible.length === 0 ? <div style={{ color: COLORS.textFaint, padding: 12, textAlign: "center" }}>Koi article nahi mila.</div> : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 360, overflowY: "auto" }}>
                  {visible.map((i) => {
                    const q = cart[i.id] || 0;
                    return (
                      <div key={i.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: 8, borderRadius: 10, border: `1px solid ${q > 0 ? COLORS.accent : COLORS.borderSoft}`, background: q > 0 ? COLORS.accentDim : "transparent" }}>
                        <Thumb url={i.imageUrl} size={52} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13.5, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.name}</div>
                          <div style={{ fontSize: 11.5, color: COLORS.textFaint }}>{[i.size, i.color].filter(Boolean).join(" · ") || i.category || ""}{i.sku ? ` · ${i.sku}` : ""}</div>
                          <div style={{ fontSize: 12.5 }}><span className="mn-num" style={{ fontWeight: 600 }}>{fmt(i.price)}</span> <span style={{ color: i.quantity <= 2 ? COLORS.negative : COLORS.textFaint, fontSize: 11.5 }}>· {i.quantity} baqi</span></div>
                        </div>
                        {q === 0 ? (
                          <button className="mn-btn" style={{ padding: "9px 14px", fontSize: 14 }} onClick={() => setQty(i, 1)}><Plus size={15} /></button>
                        ) : (
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <button className="mn-btn-ghost" style={{ padding: 8 }} onClick={() => setQty(i, q - 1)}><Minus size={15} /></button>
                            <b className="mn-num" style={{ minWidth: 18, textAlign: "center" }}>{q}</b>
                            <button className="mn-btn-ghost" style={{ padding: 8 }} onClick={() => setQty(i, q + 1)}><Plus size={15} /></button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div style={card}>
              <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 10 }}>2. Customer ki details</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <label style={field}><span style={lab}>Customer ka naam *</span>
                  <input className="mn-input" value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="Zaroori" autoComplete="off" /></label>
                <label style={field}><span style={lab}>Phone number * (WhatsApp)</span>
                  <input className="mn-input" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="03XX XXXXXXX — zaroori" autoComplete="off" /></label>
                <label style={field}><span style={lab}>Email (zaroori nahi)</span>
                  <input className="mn-input" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Optional" autoComplete="off" /></label>
              </div>
            </div>

            <div style={card}>
              <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 10 }}>3. Payment aur delivery</div>
              <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                <button style={seg(mode === "Paid")} onClick={() => setMode("Paid")}>Poora mila</button>
                <button style={seg(mode === "Partial")} onClick={() => setMode("Partial")}>Kuch mila</button>
                <button style={seg(mode === "Pending")} onClick={() => setMode("Pending")}>Udhar</button>
              </div>
              {mode === "Partial" && <input className="mn-input" type="number" inputMode="numeric" placeholder="Kitne paise mile (Rs)" value={partial} onChange={(e) => setPartial(e.target.value)} style={{ marginBottom: 10 }} />}
              <select className="mn-input" value={method} onChange={(e) => setMethod(e.target.value)} style={{ marginBottom: 10 }}>
                {["Cash", "JazzCash", "EasyPaisa", "Bank Transfer", "COD"].map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
              <div style={{ display: "flex", gap: 8 }}>
                <button style={seg(delivery === "instore")} onClick={() => setDelivery("instore")}>Abhi hath mein</button>
                <button style={seg(delivery === "ship")} onClick={() => setDelivery("ship")}>Parcel bhejna hai</button>
              </div>
              {delivery === "ship" && <input className="mn-input" placeholder="Shehar" value={city} onChange={(e) => setCity(e.target.value)} style={{ marginTop: 10 }} />}
            </div>
          </div>
        )}
      </div>

      {view === "new" && !receipt && (
        <div style={{ padding: "10px 14px", paddingBottom: "calc(10px + env(safe-area-inset-bottom))", background: COLORS.surface, borderTop: `1px solid ${COLORS.border}`, display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11.5, color: COLORS.textFaint }}>{units} item{units === 1 ? "" : "s"}</div>
            <div className="mn-num" style={{ fontSize: 19, fontWeight: 700 }}>{fmt(total)}</div>
          </div>
          <button className="mn-btn" disabled={saving || lines.length === 0} onClick={submit}>{saving ? "Save ho raha hai..." : "Bill banayein"}</button>
        </div>
      )}
    </div>
  );
}

// =====================================================================
// Attendance — tap a day to cycle Present / Absent / Leave / Half day.
// Salary deduction = salary / 30 per absent day (half for half day), and
// advances come off the same month's pay.
// =====================================================================
const ATT_CYCLE = ["", "P", "A", "L", "H"];
const ATT_STYLE = {
  P: { bg: "var(--mn-positiveDim)", fg: "var(--mn-positive)", label: "P" },
  A: { bg: "var(--mn-negativeDim)", fg: "var(--mn-negative)", label: "A" },
  L: { bg: "var(--mn-infoDim)", fg: "var(--mn-info)", label: "L" },
  H: { bg: "var(--mn-accentDim)", fg: "var(--mn-accent)", label: "½" },
};

function Attendance({ employees, notify }) {
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [rows, setRows] = useState(null);
  const load = () => { setRows(null); getAttendance(month).then((r) => setRows(r.rows)).catch((e) => { setRows([]); notify(`Attendance load nahi hui: ${e.message}`); }); };
  useEffect(load, [month]);

  const [y, m] = month.split("-").map(Number);
  const days = new Date(y, m, 0).getDate();
  const key = (eid, d) => `${eid}|${month}-${String(d).padStart(2, "0")}`;
  const map = useMemo(() => {
    const out = {};
    (rows || []).forEach((r) => { out[`${r.employee_id}|${r.day}`] = r; });
    return out;
  }, [rows]);

  const setCell = async (emp, d, status, advance) => {
    const day = `${month}-${String(d).padStart(2, "0")}`;
    const prev = map[key(emp.id, d)];
    // Show the change at once; put it back if the server says no.
    setRows((list) => {
      const rest = (list || []).filter((r) => !(r.employee_id === emp.id && r.day === day));
      return status ? [...rest, { employee_id: emp.id, day, status, advance: advance ?? prev?.advance ?? 0 }] : rest;
    });
    try {
      await setAttendance({ employeeId: emp.id, day, status, advance: advance ?? prev?.advance ?? 0 });
    } catch (err) { notify(`Save nahi hua: ${err.message}`); load(); }
  };
  const cycle = (emp, d) => {
    const cur = (map[key(emp.id, d)] || {}).status || "";
    const next = ATT_CYCLE[(ATT_CYCLE.indexOf(cur) + 1) % ATT_CYCLE.length];
    setCell(emp, d, next);
  };
  const addAdvance = (emp) => {
    const v = window.prompt(`${emp.name} ko advance kitna diya (Rs)?`);
    if (v === null) return;
    const n = Number(String(v).replace(/[^0-9.]/g, ""));
    if (!(n > 0)) return notify("Sahi amount likhein");
    const today = todayISO();
    const d = today.slice(0, 7) === month ? Number(today.slice(8, 10)) : 1;
    const prev = map[key(emp.id, d)];
    setCell(emp, d, prev ? prev.status : "P", Number(prev?.advance || 0) + n);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <div style={{ fontSize: 13, color: COLORS.textDim }}>Din par tap karein: P (hazir) → A (ghair hazir) → L (chhutti) → ½ (aadha din)</div>
        <input type="month" className="mn-input" style={{ width: 170 }} value={month} onChange={(e) => setMonth(e.target.value || todayISO().slice(0, 7))} />
      </div>
      <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 12, overflow: "hidden" }}>
        {employees.length === 0 ? <EmptyRow text="Pehle Employees mein staff add karein." /> : rows === null ? <EmptyRow text="Loading..." /> : (
          <div className="mn-tablewrap">
            <table className="mn-table" style={{ minWidth: 0 }}>
              <thead>
                <tr>
                  <th style={{ position: "sticky", left: 0, background: COLORS.surface }}>Staff</th>
                  {Array.from({ length: days }, (_, i) => <th key={i} style={{ padding: "0 2px 10px", textAlign: "center" }}>{i + 1}</th>)}
                  <th>Hazir</th><th>Ghair</th><th>Advance</th><th>Katauti</th><th>Net salary</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => {
                  let P = 0, A = 0, L = 0, H = 0, adv = 0;
                  for (let d = 1; d <= days; d++) {
                    const r = map[key(emp.id, d)];
                    if (!r) continue;
                    if (r.status === "P") P++; else if (r.status === "A") A++; else if (r.status === "L") L++; else if (r.status === "H") H++;
                    adv += Number(r.advance || 0);
                  }
                  const salary = Number(emp.salary || 0);
                  const deduct = Math.round((salary / 30) * (A + H * 0.5));
                  return (
                    <tr key={emp.id}>
                      <td style={{ position: "sticky", left: 0, background: COLORS.surface, whiteSpace: "nowrap", fontWeight: 600 }}>{emp.name}</td>
                      {Array.from({ length: days }, (_, i) => {
                        const st = (map[key(emp.id, i + 1)] || {}).status;
                        const sty = st ? ATT_STYLE[st] : null;
                        return (
                          <td key={i} style={{ padding: 2, textAlign: "center" }}>
                            <button
                              onClick={() => cycle(emp, i + 1)}
                              style={{ width: 28, height: 30, borderRadius: 7, border: `1px solid ${sty ? "transparent" : COLORS.borderSoft}`, background: sty ? sty.bg : "transparent", color: sty ? sty.fg : COLORS.textFaint, fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}
                            >{sty ? sty.label : "·"}</button>
                          </td>
                        );
                      })}
                      <td className="mn-num">{P}</td>
                      <td className="mn-num" style={{ color: A ? COLORS.negative : undefined }}>{A + H * 0.5}</td>
                      <td className="mn-num">
                        {fmt(adv)} <button className="mn-btn-ghost" style={{ fontSize: 10.5, padding: "2px 7px" }} onClick={() => addAdvance(emp)}>+</button>
                      </td>
                      <td className="mn-num" style={{ color: deduct ? COLORS.negative : undefined }}>{fmt(deduct)}</td>
                      <td className="mn-num" style={{ fontWeight: 600 }}>{fmt(Math.max(0, salary - deduct - adv))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <div style={{ fontSize: 11.5, color: COLORS.textFaint }}>Salary ka hisaab: tankhwah ÷ 30 × ghair hazir din. Net salary = tankhwah − katauti − advance. Chhutti (L) par katauti nahi lagti.</div>
    </div>
  );
}

// =====================================================================
// Insights — slow stock, days-of-stock-left, udhaar aging, real profit
// per item, repeat customers, and the Excel export.
// =====================================================================
function Insights({ data, settings, setSettings, role, notify }) {
  const isManagerOrAbove = role === "owner" || role === "manager";
  const orders = data.orders || [];
  const inventory = data.inventory || [];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const daysAgo = (d) => Math.floor((today - new Date(`${String(d).slice(0, 10)}T00:00:00`)) / 86400000);

  // Per-item sales history from each bill's line items.
  const sales = useMemo(() => {
    const m = {};
    orders.forEach((o) => {
      if (o.status === "Returned" || !Array.isArray(o.items)) return;
      const age = daysAgo(o.date);
      o.items.forEach((it) => {
        const e = (m[it.id] = m[it.id] || { last: 9999, d30: 0 });
        e.last = Math.min(e.last, age);
        if (age <= 30) e.d30 += Number(it.qty || 0);
      });
    });
    return m;
  }, [orders]);

  const slow = useMemo(() =>
    inventory
      .filter((i) => Number(i.quantity) > 0)
      .map((i) => {
        const s = sales[i.id];
        const made = i.createdAt || i.created_at;
        const since = s ? s.last : (made ? daysAgo(made) : 9999);
        return { ...i, since, never: !s, stuck: Number(i.cost || 0) * Number(i.quantity) };
      })
      .filter((i) => i.since >= 30)
      .sort((a, b) => b.stuck - a.stuck)
      .slice(0, 15),
  [inventory, sales]);

  const runningOut = useMemo(() =>
    inventory
      .map((i) => {
        const v = (sales[i.id]?.d30 || 0) / 30;
        return { ...i, velocity: v, daysLeft: v > 0 ? Number(i.quantity) / v : Infinity };
      })
      .filter((i) => Number(i.quantity) > 0 && i.daysLeft <= 14)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 15),
  [inventory, sales]);

  // Udhaar by customer, with how old the oldest bill is.
  const udhar = useMemo(() => {
    const m = {};
    orders.forEach((o) => {
      const due = Number(o.sell || 0) - Number(o.amountPaid || 0);
      if (o.status === "Returned" || due <= 0) return;
      const k = String(o.phone || o.customer).replace(/\D/g, "").slice(-10) || o.customer;
      const e = (m[k] = m[k] || { name: o.customer, phone: o.phone, due: 0, oldest: 0, bills: 0 });
      e.due += due; e.bills += 1; e.oldest = Math.max(e.oldest, daysAgo(o.date));
    });
    return Object.values(m).sort((a, b) => b.oldest - a.oldest);
  }, [orders]);
  const bucket = (lo, hi) => udhar.filter((u) => u.oldest >= lo && u.oldest <= hi).reduce((t, u) => t + u.due, 0);

  // Real profit per item: each bill's profit (after delivery, or the whole
  // return loss) shared across its lines by value.
  const itemProfit = useMemo(() => {
    const m = {};
    orders.forEach((o) => {
      if (!Array.isArray(o.items) || o.items.length === 0) return;
      const returned = o.status === "Returned";
      const delivery = Number(o.deliveryCharge || 0);
      const profit = returned
        ? -(delivery + Number(o.returnCharge || 0) + Number(o.refundAmount || 0))
        : Number(o.sell || 0) - Number(o.cost || 0) - delivery;
      const worth = o.items.reduce((t, it) => t + Number(it.price || 0) * Number(it.qty || 0), 0) || 1;
      o.items.forEach((it) => {
        const share = (Number(it.price || 0) * Number(it.qty || 0)) / worth;
        const e = (m[it.id] = m[it.id] || { name: it.name, units: 0, returns: 0, profit: 0 });
        if (returned) e.returns += Number(it.qty || 0); else e.units += Number(it.qty || 0);
        e.profit += profit * share;
      });
    });
    return Object.values(m).filter((e) => e.units + e.returns > 0);
  }, [orders]);
  const bestItems = [...itemProfit].sort((a, b) => b.profit - a.profit).slice(0, 8);
  const worstItems = [...itemProfit].sort((a, b) => a.profit - b.profit).slice(0, 8);

  const repeat = useMemo(() => {
    const m = {};
    orders.forEach((o) => {
      if (o.status === "Returned" || !o.phone) return;
      const k = String(o.phone).replace(/\D/g, "").slice(-10);
      const e = (m[k] = m[k] || { name: o.customer, phone: o.phone, orders: 0, spent: 0, last: "" });
      e.orders += 1; e.spent += Number(o.sell || 0);
      if (String(o.date) > e.last) e.last = String(o.date).slice(0, 10);
    });
    return Object.values(m).filter((c) => c.orders >= 3).sort((a, b) => b.orders - a.orders).slice(0, 20);
  }, [orders]);

  const [expMonth, setExpMonth] = useState(todayISO().slice(0, 7));
  const exportCsv = () => {
    const list = orders.filter((o) => String(o.date).slice(0, 7) === expMonth);
    if (list.length === 0) return notify("Is mahine ka koi order nahi");
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const head = ["Date", "Order", "Customer", "Phone", "City", "Product", "Qty", "Sale", "Paid", "Due", "Status", "Method", "Sold by", "Billed by"];
    if (isManagerOrAbove) head.push("Cost", "Delivery", "Profit");
    const lines = [head.map(q).join(",")];
    list.forEach((o) => {
      const due = Math.max(0, Number(o.sell || 0) - Number(o.amountPaid || 0));
      const row = [String(o.date).slice(0, 10), o.orderNo, o.customer, o.phone, o.city, o.product, o.qty, o.sell, o.amountPaid, due, o.status, o.method, o.soldBy, o.billedBy];
      if (isManagerOrAbove) {
        const profit = o.status === "Returned" ? -(Number(o.deliveryCharge || 0) + Number(o.returnCharge || 0) + Number(o.refundAmount || 0)) : Number(o.sell || 0) - Number(o.cost || 0) - Number(o.deliveryCharge || 0);
        row.push(o.cost, o.deliveryCharge, profit);
      }
      lines.push(row.map(q).join(","));
    });
    const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `orders-${expMonth}.csv`; a.click();
    URL.revokeObjectURL(a.href);
  };

  const box = { background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 16 };
  const H = ({ children, sub }) => (
    <div style={{ marginBottom: 10 }}>
      <div style={{ fontSize: 14, fontWeight: 600 }}>{children}</div>
      {sub && <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 2 }}>{sub}</div>}
    </div>
  );
  const empty = (t) => <div style={{ fontSize: 12.5, color: COLORS.textFaint, padding: "6px 0" }}>{t}</div>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <TargetBar orders={orders} settings={settings} role={role} notify={notify} onSaved={(n) => setSettings((s) => ({ ...s, monthly_target: n }))} />

      <div className="mn-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div style={box}>
          <H sub="Pichle 30 din ki bikri ke hisaab se">Jaldi khatam hone wala stock</H>
          {runningOut.length === 0 ? empty("Abhi koi item 14 din mein khatam hone wala nahi.") : (
            <div className="mn-tablewrap"><table className="mn-table"><thead><tr><th>Item</th><th>Baqi</th><th>Kitne din</th></tr></thead>
              <tbody>{runningOut.map((i) => (
                <tr key={i.id}><td>{i.name}</td><td className="mn-num">{Number(i.quantity)}</td>
                  <td className="mn-num" style={{ color: i.daysLeft <= 5 ? COLORS.negative : COLORS.accent }}>~{Math.max(1, Math.round(i.daysLeft))} din</td></tr>
              ))}</tbody></table></div>
          )}
        </div>
        <div style={box}>
          <H sub="30+ din se nahi bika — paisa yahan phansa hai">Slow-moving stock</H>
          {slow.length === 0 ? empty("Koi item 30 din se zyada ruka hua nahi.") : (
            <div className="mn-tablewrap"><table className="mn-table"><thead><tr><th>Item</th><th>Qty</th><th>Kab se</th>{isManagerOrAbove && <th>Phansa paisa</th>}</tr></thead>
              <tbody>{slow.map((i) => (
                <tr key={i.id}><td>{i.name}</td><td className="mn-num">{Number(i.quantity)}</td>
                  <td style={{ color: COLORS.textFaint, fontSize: 12 }}>{i.since > 3000 ? "kabhi nahi bika" : `${i.since} din`}</td>
                  {isManagerOrAbove && <td className="mn-num">{fmt(i.stuck)}</td>}</tr>
              ))}</tbody></table></div>
          )}
        </div>
      </div>

      <div style={box}>
        <H sub="Kis ka paisa kitna purana baqi hai">Udhaar ki umar</H>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 10, marginBottom: 12 }}>
          {[["0-7 din", 0, 7], ["8-15 din", 8, 15], ["16-30 din", 16, 30], ["30+ din", 31, 99999]].map(([label, lo, hi]) => (
            <div key={label} style={{ background: COLORS.surface2, borderRadius: 10, padding: "10px 12px" }}>
              <div style={{ fontSize: 11.5, color: COLORS.textFaint }}>{label}</div>
              <div className="mn-num" style={{ fontSize: 16, fontWeight: 600, color: lo > 15 ? COLORS.negative : COLORS.text }}>{fmt(bucket(lo, hi))}</div>
            </div>
          ))}
        </div>
        {udhar.length === 0 ? empty("Kisi par udhaar baqi nahi.") : (
          <div className="mn-tablewrap"><table className="mn-table"><thead><tr><th>Customer</th><th>Baqi</th><th>Purana bill</th><th></th></tr></thead>
            <tbody>{udhar.slice(0, 25).map((u, idx) => (
              <tr key={idx}><td>{u.name}<div style={{ fontSize: 11, color: COLORS.textFaint }}>{u.phone}</div></td>
                <td className="mn-num" style={{ color: COLORS.negative }}>{fmt(u.due)}</td>
                <td style={{ color: u.oldest > 30 ? COLORS.negative : COLORS.textFaint, fontSize: 12 }}>{u.oldest} din</td>
                <td><WaButton phone={u.phone} label="Yaad dilayein" text={fillTpl(WA_TPL.payment, { naam: String(u.name).split(" ")[0], order: "(purane bills)", baqaya: Math.round(u.due).toLocaleString("en-PK"), dukan: SHOP_NAME })} /></td></tr>
            ))}</tbody></table></div>
        )}
      </div>

      {isManagerOrAbove && (
        <div className="mn-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <div style={box}>
            <H sub="Delivery aur return ka nuqsan ghata kar">Sab se zyada asli munafa</H>
            {bestItems.length === 0 ? empty("Abhi itna data nahi (items wale bills chahiyein).") : (
              <div className="mn-tablewrap"><table className="mn-table"><thead><tr><th>Item</th><th>Bika</th><th>Munafa</th></tr></thead>
                <tbody>{bestItems.map((e, i) => <tr key={i}><td>{e.name}</td><td className="mn-num">{e.units}</td><td className="mn-num" style={{ color: e.profit >= 0 ? COLORS.positive : COLORS.negative }}>{fmt(e.profit)}</td></tr>)}</tbody></table></div>
            )}
          </div>
          <div style={box}>
            <H sub="Kaagaz par munafa, par returns ki wajah se kam">Kam munafa / nuqsan wale</H>
            {worstItems.length === 0 ? empty("Abhi itna data nahi.") : (
              <div className="mn-tablewrap"><table className="mn-table"><thead><tr><th>Item</th><th>Bika</th><th>Return</th><th>Munafa</th></tr></thead>
                <tbody>{worstItems.map((e, i) => <tr key={i}><td>{e.name}</td><td className="mn-num">{e.units}</td><td className="mn-num">{e.returns}</td><td className="mn-num" style={{ color: e.profit >= 0 ? COLORS.positive : COLORS.negative }}>{fmt(e.profit)}</td></tr>)}</tbody></table></div>
            )}
          </div>
        </div>
      )}

      <div style={box}>
        <H sub="3 ya us se zyada baar khareedne wale">Repeat customers</H>
        {repeat.length === 0 ? empty("Abhi koi customer 3 baar se zyada nahi aaya.") : (
          <div className="mn-tablewrap"><table className="mn-table"><thead><tr><th>Customer</th><th>Orders</th><th>Total</th><th>Aakhri</th><th></th></tr></thead>
            <tbody>{repeat.map((c, i) => (
              <tr key={i}><td>{c.name}<div style={{ fontSize: 11, color: COLORS.textFaint }}>{c.phone}</div></td>
                <td className="mn-num">{c.orders}</td><td className="mn-num">{fmt(c.spent)}</td>
                <td style={{ color: COLORS.textFaint, fontSize: 12 }}>{c.last}</td>
                <td><WaButton phone={c.phone} label="Naya maal" text={`Assalam o Alaikum ${String(c.name).split(" ")[0]}, hamari taraf se shukriya! Naya maal aa gaya hai — dekhne ke liye reply karein ya zairascollection.com visit karein.\n— Zaira's Collection`} /></td></tr>
            ))}</tbody></table></div>
        )}
      </div>

      <div style={box}>
        <H sub="Excel mein khulne wali file (CSV)">Orders export</H>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <input type="month" className="mn-input" style={{ width: 170 }} value={expMonth} onChange={(e) => setExpMonth(e.target.value || todayISO().slice(0, 7))} />
          <button className="mn-btn" onClick={exportCsv}>Download</button>
        </div>
      </div>
    </div>
  );
}

// =====================================================================
// Camera barcode scanner — uses the phone's own camera through the
// browser's BarcodeDetector (Chrome / Android). Not every browser has it
// (iPhone Safari does not), so it says so plainly instead of failing
// silently; a Bluetooth/USB scanner or typing the SKU still works.
// =====================================================================
function CameraScanner({ onCode, onClose, continuous = true }) {
  const videoRef = useRef(null);
  const [error, setError] = useState("");
  const [last, setLast] = useState("");

  useEffect(() => {
    let stream = null;
    let stopped = false;
    let timer = null;
    const lastSeen = { code: "", at: 0 };

    (async () => {
      if (!("BarcodeDetector" in window)) {
        setError("Is browser mein camera scan nahi chalta. Android par Chrome istemal karein, ya SKU type karein / scanner lagayein.");
        return;
      }
      try {
        const detector = new window.BarcodeDetector({ formats: ["code_128", "ean_13", "ean_8", "upc_a", "code_39", "qr_code"] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play();
        const tick = async () => {
          if (stopped) return;
          try {
            const found = await detector.detect(video);
            if (found.length) {
              const code = found[0].rawValue;
              const now = Date.now();
              // The same label stays in view for a second or two — count it once.
              if (code !== lastSeen.code || now - lastSeen.at > 2500) {
                lastSeen.code = code; lastSeen.at = now;
                setLast(code);
                if (navigator.vibrate) navigator.vibrate(60);
                onCode(code);
                if (!continuous) { onClose(); return; }
              }
            }
          } catch { /* a bad frame — try the next one */ }
          timer = setTimeout(tick, 250);
        };
        tick();
      } catch (err) {
        setError(err && err.name === "NotAllowedError" ? "Camera ki ijazat nahi mili. Browser ki settings mein camera allow karein." : `Camera nahi khul saka: ${err.message}`);
      }
    })();

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div style={{ position: "fixed", inset: 0, background: "var(--mn-overlay)", zIndex: 80, display: "flex", alignItems: "center", justifyContent: "center", padding: 14 }}>
      <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: 14, width: "100%", maxWidth: 420 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <b style={{ fontSize: 14 }}>Barcode scan karein</b>
          <button className="mn-btn-ghost" onClick={onClose} style={{ padding: "5px 10px" }}>Band</button>
        </div>
        {error ? (
          <div style={{ padding: 12, borderRadius: 10, background: COLORS.negativeDim, color: COLORS.negative, fontSize: 13 }}>{error}</div>
        ) : (
          <>
            <video ref={videoRef} playsInline muted style={{ width: "100%", borderRadius: 10, background: "#000", maxHeight: "50dvh", objectFit: "cover" }} />
            <div style={{ fontSize: 12, color: COLORS.textFaint, marginTop: 8, textAlign: "center" }}>
              {last ? `Aakhri scan: ${last}` : "Label ko camera ke saamne rakhein"}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// =====================================================================
// Barcode labels — pick items, choose how many stickers each, print.
// The barcode is the item's SKU (Code 128), which is exactly what the
// POS scan looks up, so a printed label scans straight back into a bill.
// =====================================================================
function Labels({ items, update, notify }) {
  const [q, setQ] = useState("");
  const [copies, setCopies] = useState({});     // id -> number of labels
  const [size, setSize] = useState("a4");       // a4 | sticker
  const [showPrice, setShowPrice] = useState(true);

  const list = items
    .filter((i) => `${i.name} ${i.sku || ""} ${i.size || ""} ${i.color || ""}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const picked = items.filter((i) => Number(copies[i.id]) > 0);
  const noSku = picked.filter((i) => !i.sku);
  const totalLabels = picked.reduce((t, i) => t + Number(copies[i.id] || 0), 0);

  const setCopy = (id, n) => setCopies((c) => ({ ...c, [id]: Math.max(0, Math.min(200, Math.floor(Number(n) || 0))) }));
  const selectInStock = () => {
    const next = {};
    items.filter((i) => Number(i.quantity) > 0).forEach((i) => { next[i.id] = Number(i.quantity); });
    setCopies(next);
  };

  // Items with no SKU can't be scanned. Give each a short unique code.
  const makeSkus = () => {
    let n = items.reduce((m, i) => {
      const hit = /^ZC-(\d+)$/.exec(String(i.sku || ""));
      return hit ? Math.max(m, Number(hit[1])) : m;
    }, 0);
    const ids = new Set(noSku.map((i) => i.id));
    update((l) => l.map((i) => (ids.has(i.id) ? { ...i, sku: `ZC-${String(++n).padStart(5, "0")}` } : i)));
    notify(`${ids.size} item(s) ko SKU mil gaya`);
  };

  const sheetStyle = size === "a4"
    ? { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "4mm", padding: "8mm" }
    : { display: "block" };
  const labelStyle = size === "a4"
    ? { border: "0.3mm dashed #999", padding: "2mm", height: "30mm", pageBreakInside: "avoid", breakInside: "avoid" }
    : { width: "50mm", height: "30mm", padding: "1.5mm", pageBreakAfter: "always", breakAfter: "page", overflow: "hidden" };

  const labels = [];
  picked.forEach((i) => {
    const code = i.sku || String(i.id).slice(0, 8);
    for (let k = 0; k < Number(copies[i.id]); k++) labels.push({ key: `${i.id}-${k}`, item: i, code });
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          .mn-labelsheet, .mn-labelsheet * { visibility: visible !important; }
          .mn-labelsheet { position: absolute; left: 0; top: 0; width: 100%; background: #fff; color: #000; }
          .mn-noprint { display: none !important; }
          ${size === "sticker" ? "@page { size: 50mm 30mm; margin: 0; }" : "@page { size: A4; margin: 0; }"}
        }
        .mn-labelsheet { display: none; }
        @media print { .mn-labelsheet { display: block; } }
      `}</style>

      <div className="mn-noprint" style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 16 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
          <input className="mn-input" style={{ flex: "1 1 200px", maxWidth: 320 }} placeholder="Item dhoondein" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="mn-input" style={{ width: "auto" }} value={size} onChange={(e) => setSize(e.target.value)}>
            <option value="a4">A4 sheet (3 labels ek line mein)</option>
            <option value="sticker">Sticker printer (50×30 mm)</option>
          </select>
          <label style={{ fontSize: 12.5, color: COLORS.textDim, display: "flex", alignItems: "center", gap: 6 }}>
            <input type="checkbox" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} /> Price dikhayein
          </label>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="mn-btn-ghost" onClick={selectInStock}>Stock ke hisaab se sab chunein</button>
          <button className="mn-btn-ghost" onClick={() => setCopies({})}>Saaf karein</button>
          {noSku.length > 0 && <button className="mn-btn-ghost" style={{ color: COLORS.accent }} onClick={makeSkus}>{noSku.length} bina SKU walon ko SKU dein</button>}
          <button className="mn-btn" disabled={totalLabels === 0 || noSku.length > 0} onClick={() => window.print()}>
            Print ({totalLabels} labels)
          </button>
        </div>
        {noSku.length > 0 && <div style={{ fontSize: 12, color: COLORS.accent, marginTop: 8 }}>Kuch chune hue items ka SKU nahi hai — scan ke liye SKU zaroori hai. Upar wala button dabayein.</div>}
      </div>

      <div className="mn-noprint" style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 12, overflow: "hidden" }}>
        {list.length === 0 ? <EmptyRow text="Koi item nahi mila." /> : (
          <div className="mn-tablewrap"><table className="mn-table">
            <thead><tr><th>Item</th><th>SKU</th><th>Price</th><th>Stock</th><th>Labels</th></tr></thead>
            <tbody>
              {list.map((i) => (
                <tr key={i.id}>
                  <td>{i.name}<div style={{ fontSize: 11, color: COLORS.textFaint }}>{[i.size, i.color].filter(Boolean).join(" · ")}</div></td>
                  <td style={{ fontFamily: "monospace", fontSize: 12 }}>{i.sku || <span style={{ color: COLORS.accent }}>—</span>}</td>
                  <td className="mn-num">{fmt(i.price)}</td>
                  <td className="mn-num">{Number(i.quantity)}</td>
                  <td style={{ width: 90 }}>
                    <input className="mn-input" type="number" min="0" style={{ padding: "6px 8px" }} value={copies[i.id] || ""} placeholder="0" onChange={(e) => setCopy(i.id, e.target.value)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>

      <div className="mn-labelsheet" style={sheetStyle}>
        {labels.map(({ key, item, code }) => (
          <div key={key} style={{ ...labelStyle, textAlign: "center", fontFamily: "Arial, sans-serif", color: "#000", background: "#fff" }}>
            <div style={{ fontSize: "8pt", fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.name}</div>
            <div style={{ fontSize: "7pt" }}>{[item.size, item.color].filter(Boolean).join(" · ")}{showPrice ? `${item.size || item.color ? "  " : ""}Rs ${Math.round(Number(item.price)).toLocaleString("en-PK")}` : ""}</div>
            <div style={{ height: "17mm" }} dangerouslySetInnerHTML={{ __html: barcodeSvg(code, { height: 40, module: 1.5, showText: true }) }} />
          </div>
        ))}
      </div>
    </div>
  );
}

// =====================================================================
// Owner-only: errors the app reported from people's browsers, and the
// reminder to take a backup when the last one is getting old.
// =====================================================================
function ErrorsPanel({ notify }) {
  const [rows, setRows] = useState(null);
  const load = () => getClientErrors().then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, []);
  const clear = async () => {
    if (!window.confirm("Saari error list saaf karein?")) return;
    try { await clearClientErrors(); setRows([]); notify("Saaf ho gayi"); } catch (e) { notify(e.message); }
  };
  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 16, marginTop: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>App ki errors</div>
          <div style={{ fontSize: 11.5, color: COLORS.textFaint }}>Jab bhi kisi ke phone/computer par app mein koi ghalti aati hai, yahan khud likh jati hai.</div>
        </div>
        {rows && rows.length > 0 && <button className="mn-btn-ghost" onClick={clear} style={{ fontSize: 12 }}>Saaf karein</button>}
      </div>
      {rows === null ? <EmptyRow text="Loading..." /> : rows.length === 0 ? (
        <div style={{ fontSize: 12.5, color: COLORS.positive }}>Koi error report nahi hui.</div>
      ) : (
        <div className="mn-tablewrap"><table className="mn-table">
          <thead><tr><th>Kab</th><th>Kya hua</th><th>Kis ne</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <td style={{ whiteSpace: "nowrap", fontSize: 12, color: COLORS.textFaint }}>{String(r.created_at).slice(0, 16).replace("T", " ")}</td>
              <td style={{ fontSize: 12.5 }}>{r.message}<div style={{ fontSize: 10.5, color: COLORS.textFaint }}>{r.page} · build {r.build}</div></td>
              <td style={{ fontSize: 12, color: COLORS.textFaint }}>{r.user_label || "—"}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </div>
  );
}

function BackupReminder({ onGo }) {
  const [mail, setMail] = useState(undefined); // undefined = loading
  useEffect(() => { backupEmailStatus().then(setMail).catch(() => setMail(null)); }, []);
  if (mail === undefined) return null;

  const box = (bad, children) => (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", background: bad ? COLORS.negativeDim : COLORS.accentDim, border: `1px solid ${bad ? COLORS.negative : COLORS.accent}`, borderRadius: 12, padding: "12px 16px" }}>
      <div style={{ fontSize: 13 }}>{children}</div>
      <button className="mn-btn" style={{ fontSize: 12.5, padding: "7px 12px" }} onClick={onGo}>{bad ? "Theek karein" : "Backup lein"}</button>
    </div>
  );

  // Automatic e-mail backup is on: only speak up if it has stopped working.
  if (mail && mail.configured) {
    const lastOk = mail.lastOk ? new Date(mail.lastOk.created_at).getTime() : 0;
    const days = lastOk ? Math.floor((Date.now() - lastOk) / 86400000) : null;
    if (days !== null && days < 3) return null;
    const lastErr = mail.recent && mail.recent[0] && !mail.recent[0].ok ? mail.recent[0].error : null;
    // A brand-new setup has no runs yet; the first one happens at 2 am.
    if (days === null && !(mail.recent && mail.recent.length)) return null;
    return box(true, <>
      <b>Automatic email backup ruk gaya hai.</b>{" "}
      <span style={{ color: COLORS.textDim }}>{days === null ? "Abhi tak koi kamyab backup email nahi hua." : `Aakhri kamyab backup ${days} din pehle gaya.`}{lastErr ? ` Wajah: ${lastErr}` : ""}</span>
    </>);
  }

  let last = null;
  try { last = localStorage.getItem("munshi-last-backup"); } catch { /* storage blocked */ }
  const age = last ? Math.floor((Date.now() - new Date(last).getTime()) / 86400000) : null;
  if (age !== null && age < 7) return null;
  return box(false, <>
    <b>Backup lene ka waqt.</b>{" "}
    <span style={{ color: COLORS.textDim }}>{age === null ? "Is device se abhi tak koi backup nahi liya gaya." : `Aakhri backup ${age} din pehle liya tha.`} Hafte mein ek baar zaroor lein.</span>
  </>);
}

// Aaj ka khulasa — today in a few lines, shareable on WhatsApp, and
// e-mailed to the owner at 9 pm by the server.
function DailySummaryCard({ role, notify }) {
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = () => getDailySummary().then(setS).catch(() => setS(null));
  useEffect(() => { load(); }, []);
  if (!s) return null;
  const send = async () => {
    setBusy(true);
    try { const r = await emailDailySummary(); notify(`Khulasa email ho gaya (${r.to})`); }
    catch (err) { notify(`Email nahi gayi: ${err.message}`); }
    finally { setBusy(false); }
  };
  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: "14px 18px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
        <div style={{ fontWeight: 700, fontSize: 14 }}>Aaj ka khulasa</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="mn-btn-ghost" style={{ fontSize: 12, padding: "5px 10px" }} onClick={load}><RefreshCw size={12} /> Naya</button>
          <a className="mn-btn-ghost" style={{ fontSize: 12, padding: "5px 10px", textDecoration: "none" }} target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(s.text)}`}><MessageCircle size={12} /> WhatsApp</a>
          {role === "owner" && <button className="mn-btn-ghost" style={{ fontSize: 12, padding: "5px 10px" }} disabled={busy} onClick={send}><Send size={12} /> {busy ? "..." : "Email"}</button>}
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px,1fr))", gap: 10 }}>
        {[
          ["Orders", s.orders],
          ["Sale", fmt(s.sales)],
          ["Munafa (kaagaz par)", fmt(s.profit)],
          ["Wapis aaye", s.returnsToday],
          ["Pending parcels", s.openOrders],
          ["Udhaar baqi", fmt(s.udhaar)],
        ].map(([label, value]) => (
          <div key={label} style={{ background: COLORS.surface2, borderRadius: 9, padding: "8px 10px" }}>
            <div style={{ fontSize: 11, color: COLORS.textFaint }}>{label}</div>
            <div className="mn-num" style={{ fontSize: 15, fontWeight: 600 }}>{value}</div>
          </div>
        ))}
      </div>
      {s.lowStock.length > 0 && (
        <div style={{ fontSize: 12, color: COLORS.negative, marginTop: 10 }}>
          Stock kam: {s.lowStock.slice(0, 5).map((i) => `${i.name} (${i.quantity})`).join(", ")}{s.lowStock.length > 5 ? ` +${s.lowStock.length - 5} aur` : ""}
        </div>
      )}
      <div style={{ fontSize: 11, color: COLORS.textFaint, marginTop: 8 }}>Har raat 9 baje ye email par bhi aata hai (agar email backup set hai).</div>
    </div>
  );
}

// Settings > WhatsApp messages: reword the ready-made texts.
const WA_LABELS = {
  confirm: "Order confirm karwana", shipped: "Parcel dispatch hua", delivered: "Parcel deliver hua",
  payment: "Baqaya yaad dilana", returned: "Parcel wapis aaya", thanks: "Shukriya",
  newcollection: "Naya collection", sale: "Sale",
};
function WaTemplatesEditor({ notify }) {
  const [tpl, setTpl] = useState(null);
  const [defaults, setDefaults] = useState({});
  const [saving, setSaving] = useState(false);
  useEffect(() => { getWaTemplates().then((r) => { setTpl(r.templates); setDefaults(r.defaults); }).catch((e) => notify(e.message)); }, []);
  if (!tpl) return null;
  const save = async () => {
    setSaving(true);
    try { const r = await saveWaTemplates(tpl); setTpl(r.templates); setWaTemplates(r.templates); notify("WhatsApp messages save ho gaye"); }
    catch (err) { notify(err.message); } finally { setSaving(false); }
  };
  const sample = { naam: "Ayesha", order: "INV-00123", item: "Lawn 3pc", amount: "4,500", baqaya: "1,500", courier: "TCS", tracking: "TCS12345", link: "munshi.app/track", dukan: SHOP_NAME };
  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18, marginTop: 16 }}>
      <SectionHeading title="WhatsApp messages" />
      <div style={{ fontSize: 12, color: COLORS.textFaint, lineHeight: 1.6, marginBottom: 12 }}>
        Har message ka format yahan badal sakte hain. Ye jagah-naam khud bhar jate hain:
        {" "}{"{naam} {order} {item} {amount} {baqaya} {courier} {tracking} {link} {dukan}"}.
        Jis line ki value khali ho (jaise tracking number nahi), wo line message se hat jati hai.
      </div>
      {Object.keys(WA_LABELS).map((k) => (
        <div key={k} style={{ marginBottom: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
            <label style={{ fontSize: 12.5, fontWeight: 600 }}>{WA_LABELS[k]}</label>
            <button className="mn-btn-ghost" style={{ fontSize: 11, padding: "2px 8px" }} onClick={() => setTpl((t) => ({ ...t, [k]: defaults[k] }))}>Pehle jaisa</button>
          </div>
          <textarea value={tpl[k] || ""} onChange={(e) => setTpl((t) => ({ ...t, [k]: e.target.value }))} rows={4}
            style={{ width: "100%", background: COLORS.surface2, color: COLORS.text, border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: 10, fontFamily: "inherit", fontSize: 13, resize: "vertical", boxSizing: "border-box" }} />
          <div style={{ fontSize: 11.5, color: COLORS.textFaint, whiteSpace: "pre-wrap", background: COLORS.surface2, borderRadius: 8, padding: "6px 10px", marginTop: 4 }}>
            <b>Aise dikhega:</b>{"\n"}{fillTpl(tpl[k], sample)}
          </div>
        </div>
      ))}
      <button className="mn-btn" onClick={save} disabled={saving}>{saving ? "Save ho raha hai..." : "Messages save karein"}</button>
    </div>
  );
}

// =====================================================================
// Stock bills & analysis: every supplier bill (maal aaya) and every return
// bill (maal wapis), date-wise, with the bill photo and a check of what the
// paper says against what was entered in the app.
// =====================================================================
function BillsAnalysis({ notify }) {
  const [rows, setRows] = useState(null);
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    Promise.all([listPurchases(), listSupplierReturns()]).then(([pos, rets]) => {
      const n = (v) => (v === null || v === undefined || v === "" ? null : Number(v));
      const a = (pos || []).map((p) => ({
        id: `p${p.id}`, kind: "in", date: String(p.date).slice(0, 10), supplier: p.supplier_name || "—", ref: p.po_no,
        qty: Number(p.total_qty || 0), billQty: n(p.bill_qty), amount: Number(p.total || 0), billAmount: n(p.bill_amount),
        hasBill: Boolean(p.bill_image_url), img: p.bill_image_url,
      }));
      const b = (rets || []).map((r) => ({
        id: `r${r.id}`, kind: "out", date: String(r.date).slice(0, 10), supplier: r.supplier || "—", ref: r.ref_no,
        qty: Number(r.total_qty || 0), billQty: n(r.bill_qty), amount: Number(r.total || 0), billAmount: n(r.bill_amount),
        hasBill: Boolean(r.bill_image_url), img: r.bill_image_url,
      }));
      setRows([...a, ...b].map((r) => {
        let status = "ok";
        if (!r.hasBill) status = "nobill";
        else if ((r.billAmount !== null && Math.abs(r.billAmount - r.amount) > 0.5) || (r.billQty !== null && Math.abs(r.billQty - r.qty) > 0.5)) status = "gap";
        else if (r.billAmount === null && r.billQty === null) status = "unchecked";
        return { ...r, status };
      }));
    }).catch((err) => notify(`Bills load nahi huay: ${err.message}`));
  }, []);

  const months = useMemo(() => {
    const set = new Set((rows || []).map((r) => r.date.slice(0, 7)));
    set.add(todayISO().slice(0, 7));
    return [...set].sort().reverse();
  }, [rows]);

  if (!rows) return <EmptyRow text="Bills load ho rahe hain..." />;

  const inMonth = rows.filter((r) => r.date.slice(0, 7) === month);
  const shown = inMonth.filter((r) => filter === "all" || (filter === "gap" && r.status === "gap") || (filter === "nobill" && r.status === "nobill"))
    .sort((x, y) => (x.date < y.date ? 1 : -1));
  const sum = (list, f) => list.reduce((t, r) => t + f(r), 0);
  const ins = inMonth.filter((r) => r.kind === "in"), outs = inMonth.filter((r) => r.kind === "out");
  const gaps = inMonth.filter((r) => r.status === "gap").length;
  const nobill = inMonth.filter((r) => r.status === "nobill").length;

  const bySupplier = {};
  inMonth.forEach((r) => {
    const e = (bySupplier[r.supplier] = bySupplier[r.supplier] || { inQty: 0, inAmt: 0, outQty: 0, outAmt: 0, bills: 0 });
    e.bills += 1;
    if (r.kind === "in") { e.inQty += r.qty; e.inAmt += r.amount; } else { e.outQty += r.qty; e.outAmt += r.amount; }
  });
  const supplierRows = Object.entries(bySupplier).sort((x, y) => y[1].inAmt - x[1].inAmt);

  const badge = (r) => {
    if (r.status === "gap") {
      const parts = [];
      if (r.billAmount !== null && Math.abs(r.billAmount - r.amount) > 0.5) parts.push(`Rs ${Math.round(r.billAmount - r.amount)}`);
      if (r.billQty !== null && Math.abs(r.billQty - r.qty) > 0.5) parts.push(`${r.billQty - r.qty} pcs`);
      return <Badge text={`Farq: ${parts.join(", ")}`} tone="negative" />;
    }
    if (r.status === "nobill") return <Badge text="Bill ki tasveer nahi" tone="accent" />;
    if (r.status === "unchecked") return <Badge text="Total nahi likha" tone="info" />;
    return <Badge text="Theek ✓" tone="positive" />;
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <select className="mn-input" style={{ width: 150 }} value={month} onChange={(e) => setMonth(e.target.value)}>
          {months.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        {[["all", "Sab bills"], ["gap", "Sirf farq wale"], ["nobill", "Bina tasveer"]].map(([k, label]) => (
          <button key={k} className={filter === k ? "mn-btn" : "mn-btn-ghost"} style={{ fontSize: 12, padding: "6px 11px" }} onClick={() => setFilter(k)}>{label}</button>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px,1fr))", gap: 12 }}>
        <StatCard label="Maal aaya" value={`${sum(ins, (r) => r.qty)} pcs`} sub={`${fmt(sum(ins, (r) => r.amount))} · ${ins.length} bill`} />
        <StatCard label="Maal wapis gaya" value={`${sum(outs, (r) => r.qty)} pcs`} sub={`${fmt(sum(outs, (r) => r.amount))} · ${outs.length} bill`} />
        <StatCard label="Farq wale bills" value={gaps} sub="Bill aur app ka hisaab alag" tone={gaps ? "negative" : "positive"} />
        <StatCard label="Bina tasveer bills" value={nobill} sub="Bill ki photo nahi lagi" tone={nobill ? "negative" : "positive"} />
      </div>

      <Panel title="Bills (date-wise)" count={`${shown.length} bills`}>
        {shown.length === 0 ? <EmptyRow text="Is mahine mein koi bill nahi." /> : (
          <div className="mn-tablewrap"><table className="mn-table">
            <thead><tr><th>Date</th><th></th><th>Kis ka</th><th>Ref</th><th>Pieces (app / bill)</th><th>Rs (app / bill)</th><th>Hisaab</th></tr></thead>
            <tbody>{shown.map((r) => (
              <tr key={r.id}>
                <td style={{ whiteSpace: "nowrap" }}>{r.date}</td>
                <td>{r.img ? <a href={`${API_BASE_URL}${r.img}`} target="_blank" rel="noreferrer"><img src={`${API_BASE_URL}${r.img}`} alt="Bill" style={{ width: 40, height: 40, objectFit: "cover", borderRadius: 6, border: `1px solid ${COLORS.border}` }} /></a> : <span style={{ color: COLORS.textFaint }}>—</span>}</td>
                <td>{r.supplier}<div style={{ fontSize: 11, color: r.kind === "in" ? COLORS.positive : COLORS.accent }}>{r.kind === "in" ? "Maal aaya" : "Maal wapis"}</div></td>
                <td style={{ color: COLORS.textDim }}>{r.ref || "—"}</td>
                <td className="mn-num">{r.qty} / {r.billQty === null ? "—" : r.billQty}</td>
                <td className="mn-num">{fmt(r.amount)} / {r.billAmount === null ? "—" : fmt(r.billAmount)}</td>
                <td>{badge(r)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Panel>

      <Panel title="Supplier-wise hisaab" count={`${supplierRows.length} supplier`}>
        {supplierRows.length === 0 ? <EmptyRow text="Is mahine koi data nahi." /> : (
          <div className="mn-tablewrap"><table className="mn-table">
            <thead><tr><th>Supplier</th><th>Bills</th><th>Maal aaya</th><th>Wapis gaya</th><th>Net</th></tr></thead>
            <tbody>{supplierRows.map(([name, e]) => (
              <tr key={name}>
                <td>{name}</td><td className="mn-num">{e.bills}</td>
                <td className="mn-num">{e.inQty} pcs · {fmt(e.inAmt)}</td>
                <td className="mn-num">{e.outQty} pcs · {fmt(e.outAmt)}</td>
                <td className="mn-num" style={{ fontWeight: 600 }}>{e.inQty - e.outQty} pcs · {fmt(e.inAmt - e.outAmt)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Panel>
    </div>
  );
}

// =====================================================================
// Daily report: everyone writes what they did today and what is planned
// for tomorrow. The owner sees everyone's and how each person performed;
// a manager sees everyone except the owner; staff only their own.
// =====================================================================
function DailyReports({ user, role, notify }) {
  const isBoss = role === "owner" || role === "manager";
  const [day, setDay] = useState(todayISO());
  const [data, setData] = useState(null);
  const [done, setDone] = useState("");
  const [plan, setPlan] = useState("");
  const [saving, setSaving] = useState(false);
  const [mine, setMine] = useState([]);
  const [range, setRange] = useState(7);
  const [perf, setPerf] = useState(null);

  const load = () => getDailyReport(day).then((d) => {
    setData(d); setDone(d.mine ? d.mine.done || "" : ""); setPlan(d.mine ? d.mine.plan || "" : "");
  }).catch((err) => notify(err.message));
  useEffect(() => { setData(null); load(); }, [day]);
  useEffect(() => { getMyReports().then(setMine).catch(() => {}); }, [data]);
  useEffect(() => {
    const to = todayISO();
    const from = new Date(Date.now() - (range - 1) * 86400000).toLocaleDateString("en-CA");
    getPerformance(from, to).then(setPerf).catch(() => setPerf(null));
  }, [range, data]);

  const age = Math.round((Date.parse(todayISO()) - Date.parse(day)) / 86400000);
  const editable = age >= 0 && age <= 3;

  const save = async () => {
    setSaving(true);
    try { await saveDailyReport({ day, done, plan }); notify("Report save ho gayi"); await load(); }
    catch (err) { notify(err.message); } finally { setSaving(false); }
  };

  const box = { background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 16 };
  const area = { width: "100%", background: COLORS.surface2, color: COLORS.text, border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: 10, fontFamily: "inherit", fontSize: 13.5, resize: "vertical", boxSizing: "border-box" };
  const timeOf = (v) => String(v || "").slice(11, 16);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <input type="date" className="mn-input" style={{ width: 170 }} value={day} max={todayISO()} onChange={(e) => e.target.value && setDay(e.target.value)} />
        {day !== todayISO() && <button className="mn-btn-ghost" onClick={() => setDay(todayISO())}>Aaj</button>}
        <span style={{ fontSize: 12, color: COLORS.textFaint }}>{role === "staff" || role === "biller" ? "Aap sirf apni report dekh sakte hain." : isBoss ? "Poori team ki reports neeche hain." : ""}</span>
      </div>

      {!data ? <EmptyRow text="Load ho raha hai..." /> : (
        <>
          <div style={box}>
            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>Meri report — {day}</div>
            {data.lastPlan && (
              <div style={{ fontSize: 12.5, background: COLORS.accentDim, border: `1px solid ${COLORS.accent}`, borderRadius: 8, padding: "8px 10px", margin: "8px 0", whiteSpace: "pre-wrap" }}>
                <b>{data.lastPlan.day} ko aap ne likha tha ke karna hai:</b>{"\n"}{data.lastPlan.plan}
              </div>
            )}
            <label style={{ fontSize: 12, color: COLORS.textFaint, display: "block", margin: "8px 0 4px" }}>Aaj kya kiya?</label>
            <textarea rows={4} style={area} value={done} disabled={!editable} onChange={(e) => setDone(e.target.value)} placeholder="Jaise: 12 orders pack kiye, 30 suit stock mein add kiye, 3 customers ko call ki..." />
            <label style={{ fontSize: 12, color: COLORS.textFaint, display: "block", margin: "10px 0 4px" }}>Kal kya karna hai?</label>
            <textarea rows={3} style={area} value={plan} disabled={!editable} onChange={(e) => setPlan(e.target.value)} placeholder="Jaise: naya maal gin kar add karna, returns check karne..." />
            {editable ? (
              <button className="mn-btn" style={{ marginTop: 10 }} onClick={save} disabled={saving}>{saving ? "Save ho raha hai..." : data.mine ? "Report update karein" : "Report save karein"}</button>
            ) : <div style={{ fontSize: 12, color: COLORS.textFaint, marginTop: 8 }}>Report sirf aaj ya pichle 3 din ki likhi ja sakti hai.</div>}
            {data.mine && <span style={{ fontSize: 11.5, color: COLORS.positive, marginLeft: 10 }}>Likhi hui hai ({timeOf(data.mine.updated_at)})</span>}
          </div>

          {data.canSeeTeam && (
            <div style={box}>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 8 }}>Team ki reports — {day}</div>
              {data.missing.length > 0 && (
                <div style={{ fontSize: 12.5, color: COLORS.negative, marginBottom: 10 }}>
                  Abhi tak nahi likhi: {data.missing.map((m) => `${m.name} (${m.role})`).join(", ")}
                </div>
              )}
              {data.reports.filter((r) => String(r.user_id) !== String(user.id)).length === 0 ? (
                <div style={{ fontSize: 12.5, color: COLORS.textFaint }}>Is din kisi aur ne report nahi likhi.</div>
              ) : data.reports.filter((r) => String(r.user_id) !== String(user.id)).map((r) => (
                <div key={r.id} style={{ borderTop: `1px solid ${COLORS.borderSoft}`, padding: "10px 0" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <b style={{ fontSize: 13.5 }}>{r.user_name} <span style={{ fontWeight: 400, color: COLORS.textFaint, fontSize: 11.5 }}>· {r.role}</span></b>
                    <span style={{ fontSize: 11.5, color: COLORS.textFaint }}>{timeOf(r.updated_at)}</span>
                  </div>
                  {r.done && <div style={{ fontSize: 13, whiteSpace: "pre-wrap", marginTop: 4 }}><span style={{ color: COLORS.positive }}>Kiya:</span> {r.done}</div>}
                  {r.plan && <div style={{ fontSize: 13, whiteSpace: "pre-wrap", marginTop: 4 }}><span style={{ color: COLORS.accent }}>Kal karna hai:</span> {r.plan}</div>}
                </div>
              ))}
            </div>
          )}

          <div style={box}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{data.canSeeTeam ? "Team ki performance" : "Meri performance"}</div>
              <div style={{ display: "flex", gap: 6 }}>
                {[7, 30].map((d) => <button key={d} className={range === d ? "mn-btn" : "mn-btn-ghost"} style={{ fontSize: 12, padding: "4px 10px" }} onClick={() => setRange(d)}>{d} din</button>)}
              </div>
            </div>
            {!perf ? <EmptyRow text="Load ho raha hai..." /> : (
              <div className="mn-tablewrap"><table className="mn-table">
                <thead><tr><th>Naam</th><th>Role</th><th>Reports</th><th>Bills</th><th>Sale</th><th>App mein kaam</th></tr></thead>
                <tbody>{perf.people.map((p) => (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td style={{ color: COLORS.textDim }}>{p.role}</td>
                    <td className="mn-num" style={{ color: p.role !== "owner" && p.reports < perf.days / 2 ? COLORS.negative : COLORS.text }}>{p.reports} / {perf.days}</td>
                    <td className="mn-num">{p.bills}</td>
                    <td className="mn-num">{fmt(p.sales)}</td>
                    <td className="mn-num">{p.activity}</td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
            <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 8 }}>
              Reports = kitne din likhi. Bills aur Sale = jo bills us ne banaye. App mein kaam = stock, orders waghera mein kitni tabdeelian ki.
            </div>
          </div>

          {!data.canSeeTeam && mine.length > 0 && (
            <div style={box}>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>Meri pichli reports</div>
              {mine.map((r) => (
                <div key={r.day} style={{ borderTop: `1px solid ${COLORS.borderSoft}`, padding: "8px 0", fontSize: 13 }}>
                  <b>{r.day}</b>
                  {r.done && <div style={{ whiteSpace: "pre-wrap" }}><span style={{ color: COLORS.positive }}>Kiya:</span> {r.done}</div>}
                  {r.plan && <div style={{ whiteSpace: "pre-wrap" }}><span style={{ color: COLORS.accent }}>Karna tha:</span> {r.plan}</div>}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function RowLine({ label, value, bold, negative }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: bold ? 13.5 : 12.5, fontWeight: bold ? 700 : 400, color: negative ? COLORS.negative : COLORS.text, padding: "3px 0" }}>
      <span>{label}</span><span className="mn-num">{fmt(value)}</span>
    </div>
  );
}

// Orders store dates in several shapes — a plain "2026-09-26" from the
// till, a full timestamp from the database. A customer's slip should show
// neither raw.
function billDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

// Picking the dress a bill was actually for.
//
// Old bills recorded only a name, and this shop gives many dresses the
// same one ("3PC", "2pc"), so the bill cannot say which dress it was.
// Rather than guess a photo, the app asks — once — and then the bill
// carries the real product for good.
function ItemFixer({ line, allItems, onPick, onCancel }) {
  const [q, setQ] = useState("");
  // Start with the products that share this line's name, since that is
  // almost always the answer; searching widens to the whole stock.
  const base = (line.candidates && line.candidates.length > 0)
    ? line.candidates
    : (allItems || []).filter((i) => (i.name || "").toLowerCase() === (line.name || "").toLowerCase());
  const pool = q.trim()
    ? (allItems || []).filter((i) =>
        `${i.name || ""} ${i.sku || ""} ${i.parentName || ""} ${i.color || ""} ${i.size || ""}`
          .toLowerCase().includes(q.trim().toLowerCase()))
    : base;

  return (
    <div style={{ background: COLORS.surface2, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 14, marginTop: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>Kaun sa "{line.name}" tha?</span>
        <button onClick={onCancel} style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer" }}><X size={15} /></button>
      </div>
      <input
        className="mn-input" placeholder="Naam, SKU, rang ya design se dhoondein"
        value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 10 }}
      />
      <div className="mn-scroll" style={{ maxHeight: 260, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
        {pool.length === 0 ? <EmptyRow text="Koi item nahi mila." /> : pool.map((c) => (
          <button
            key={c.id} onClick={() => onPick(c)}
            style={{ display: "flex", alignItems: "center", gap: 10, background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 7, padding: 8, cursor: "pointer", textAlign: "left", color: COLORS.text }}
          >
            <Thumb url={c.imageUrl || c.image} size={40} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12.5 }}>{c.name}</div>
              <div style={{ fontSize: 10.5, color: COLORS.textFaint }}>
                {[c.parentName, c.color, c.size, c.sku].filter(Boolean).join(" · ")}
              </div>
            </span>
            <span className="mn-num" style={{ fontSize: 12 }}>{fmt(c.price)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ReceiptView({ receipt, onNew, inventory = [], backLabel = "New bill", onFixItems }) {
  const due = Math.max(0, receipt.sell - receipt.amountPaid);
  const photoFor = (it) => linePhoto(it, inventory);
  return (
    <div className="mn-receipt" style={{ maxWidth: 380, margin: "0 auto" }}>
      <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 22 }}>
        <div style={{ textAlign: "center", marginBottom: 14 }}>
          <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 17 }}>Zaira's Collection</div>
          <div style={{ fontSize: 11, color: COLORS.textFaint }}>zairascollection.com</div>
        </div>
        <div style={{ fontSize: 12, color: COLORS.textDim, display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
          <span>{receipt.orderNo}</span><span>{billDate(receipt.date)}</span>
        </div>
        <div style={{ fontSize: 12, marginBottom: 10 }}>Customer: {receipt.customer}{receipt.phone ? ` · ${receipt.phone}` : ""}</div>
        <div style={{ borderTop: `1px dashed ${COLORS.border}`, borderBottom: `1px dashed ${COLORS.border}`, padding: "10px 0", margin: "10px 0" }}>
          {receipt.items.map((it, idx) => (
            <div key={it.id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, marginBottom: 8 }}>
              {onFixItems && !photoFor(it) ? (
                // No picture because the product could not be identified.
                // The owner knows which dress it was — one tap fixes the
                // bill for good.
                <button
                  onClick={() => onFixItems(idx)} title="Product chunein" className="mn-noprint"
                  style={{ padding: 0, border: `1px dashed ${COLORS.border}`, borderRadius: 6, background: "none", cursor: "pointer" }}
                >
                  <Thumb url={null} size={34} eager />
                </button>
              ) : (
                <Thumb url={photoFor(it)} size={34} eager />
              )}
              <span style={{ flex: 1 }}>
                {it.name} ×{it.qty}
                {onFixItems && !photoFor(it) && (
                  <button
                    onClick={() => onFixItems(idx)} className="mn-noprint"
                    style={{ display: "block", background: "none", border: "none", padding: 0, color: COLORS.accent, fontSize: 10.5, cursor: "pointer" }}
                  >
                    Kaun sa product tha? Chunein
                  </button>
                )}
              </span>
              {it.price !== null && it.price !== undefined && it.price !== "" && Number.isFinite(Number(it.price)) && (
                <span className="mn-num">{fmt(Number(it.price) * it.qty)}</span>
              )}
            </div>
          ))}
        </div>
        <RowLine label="Subtotal" value={receipt.subtotal} />
        {receipt.discount > 0 && <RowLine label="Discount" value={-receipt.discount} />}
        <RowLine label="Total" value={receipt.sell} bold />
        <RowLine label="Amount paid" value={receipt.amountPaid} />
        {due > 0 && <RowLine label="Balance due" value={due} negative />}
        {receipt.method && <div style={{ fontSize: 11, color: COLORS.textFaint, marginTop: 8 }}>Paid via {receipt.method}</div>}
        {receipt.billedBy && <div style={{ fontSize: 11, color: COLORS.textFaint, marginTop: 2 }}>Billed by {receipt.billedBy}</div>}
        {/* On the customer's copy too: if they come back with a problem,
            the slip itself says who they dealt with. */}
        {receipt.soldBy && receipt.soldBy !== receipt.billedBy && (
          <div style={{ fontSize: 11, color: COLORS.textFaint }}>Sold by {receipt.soldBy}</div>
        )}
        <div style={{ fontSize: 11, color: COLORS.textFaint, marginTop: 12, textAlign: "center" }}>Shukriya! Dobara tashreef laayen.</div>
      </div>
      <div className="mn-noprint" style={{ display: "flex", gap: 8, marginTop: 14, justifyContent: "center" }}>
        <button className="mn-btn" onClick={() => window.print()}><Printer size={14} /> Print</button>
        <button className="mn-btn-ghost" onClick={onNew}>{backLabel}</button>
      </div>
    </div>
  );
}

function POS({ data, update, notify, user, role, prefill, onPrefillUsed }) {
  const isManagerOrAbove = role === "owner" || role === "manager";
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState("");
  const [scanCode, setScanCode] = useState("");
  const [customer, setCustomer] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [soldBy, setSoldBy] = useState("");
  const [soldByType, setSoldByType] = useState("");
  const [discount, setDiscount] = useState(0);
  const [mode, setMode] = useState("Paid");
  const [partialAmount, setPartialAmount] = useState(0);
  const [dueDate, setDueDate] = useState("");
  const [method, setMethod] = useState("COD");
  const [status, setStatus] = useState("Delivered");
  const [accountId, setAccountId] = useState((data.accounts && data.accounts[0] && data.accounts[0].id) || "");
  const [receipt, setReceipt] = useState(null);

  // Khatam shuda maal counter par nahi dikhna chahiye — warna woh bill
  // ban jata hai jo bhejna mumkin hi nahi. SKU scan karne par phir bhi
  // mil jata hai, taake stock abhi abhi aaya ho to ruke nahi.
  const items = data.inventory
    .filter((i) => Number(i.quantity || 0) > 0)
    .filter((i) => (i.name || "").toLowerCase().includes(search.toLowerCase()));

  const addToCart = (item) => {
    const available = Number(item.quantity || 0);
    setCart((c) => {
      const found = c.find((x) => x.id === item.id);
      if (found) {
        // Stock par rukna zaroori hai: warna bill ban jata hai aur kami
        // tab pata chalti hai jab parcel pack ho raha hota hai.
        if (available > 0 && found.qty >= available) {
          notify(`${item.name}: sirf ${available} baqi hain`);
          return c;
        }
        return c.map((x) => (x.id === item.id ? { ...x, qty: x.qty + 1 } : x));
      }
      if (available <= 0) {
        notify(`${item.name}: stock khatam hai`);
        return c;
      }
      return [...c, {
        id: item.id, name: item.name,
        price: Number(item.price), cost: Number(item.cost), qty: 1,
        // Carried through to the printed bill — a customer checking their
        // receipt recognises the picture faster than the item name.
        image: item.image || item.imageUrl || null,
      }];
    });
  };
  const lookupCode = (raw) => {
    const code = String(raw || "").trim().toLowerCase();
    if (!code) return;
    const match = data.inventory.find((i) => (i.sku || "").toLowerCase() === code);
    if (match) {
      addToCart(match);
      notify(`${match.name} added`);
    } else {
      notify(`SKU "${raw}" nahi mila`);
    }
  };
  const handleScan = (e) => {
    if (e.key !== "Enter") return;
    lookupCode(scanCode);
    setScanCode("");
  };
  const [camera, setCamera] = useState(false);
  // "Exchange" from Orders lands here with the customer already filled in.
  useEffect(() => {
    if (!prefill) return;
    setCustomer(prefill.customer || ""); setPhone(prefill.phone || ""); setCity(prefill.city || "");
    onPrefillUsed && onPrefillUsed();
  }, [prefill]);
  const photoOf = (c) => linePhoto(c, data.inventory);
  const changeQty = (id, delta) => {
    const stockOf = (x) => Number((data.inventory.find((i) => i.id === x.id) || {}).quantity || 0);
    setCart((c) => c.map((x) => {
      if (x.id !== id) return x;
      const max = stockOf(x);
      const next = x.qty + delta;
      if (delta > 0 && max > 0 && next > max) {
        notify(`${x.name}: sirf ${max} baqi hain`);
        return x;
      }
      return { ...x, qty: Math.max(1, next) };
    }).filter((x) => x.qty > 0));
  };
  const removeItem = (id) => setCart((c) => c.filter((x) => x.id !== id));

  const subtotal = cart.reduce((s, c) => s + c.price * c.qty, 0);
  const costTotal = cart.reduce((s, c) => s + (Number(c.cost) || 0) * c.qty, 0);
  const total = Math.max(0, subtotal - Number(discount || 0));

  // Discount comes out of profit, not out of cost — so profit is measured
  // against what the customer actually pays.
  const billProfit = total - costTotal;
  const billMargin = total > 0 ? Math.round((billProfit / total) * 100) : 0;
  // An item with cost 0 was never costed properly; flag it rather than
  // quietly reporting 100% margin.
  const missingCost = cart.filter((c) => !Number(c.cost)).map((c) => c.name);

  // Warn at checkout rather than after, when the bill is already saved.
  const costWarning = missingCost.length > 0;

  const generateBill = () => {
    if (cart.length === 0) return;
    const orderNo = "INV-" + Math.floor(1000 + Math.random() * 9000);
    const productsSummary = cart.map((c) => `${c.name} x${c.qty}`).join(", ");
    const totalQty = cart.reduce((s, c) => s + c.qty, 0);
    const amountPaid = mode === "Paid" ? total : mode === "Partial" ? Number(partialAmount) || 0 : 0;
    const newOrder = {
      id: genId(), orderNo, customer: customer || "Walk-in customer", phone, product: productsSummary,
      qty: totalQty, sell: total, cost: costTotal, courier: "In-store", tracking: "", status,
      amountPaid, dueDate: amountPaid < total ? dueDate : "", method, date: todayISO(),
      billedBy: user?.name || "Unknown", city,
      // Kis ke through bika — default apna naam, lekin affiliate ki sale
      // counter par bill hoti hai to wahan uska naam chuna jata hai.
      soldBy: soldBy || user?.name || "Unknown",
      soldByType: soldBy ? soldByType || "Other" : "Staff",
      // Counter sale: no courier, so no delivery charge — and tagging the
      // channel keeps POS separate from website sales in the profit tracker.
      channel: "Walk-in / POS", deliveryCharge: 0,
      // Exactly which products were sold. Several items in this shop share
      // a name ("3PC", "2pc"), so a bill that records only the name cannot
      // be traced back to the right product — or the right photo — later.
      items: cart.map((c) => ({ id: c.id, name: c.name, qty: c.qty, price: Number(c.price) })),
    };
    update("orders", (list) => [...list, newOrder]);
    update("inventory", (list) => list.map((inv) => {
      const c = cart.find((x) => x.id === inv.id);
      if (!c) return inv;
      return { ...inv, quantity: Math.max(0, Number(inv.quantity) - c.qty) };
    }));
    if (amountPaid > 0 && accountId) {
      update("accounts", (list) => list.map((a) => (a.id === accountId ? { ...a, balance: Number(a.balance || 0) + amountPaid } : a)));
    }
    setReceipt({ ...newOrder, items: cart, discount: Number(discount || 0), subtotal });
    setCart([]); setCustomer(""); setPhone(""); setCity(""); setDiscount(0); setPartialAmount(0); setDueDate("");
    setSoldBy(""); setSoldByType("");
    notify("Bill generated");
  };

  if (receipt) return <ReceiptView receipt={receipt} inventory={data.inventory} onNew={() => setReceipt(null)} />;

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 16, alignItems: "start" }}>
      <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
        <SectionHeading title="Select products" />
        <div style={{ position: "relative", marginBottom: 10 }}>
          <ScanLine size={14} style={{ position: "absolute", left: 9, top: 9, color: COLORS.accent }} />
          <input
            className="mn-input" style={{ paddingLeft: 30, paddingRight: 44 }}
            placeholder="Scan barcode or type SKU + Enter"
            value={scanCode}
            onChange={(e) => setScanCode(e.target.value)}
            onKeyDown={handleScan}
          />
          <button type="button" onClick={() => setCamera(true)} title="Camera se scan" className="mn-btn-ghost" style={{ position: "absolute", right: 3, top: 3, padding: "5px 9px" }}>
            <Camera size={14} />
          </button>
          {camera && <CameraScanner onCode={lookupCode} onClose={() => setCamera(false)} />}
        </div>
        <SearchBox value={search} onChange={setSearch} />
        <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 6, maxHeight: 380, overflowY: "auto" }} className="mn-scroll">
          {items.length === 0 ? <EmptyRow text="Koi item nahi mila." /> : items.map((i) => (
            <button key={i.id} onClick={() => addToCart(i)} style={{ display: "flex", alignItems: "center", gap: 10, background: COLORS.surface2, border: `1px solid ${COLORS.border}`, borderRadius: 7, padding: 8, cursor: "pointer", textAlign: "left", fontFamily: "inherit" }}>
              <Thumb url={i.image || i.imageUrl} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, color: COLORS.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{i.name}</div>
                <div style={{ fontSize: 11, color: COLORS.textFaint }}>{i.sku} · {i.quantity} in stock</div>
              </div>
              <div className="mn-num" style={{ fontSize: 13, color: COLORS.accent }}>{fmt(i.price)}</div>
              <Plus size={14} color={COLORS.textFaint} />
            </button>
          ))}
        </div>
      </div>

      <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
        <SectionHeading title="Bill" />
        {cart.length === 0 ? <EmptyRow text="Cart khali hai — product select karein." /> : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 }}>
            {cart.map((c) => (
              <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5 }}>
                {/* Counter par bill banate waqt tasveer se turant pata chal
                    jata hai ke sahi cheez add hui hai ya nahi. */}
                <Thumb url={photoOf(c)} size={30} />
                <span style={{ flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.name}</span>
                <button onClick={() => changeQty(c.id, -1)} style={{ background: COLORS.surface2, border: `1px solid ${COLORS.border}`, borderRadius: 4, width: 20, height: 20, color: COLORS.text, cursor: "pointer" }}><Minus size={11} /></button>
                <span className="mn-num" style={{ width: 18, textAlign: "center" }}>{c.qty}</span>
                <button onClick={() => changeQty(c.id, 1)} style={{ background: COLORS.surface2, border: `1px solid ${COLORS.border}`, borderRadius: 4, width: 20, height: 20, color: COLORS.text, cursor: "pointer" }}><Plus size={11} /></button>
                <span className="mn-num" style={{ width: 70, textAlign: "right" }}>{fmt(c.price * c.qty)}</span>
                <button onClick={() => removeItem(c.id)} style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer" }}><X size={13} /></button>
              </div>
            ))}
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 8 }}>
          <input className="mn-input" placeholder="Customer name" value={customer} onChange={(e) => setCustomer(e.target.value)} />
          <input className="mn-input" placeholder="Phone (optional)" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div style={{ marginBottom: 10 }}>
          <input className="mn-input" placeholder="City (optional)" value={city} onChange={(e) => setCity(e.target.value)} />
          <div style={{ marginTop: 8 }}>
            <SellerPicker value={soldBy} type={soldByType} onChange={(n, k) => { setSoldBy(n); setSoldByType(k); }} />
          </div>
          <CustomerRiskBanner phone={phone} />
        </div>

        <RowLine label="Subtotal" value={subtotal} />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "3px 0" }}>
          <span style={{ fontSize: 12.5 }}>Discount (Rs)</span>
          <input className="mn-input" type="number" style={{ width: 90, textAlign: "right" }} value={discount} onChange={(e) => setDiscount(e.target.value)} />
        </div>
        <RowLine label="Total" value={total} bold />

        {/* Profit on this bill. costTotal comes straight from each item's
            real cost in inventory, so the margin is the actual one — not a
            guess. Deliberately not on the printed receipt: that goes to
            the customer. */}
        {isManagerOrAbove && (
          <div style={{ marginTop: 8, paddingTop: 8, borderTop: `1px solid ${COLORS.borderSoft}` }}>
            <RowLine label="Inventory cost" value={-costTotal} negative />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, fontWeight: 700, padding: "3px 0", color: billProfit >= 0 ? COLORS.positive : COLORS.negative }}>
              <span>Is bill ka profit</span>
              <span className="mn-num">{fmt(billProfit)}{total > 0 ? ` · ${billMargin}%` : ""}</span>
            </div>
            {missingCost.length > 0 && (
              <div style={{ fontSize: 11, color: COLORS.negative, marginTop: 4 }}>
                In items ki cost inventory mein 0 hai, is liye profit zyada dikh raha hai: {missingCost.join(", ")}
              </div>
            )}
          </div>
        )}

        <div style={{ marginTop: 12 }}>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Payment</label>
          <div style={{ display: "flex", gap: 6 }}>
            {["Paid", "Partial", "Pending"].map((m) => (
              <button key={m} onClick={() => setMode(m)} style={{ flex: 1, padding: "7px 4px", borderRadius: 6, fontSize: 12, fontFamily: "inherit", fontWeight: 600, cursor: "pointer", border: `1px solid ${mode === m ? COLORS.accent : COLORS.border}`, background: mode === m ? COLORS.accentDim : "transparent", color: mode === m ? COLORS.accent : COLORS.textDim }}>
                {m === "Pending" ? "Udhar" : m}
              </button>
            ))}
          </div>
        </div>

        {mode === "Partial" && (
          <div style={{ marginTop: 10 }}>
            <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Amount received now (Rs)</label>
            <input className="mn-input" type="number" value={partialAmount} onChange={(e) => setPartialAmount(e.target.value)} />
          </div>
        )}
        {(mode === "Partial" || mode === "Pending") && (
          <div style={{ marginTop: 10 }}>
            <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Due date (optional)</label>
            <input className="mn-input" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 10 }}>
          <select className="mn-input" value={method} onChange={(e) => setMethod(e.target.value)}>
            {["COD", "Bank Transfer", "JazzCash", "EasyPaisa"].map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
          <select className="mn-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            {["Delivered", "Pending", "Shipped"].map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>

        {mode !== "Pending" && (data.accounts || []).length > 0 && (
          <div style={{ marginTop: 10 }}>
            <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Receive into account</label>
            <select className="mn-input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
        )}

        <button className="mn-btn" style={{ width: "100%", justifyContent: "center", marginTop: 14 }} onClick={generateBill} disabled={cart.length === 0}>
          <Receipt size={14} /> Generate bill
        </button>
      </div>
    </div>
  );
}

function Accounts({ accounts, update, notify }) {
  const [adding, setAdding] = useState(false);
  const fields = [
    { key: "name", label: "Account name", required: true, placeholder: "e.g. Meezan Bank" },
    { key: "type", label: "Type", type: "select", options: ["Cash", "Bank", "JazzCash", "EasyPaisa", "Other"] },
    { key: "balance", label: "Opening balance (Rs)", type: "number", default: 0 },
  ];
  const total = accounts.reduce((s, a) => s + Number(a.balance || 0), 0);
  return (
    <Panel title="Accounts" addLabel="Add account" onAdd={() => setAdding(true)} count={`${accounts.length} accounts · Total ${fmt(total)}`}>
      {adding && (
        <AddForm
          title="New account" fields={fields} onCancel={() => setAdding(false)}
          onSave={(v) => {
            update((list) => [...list, { id: genId(), ...v, balance: Number(v.balance) }]);
            setAdding(false);
            notify("Account added");
          }}
        />
      )}
      {accounts.length === 0 ? <EmptyRow text="Koi account add nahi hua." /> : (
        <div className="mn-tablewrap"><table className="mn-table">
          <thead><tr><th>Account</th><th>Type</th><th>Balance</th><th></th></tr></thead>
          <tbody>
            {accounts.map((a) => (
              <tr key={a.id}>
                <td>{a.name}</td>
                <td><Badge text={a.type} tone="info" /></td>
                <td className="mn-num" style={{ color: Number(a.balance) < 0 ? COLORS.negative : COLORS.text }}>{fmt(a.balance)}</td>
                <td><DeleteBtn onClick={() => update((list) => list.filter((x) => x.id !== a.id))} /></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </Panel>
  );
}

function Expenses({ expenses, accounts, update, updateAccounts, notify }) {
  const [adding, setAdding] = useState(false);
  const total = expenses.reduce((s, x) => s + Number(x.amount || 0), 0);
  return (
    <Panel title="Expenses" addLabel="Add expense" onAdd={() => setAdding(true)} count={`${expenses.length} expenses · Total ${fmt(total)}`}>
      {adding && (
        <div style={{ padding: 18, borderBottom: `1px solid ${COLORS.border}`, background: COLORS.surface2 }}>
          <ExpenseForm
            accounts={accounts || []}
            onCancel={() => setAdding(false)}
            onSave={(v) => {
              update((list) => [...list, { id: genId(), ...v, amount: Number(v.amount) }]);
              if (v.accountId) updateAccounts((list) => list.map((a) => (a.id === v.accountId ? { ...a, balance: Number(a.balance || 0) - Number(v.amount) } : a)));
              setAdding(false);
              notify("Expense added");
            }}
          />
        </div>
      )}
      {expenses.length === 0 ? <EmptyRow text="Koi expense record nahi." /> : (
        <div className="mn-tablewrap"><table className="mn-table">
          <thead><tr><th>Expense</th><th>Category</th><th>Amount</th><th>Account</th><th>Date</th><th></th></tr></thead>
          <tbody>
            {expenses.map((x) => (
              <tr key={x.id}>
                <td>{x.title}</td>
                <td style={{ color: COLORS.textDim }}>{x.category}</td>
                <td className="mn-num" style={{ color: COLORS.negative }}>{fmt(x.amount)}</td>
                <td style={{ color: COLORS.textFaint, fontSize: 12 }}>{accountName(accounts || [], x.accountId)}</td>
                <td style={{ color: COLORS.textFaint, fontSize: 12 }}>{x.date}</td>
                <td><DeleteBtn onClick={() => update((list) => list.filter((y) => y.id !== x.id))} /></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </Panel>
  );
}

function ExpenseForm({ accounts, onCancel, onSave }) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Rent");
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(todayISO());
  const [accountId, setAccountId] = useState((accounts[0] && accounts[0].id) || "");
  const submit = () => {
    if (!title.trim() || !amount) return;
    onSave({ title, category, amount, date, accountId });
  };
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <span style={{ fontSize: 13.5, fontWeight: 600 }}>New expense</span>
        <button onClick={onCancel} style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer" }}><X size={16} /></button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px,1fr))", gap: 10 }}>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Expense</label>
          <input className="mn-input" placeholder="e.g. Shop rent" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Category</label>
          <select className="mn-input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {["Rent", "Utilities (Bijli/Gas/Internet)", "Marketing/Ads", "Packaging/Shipping", "Staff Advance", "Miscellaneous", "Other"].map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Amount (Rs)</label>
          <input className="mn-input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Date</label>
          <input className="mn-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Paid from</label>
          <select className="mn-input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
      </div>
      <div style={{ marginTop: 14, display: "flex", gap: 8 }}>
        <button className="mn-btn" onClick={submit}>Save</button>
        <button className="mn-btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

function Finance({ data, metrics }) {
  const pendingReceivables = data.orders.filter((o) => o.status !== "Returned" && amountDueOf(o) > 0);
  const pendingSalaries = data.employees.filter((e) => e.status === "Pending");
  const pendingCommissions = data.affiliates.filter((a) => a.payment === "Pending");

  const ledger = useMemo(() => {
    const map = {};
    data.orders.forEach((o) => {
      if (o.status === "Returned") return;
      const due = amountDueOf(o);
      if (due <= 0) return;
      if (!map[o.customer]) map[o.customer] = { customer: o.customer, due: 0, nextDue: null };
      map[o.customer].due += due;
      if (o.dueDate && (!map[o.customer].nextDue || o.dueDate < map[o.customer].nextDue)) {
        map[o.customer].nextDue = o.dueDate;
      }
    });
    return Object.values(map).sort((a, b) => b.due - a.due);
  }, [data.orders]);

  const Row = ({ label, value, tone, big }) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: `1px solid ${COLORS.borderSoft}` }}>
      <span style={{ fontSize: big ? 14 : 13, color: big ? COLORS.text : COLORS.textDim, fontWeight: big ? 600 : 400 }}>{label}</span>
      <span className="mn-num" style={{ fontSize: big ? 17 : 14, fontWeight: 600, color: tone === "positive" ? COLORS.positive : tone === "negative" ? COLORS.negative : COLORS.text }}>{fmt(value)}</span>
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px,1fr))", gap: 12 }}>
        <StatCard label="Revenue" value={fmt(metrics.revenue)} />
        <StatCard label="Cost of goods" value={fmt(metrics.cogs)} />
        <StatCard label="Gross profit" value={fmt(metrics.grossProfit)} tone={metrics.grossProfit >= 0 ? "positive" : "negative"} />
        <StatCard label="Net profit" value={fmt(metrics.netProfit)} tone={metrics.netProfit >= 0 ? "positive" : "negative"} />
      </div>

      <div className="mn-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
          <SectionHeading title="Profit and loss" />
          <Row label="Revenue (delivered/shipped orders)" value={metrics.revenue} tone="positive" />
          <Row label="Cost of goods sold" value={-metrics.cogs} tone="negative" />
          <Row label="Gross profit" value={metrics.grossProfit} big />
          <Row label="Salaries" value={-metrics.salaries} tone="negative" />
          <Row label="Affiliate commissions" value={-metrics.commissions} tone="negative" />
          <Row label="Other expenses" value={-metrics.totalExpenses} tone="negative" />
          <Row label="Net profit" value={metrics.netProfit} big tone={metrics.netProfit >= 0 ? "positive" : "negative"} />
        </div>

        <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
          <SectionHeading title="Payments overview" />
          <Row label="Pending from customers" value={metrics.receivable} tone="negative" />
          <Row label="Pending salaries + commissions" value={metrics.payable} tone="negative" />
          <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 6 }}>
            {pendingReceivables.length === 0 && pendingSalaries.length === 0 && pendingCommissions.length === 0 ? (
              <EmptyRow text="Koi pending payment nahi." />
            ) : (
              <>
                {pendingReceivables.map((o) => <PendingLine key={o.id} label={`${o.customer} — ${o.orderNo}${o.dueDate ? ` (due ${o.dueDate})` : ""}`} value={amountDueOf(o)} tag="Receive" />)}
                {pendingSalaries.map((e) => <PendingLine key={e.id} label={`${e.name} — salary`} value={e.salary} tag="Pay" />)}
                {pendingCommissions.map((a) => <PendingLine key={a.id} label={`${a.name} — commission`} value={a.commission} tag="Pay" />)}
              </>
            )}
          </div>
        </div>
      </div>

      <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
        <SectionHeading title="Customer ledger (Khata)" />
        {ledger.length === 0 ? (
          <EmptyRow text="Koi udhar / partial payment pending nahi." />
        ) : (
          <div className="mn-tablewrap"><table className="mn-table">
            <thead><tr><th>Customer</th><th>Amount due</th><th>Next due date</th></tr></thead>
            <tbody>
              {ledger.map((l) => (
                <tr key={l.customer}>
                  <td>{l.customer}</td>
                  <td className="mn-num" style={{ color: COLORS.negative }}>{fmt(l.due)}</td>
                  <td style={{ color: COLORS.textFaint, fontSize: 12 }}>{l.nextDue || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>
    </div>
  );
}

function PendingLine({ label, value, tag }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}>
      <span style={{ color: COLORS.textDim }}>{tag === "Receive" ? "↓ " : "↑ "}{label}</span>
      <span className="mn-num" style={{ color: COLORS.textFaint }}>{fmt(value)}</span>
    </div>
  );
}

function SearchBox({ value, onChange }) {
  return (
    <div style={{ position: "relative" }}>
      <Search size={14} style={{ position: "absolute", left: 9, top: 9, color: COLORS.textFaint }} />
      <input
        className="mn-input"
        style={{ paddingLeft: 30, width: 180 }}
        placeholder="Search..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function DeleteBtn({ onClick }) {
  return (
    <button onClick={onClick} style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer", padding: 4 }}>
      <Trash2 size={14} />
    </button>
  );
}

function ChartCard({ title, children, height = 260 }) {
  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
      <SectionHeading title={title} />
      <div style={{ width: "100%", height }}>{children}</div>
    </div>
  );
}

function Reports({ data, role }) {
  const isManagerOrAbove = role === "owner" || role === "manager";
  const byDate = useMemo(() => {
    const map = {};
    data.orders.forEach((o) => {
      if (o.status === "Returned") return;
      const d = o.date || todayISO();
      if (!map[d]) map[d] = { date: d, revenue: 0, cost: 0 };
      map[d].revenue += Number(o.sell || 0);
      map[d].cost += Number(o.cost || 0);
    });
    return Object.values(map)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((r) => ({ ...r, profit: r.revenue - r.cost }));
  }, [data.orders]);

  const statusCounts = useMemo(() => {
    const order = ["Pending", "Shipped", "Delivered", "Returned"];
    return order.map((s) => ({ status: s, count: data.orders.filter((o) => o.status === s).length }));
  }, [data.orders]);

  const stockByCategory = useMemo(() => {
    const map = {};
    data.inventory.forEach((i) => {
      const cat = i.category || "Other";
      map[cat] = (map[cat] || 0) + Number(i.quantity || 0) * Number(i.cost || 0);
    });
    return Object.entries(map).map(([category, value]) => ({ category, value }));
  }, [data.inventory]);

  // City-wise performance — which cities sell well vs. return a lot,
  // inspired by COD-market profit trackers like Financify.
  const cityStats = useMemo(() => {
    const map = {};
    data.orders.forEach((o) => {
      const city = (o.city || "Unknown").trim() || "Unknown";
      if (!map[city]) map[city] = { city, orders: 0, revenue: 0, returned: 0 };
      map[city].orders += 1;
      if (o.status === "Returned") map[city].returned += 1;
      else map[city].revenue += Number(o.sell || 0);
    });
    return Object.values(map)
      .map((c) => ({ ...c, returnRate: c.orders ? Math.round((c.returned / c.orders) * 100) : 0 }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [data.orders]);

  // This month vs last month, for a quick trend check.
  const monthComparison = useMemo(() => {
    const now = new Date();
    const thisMonth = now.toISOString().slice(0, 7);
    const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonth = lastMonthDate.toISOString().slice(0, 7);
    const sumFor = (m) => {
      const os = data.orders.filter((o) => (o.date || "").startsWith(m) && o.status !== "Returned");
      return { revenue: os.reduce((s, o) => s + Number(o.sell || 0), 0), profit: os.reduce((s, o) => s + Number(o.sell || 0) - Number(o.cost || 0), 0), count: os.length };
    };
    return { thisMonth: sumFor(thisMonth), lastMonth: sumFor(lastMonth) };
  }, [data.orders]);

  const pctChange = (curr, prev) => (prev === 0 ? (curr > 0 ? 100 : 0) : Math.round(((curr - prev) / prev) * 100));

  const hasOrders = data.orders.length > 0;
  const hasInventory = data.inventory.length > 0;

  // Parses "Item Name x2, Other Item x1" style summaries (used for both POS
  // and WooCommerce-synced orders) to rank products by units sold.
  const bestSellers = useMemo(() => {
    const map = {};
    data.orders.forEach((o) => {
      if (o.status === "Returned" || !o.product) return;
      o.product.split(",").forEach((seg) => {
        const m = seg.trim().match(/^(.*)\s+x(\d+(?:\.\d+)?)$/i);
        if (m) {
          const name = m[1].trim();
          const qty = Number(m[2]);
          map[name] = (map[name] || 0) + qty;
        }
      });
    });
    return Object.entries(map)
      .map(([name, qty]) => ({ name, qty }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 8);
  }, [data.orders]);

  const downloadMonthlyReport = () => {
    const month = todayISO().slice(0, 7); // YYYY-MM
    const monthOrders = data.orders.filter((o) => (o.date || "").startsWith(month));
    const activeOrders = monthOrders.filter((o) => o.status !== "Returned");
    const revenue = activeOrders.reduce((s, o) => s + Number(o.sell || 0), 0);
    const cogs = activeOrders.reduce((s, o) => s + Number(o.cost || 0), 0);
    const returned = monthOrders.filter((o) => o.status === "Returned").length;
    const stockInvestment = data.inventory.reduce((s, i) => s + Number(i.cost || 0) * Number(i.quantity || 0), 0);

    const lines = [];
    lines.push(`Munshi — Monthly Analysis — ${month}`);
    lines.push("");
    lines.push("Summary,Amount");
    lines.push(`Revenue,${revenue}`);
    lines.push(`Cost of goods sold,${cogs}`);
    lines.push(`Gross profit,${revenue - cogs}`);
    lines.push(`Orders this month,${monthOrders.length}`);
    lines.push(`Returned orders,${returned}`);
    lines.push(`Current stock investment (all-time),${stockInvestment}`);
    lines.push("");
    lines.push("Best-selling products,Units sold");
    bestSellers.forEach((p) => lines.push(`${p.name.replace(/,/g, " ")},${p.qty}`));
    lines.push("");
    lines.push("Low stock items,Quantity,Reorder level");
    data.inventory.filter((i) => Number(i.quantity) <= Number(i.reorder)).forEach((i) => {
      lines.push(`${i.name.replace(/,/g, " ")},${i.quantity},${i.reorder}`);
    });
    lines.push("");
    lines.push("Order No,Date,Customer,Product,Amount,Status");
    monthOrders.forEach((o) => {
      lines.push(`${o.orderNo},${o.date},${(o.customer || "").replace(/,/g, " ")},${(o.product || "").replace(/,/g, " ")},${o.sell},${o.status}`);
    });

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `munshi-report-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {isManagerOrAbove && (
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button className="mn-btn-ghost" onClick={downloadMonthlyReport} style={{ fontSize: 12 }}>
            Download this month's analysis (CSV)
          </button>
        </div>
      )}
      <ChartCard title="Revenue & profit trend">
        {!hasOrders ? <EmptyRow text="Chart k liye orders add karein." /> : (
          <Suspense fallback={<ChartFallback />}><RevenueProfitTrend data={byDate} /></Suspense>
        )}
      </ChartCard>

      <div className="mn-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <ChartCard title="Orders by status" height={240}>
          {!hasOrders ? <EmptyRow text="Koi order nahi." /> : (
            <Suspense fallback={<ChartFallback />}><OrdersByStatus data={statusCounts} /></Suspense>
          )}
        </ChartCard>

        <ChartCard title="Stock value by category" height={240}>
          {!hasInventory ? <EmptyRow text="Koi inventory nahi." /> : (
            <Suspense fallback={<ChartFallback />}><StockByCategory data={stockByCategory} /></Suspense>
          )}
        </ChartCard>
      </div>

      <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
        <SectionHeading title="Best-selling products" />
        {bestSellers.length === 0 ? <EmptyRow text="Abhi tak koi bikri nahi." /> : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {bestSellers.map((p, idx) => (
              <div key={p.name} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13 }}>
                <span style={{ width: 18, color: COLORS.textFaint, fontFamily: "'Space Grotesk', sans-serif" }}>{idx + 1}</span>
                <span style={{ flex: 1 }}>{p.name}</span>
                <span className="mn-num" style={{ color: COLORS.accent }}>{p.qty} sold</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {isManagerOrAbove && (
        <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
          <SectionHeading title="This month vs last month" />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px,1fr))", gap: 12, marginTop: 6 }}>
            <StatCard label="Revenue" value={fmt(monthComparison.thisMonth.revenue)} sub={`${pctChange(monthComparison.thisMonth.revenue, monthComparison.lastMonth.revenue) >= 0 ? "+" : ""}${pctChange(monthComparison.thisMonth.revenue, monthComparison.lastMonth.revenue)}% vs last month`} tone={monthComparison.thisMonth.revenue >= monthComparison.lastMonth.revenue ? "positive" : "negative"} />
            <StatCard label="Profit" value={fmt(monthComparison.thisMonth.profit)} sub={`${pctChange(monthComparison.thisMonth.profit, monthComparison.lastMonth.profit) >= 0 ? "+" : ""}${pctChange(monthComparison.thisMonth.profit, monthComparison.lastMonth.profit)}% vs last month`} tone={monthComparison.thisMonth.profit >= monthComparison.lastMonth.profit ? "positive" : "negative"} />
            <StatCard label="Orders" value={monthComparison.thisMonth.count} sub={`Last month: ${monthComparison.lastMonth.count}`} />
          </div>
        </div>
      )}

      <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
        <SectionHeading title="City-wise performance" />
        {cityStats.length === 0 ? <EmptyRow text="Abhi tak koi order nahi." /> : (
          <div className="mn-tablewrap"><table className="mn-table">
            <thead><tr><th>City</th><th>Orders</th><th>Revenue</th><th>Return rate</th></tr></thead>
            <tbody>
              {cityStats.map((c) => (
                <tr key={c.city}>
                  <td>{c.city}</td>
                  <td className="mn-num">{c.orders}</td>
                  <td className="mn-num">{fmt(c.revenue)}</td>
                  <td className="mn-num" style={{ color: c.returnRate > 20 ? COLORS.negative : COLORS.textDim }}>{c.returnRate}%</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>
    </div>
  );
}

// =====================================================================
// Profit tracker — Financify-style true-profit view.
//
// The point of this screen: revenue is not profit. In a COD business the
// courier fee, the return fee, the refund, the packing and the ad spend
// all come out of the same sale, and the only number that matters is what
// is left at the bottom. Everything here is computed by /analytics so the
// month-end sheet and this screen can never disagree.
// =====================================================================

const RANGE_PRESETS = [
  { id: "thisMonth", label: "This month" },
  { id: "lastMonth", label: "Last month" },
  { id: "last30", label: "Last 30 days" },
  { id: "last7", label: "Last 7 days" },
];

function rangeFor(preset) {
  const now = new Date();
  const iso = (d) => d.toISOString().slice(0, 10);
  if (preset === "lastMonth") {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { from: iso(start), to: iso(end) };
  }
  if (preset === "last30") return { from: iso(new Date(now.getTime() - 29 * 864e5)), to: iso(now) };
  if (preset === "last7") return { from: iso(new Date(now.getTime() - 6 * 864e5)), to: iso(now) };
  return { from: iso(new Date(now.getFullYear(), now.getMonth(), 1)), to: iso(now) };
}

function ProfitTracker({ notify }) {
  const [preset, setPreset] = useState("thisMonth");
  const [range, setRange] = useState(() => rangeFor("thisMonth"));
  const [a, setA] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { setRange(rangeFor(preset)); }, [preset]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getAnalytics(range.from, range.to)
      .then((res) => { if (alive) setA(res); })
      .catch((err) => notify(`Analytics failed: ${err.message}`))
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [range.from, range.to]);

  if (loading && !a) return <EmptyRow text="Profit data load ho raha hai..." />;
  if (!a) return <EmptyRow text="Data load nahi hua." />;

  // One missing field used to take the entire app to a blank screen: the
  // server computed the daily series and never sent it, so daily.length
  // threw and React tore the whole tree down. A report with a gap in it
  // is a report; a white screen is the shop losing its till.
  const s = a.summary || {};
  const roas = a.roas || {};
  const daily = a.daily || [];
  const list = (v) => (Array.isArray(v) ? v : []);

  if (!a.summary) {
    return <EmptyRow text="Profit data adhoora aaya — server update karein, phir dobara khole." />;
  }
  const tone = s.netProfit >= 0 ? "positive" : "negative";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        {RANGE_PRESETS.map((r) => (
          <button
            key={r.id}
            className={preset === r.id ? "mn-btn" : "mn-btn-ghost"}
            style={{ fontSize: 12 }}
            onClick={() => setPreset(r.id)}
          >{r.label}</button>
        ))}
        <span style={{ marginLeft: "auto", display: "flex", gap: 6, alignItems: "center" }}>
          <input className="mn-input" style={{ width: 140 }} type="date" value={range.from} onChange={(e) => setRange((x) => ({ ...x, from: e.target.value }))} />
          <span style={{ color: COLORS.textFaint, fontSize: 12 }}>to</span>
          <input className="mn-input" style={{ width: 140 }} type="date" value={range.to} onChange={(e) => setRange((x) => ({ ...x, to: e.target.value }))} />
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px,1fr))", gap: 12 }}>
        <StatCard label="Revenue" value={fmt(s.revenue)} sub={`${s.orders} orders · AOV ${fmt(s.aov)}`} />
        <StatCard label="Gross profit" value={fmt(s.grossProfit)} sub={`COGS ${fmt(s.cogs)}`} />
        <StatCard label="COD costs" value={fmt(s.codCosts)} sub="Delivery + return + refunds + packing" tone="negative" />
        <StatCard label="Ad spend" value={fmt(s.adSpend)} sub={roas.cac ? `CAC ${fmt(roas.cac)} per delivered order` : "Ad spend add karein"} tone="negative" />
        <StatCard label="Net profit" value={fmt(s.netProfit)} sub={`${s.margin}% margin`} tone={tone} />
        <StatCard label="Return rate" value={`${s.returnRate}%`} sub={`${s.returnedOrders} of ${s.orders} orders`} tone={s.returnRate > 20 ? "negative" : undefined} />
      </div>

      <div className="mn-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
          <SectionHeading title="Profit breakdown — paisa kahan gaya" />
          <RowLine label="Revenue (non-returned sales)" value={s.revenue} bold />
          <RowLine label="− Cost of goods" value={-s.cogs} negative />
          <RowLine label="= Gross profit" value={s.grossProfit} bold />
          <div style={{ height: 8 }} />
          <RowLine label="− Delivery charges" value={-s.deliveryCharges} negative />
          <RowLine label="− Return charges" value={-s.returnCharges} negative />
          <RowLine label="− Refunds given" value={-s.refunds} negative />
          <RowLine label="− Packaging" value={-s.packaging} negative />
          <RowLine label="− Cash handling" value={-s.cashHandling} negative />
          <RowLine label="− Ad spend" value={-s.adSpend} negative />
          <RowLine label="= Contribution profit" value={s.contributionProfit} bold />
          <div style={{ height: 8 }} />
          <RowLine label="− Salaries (paid)" value={-s.salaries} negative />
          <RowLine label="− Affiliate commissions" value={-s.commissions} negative />
          <RowLine label="− Other expenses" value={-s.otherExpenses} negative />
          {s.tax > 0 && <RowLine label="− Tax" value={-s.tax} negative />}
          <div style={{ borderTop: `1px solid ${COLORS.border}`, marginTop: 8, paddingTop: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15, fontWeight: 700, color: s.netProfit >= 0 ? COLORS.positive : COLORS.negative }}>
              <span>Net profit</span><span className="mn-num">{fmt(s.netProfit)}</span>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
            <SectionHeading title="ROAS — asli tasveer" />
            <div className="mn-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <StatCard label="Purchase ROAS" value={roas.purchase != null ? `${roas.purchase}x` : "—"} sub="Har order count hota hai" />
              <StatCard
                label="Post-delivery ROAS" value={roas.postDelivery != null ? `${roas.postDelivery}x` : "—"}
                sub="Sirf delivered orders"
                tone={roas.postDelivery != null && roas.postDelivery < 1.5 ? "negative" : "positive"}
              />
            </div>
            <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 10 }}>
              COD mein purchase ROAS hamesha bara lagta hai. Faisla post-delivery ROAS par karein — cash jo waqai aya.
              Cash collected: <span className="mn-num" style={{ color: COLORS.text }}>{fmt(roas.cashCollected)}</span>
            </div>
          </div>

          <ChartCard title="Daily revenue vs ad spend vs profit" height={220}>
            {daily.length === 0 ? <EmptyRow text="Is period mein koi data nahi." /> : (
              <Suspense fallback={<ChartFallback />}><DailyProfitTrend data={daily} /></Suspense>
            )}
          </ChartCard>
        </div>
      </div>

      <BreakdownTable title="City-wise performance" rows={list(a.byCity)} keyLabel="City" hint="Jahan return rate zyada hai, wahan COD band karke advance lein." />
      <BreakdownTable title="Courier-wise performance" rows={list(a.byCourier)} keyLabel="Courier" hint="Jo courier zyada return karwata hai, uska hissa kam karein." />
      <BreakdownTable title="Channel-wise performance" rows={list(a.byChannel)} keyLabel="Channel" />
      <BreakdownTable
        title="Kis ke through kitni sale (sold by)" rows={list(a.bySeller)} keyLabel="Sold by"
        hint="Affiliates aur staff dono yahan aate hain — commission aur performance dono isi se dekhein."
      />
      <BreakdownTable title="Staff-wise sales (billed by)" rows={list(a.byStaff)} keyLabel="Billed by" hint="Ye woh banda hai jis ne bill likha — sold by se alag ho sakta hai." />

      <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
        <SectionHeading title="Product-wise profit" />
        {list(a.byProduct).length === 0 ? <EmptyRow text="Abhi tak koi product bika nahi." /> : (
          <div className="mn-tablewrap"><table className="mn-table">
            <thead><tr><th>Product</th><th>Units</th><th>Returned</th><th>Revenue</th><th>Cost</th><th>Profit</th><th>Margin</th></tr></thead>
            <tbody>
              {list(a.byProduct).map((pr) => (
                <tr key={pr.name}>
                  <td>{pr.name}</td>
                  <td className="mn-num">{pr.units}</td>
                  <td className="mn-num" style={{ color: pr.returnedUnits > 0 ? COLORS.negative : COLORS.textFaint }}>{pr.returnedUnits || "—"}</td>
                  <td className="mn-num">{fmt(pr.revenue)}</td>
                  <td className="mn-num" style={{ color: COLORS.textDim }}>{fmt(pr.cost)}</td>
                  <td className="mn-num" style={{ color: pr.profit >= 0 ? COLORS.positive : COLORS.negative }}>{fmt(pr.profit)}</td>
                  <td className="mn-num" style={{ color: COLORS.textDim }}>{pr.margin}%</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>
    </div>
  );
}

// showProfit=false drops the money columns entirely — a staff-safe view
// of the same table. Not hidden with CSS: not rendered.
function BreakdownTable({ title, rows, keyLabel, hint, showProfit = true }) {
  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
      <SectionHeading title={title} />
      {(!rows || rows.length === 0) ? <EmptyRow text="Is period mein koi data nahi." /> : (
        <>
          <div className="mn-tablewrap"><table className="mn-table">
            <thead><tr><th>{keyLabel}</th><th>Orders</th><th>Delivered</th><th>Returned</th><th>Return rate</th><th>Revenue</th>{showProfit && <th>Profit</th>}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  <td>{r.key}</td>
                  <td className="mn-num">{r.orders}</td>
                  <td className="mn-num" style={{ color: COLORS.textDim }}>{r.delivered}</td>
                  <td className="mn-num" style={{ color: r.returned ? COLORS.negative : COLORS.textFaint }}>{r.returned}</td>
                  <td className="mn-num" style={{ color: r.returnRate > 20 ? COLORS.negative : COLORS.textDim }}>{r.returnRate}%</td>
                  <td className="mn-num">{fmt(r.revenue)}</td>
                  {showProfit && (
                    <td className="mn-num" style={{ color: r.profit >= 0 ? COLORS.positive : COLORS.negative }}>{fmt(r.profit)}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table></div>
          {hint && <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 10 }}>{hint}</div>}
        </>
      )}
    </div>
  );
}

// =====================================================================
// Monthly analysis sheet — "mahine ke baad khud hi ban jaye".
//
// The backend freezes a full sheet for every month (a Railway cron hits
// /reports/month-end/cron on the 1st). This screen lists those frozen
// months, can generate any month on demand, and exports to CSV / print.
// =====================================================================
function MonthlySheet({ notify }) {
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  // Profit ke saath / baghair. Off karne par cost, profit aur margin
  // chhup jate hain, taake sheet staff ko dikhayi ja sake.
  const [showProfit, setShowProfit] = useState(true);
  const [sheet, setSheet] = useState(null);
  const [saved, setSaved] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = (m) => {
    setLoading(true);
    getMonthlySheet(m)
      .then(setSheet)
      .catch((err) => notify(`Sheet failed: ${err.message}`))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(month); }, [month]);
  useEffect(() => { getSavedSheets().then(setSaved).catch(() => {}); }, [sheet]);

  const downloadCsv = () => {
    if (!sheet) return;
    const s = sheet.summary;
    const L = [];
    const push = (...cells) => L.push(cells.map((c) => String(c ?? "").replace(/,/g, " ")).join(","));

    push(`Munshi — Monthly Analysis — ${sheet.month}`);
    push("");
    push("PROFIT & LOSS", "Amount (Rs)");
    push("Revenue", s.revenue);
    push("Cost of goods sold", s.cogs);
    push("Gross profit", s.grossProfit);
    push("Delivery charges", s.deliveryCharges);
    push("Return charges", s.returnCharges);
    push("Refunds", s.refunds);
    push("Packaging", s.packaging);
    push("Cash handling", s.cashHandling);
    push("Ad spend", s.adSpend);
    push("Contribution profit", s.contributionProfit);
    push("Salaries", s.salaries);
    push("Affiliate commissions", s.commissions);
    push("Other expenses", s.otherExpenses);
    push("Tax", s.tax);
    push("NET PROFIT", s.netProfit);
    push("Net margin %", s.margin);
    push("");
    push("ORDERS", "Count");
    push("Total orders", s.orders);
    push("Delivered", s.deliveredOrders);
    push("Returned", s.returnedOrders);
    push("Return rate %", s.returnRate);
    push("Average order value", s.aov);
    push("");
    push("ROAS", "Value");
    push("Purchase ROAS", sheet.roas.purchase ?? "—");
    push("Post-delivery ROAS", sheet.roas.postDelivery ?? "—");
    push("CAC per delivered order", sheet.roas.cac ?? "—");
    push("Cash collected", sheet.roas.cashCollected);
    push("");
    push("CITY", "Orders", "Delivered", "Returned", "Return rate %", "Revenue", "Profit");
    sheet.byCity.forEach((c) => push(c.key, c.orders, c.delivered, c.returned, c.returnRate, c.revenue, c.profit));
    push("");
    push("COURIER", "Orders", "Delivered", "Returned", "Return rate %", "Revenue", "Profit");
    sheet.byCourier.forEach((c) => push(c.key, c.orders, c.delivered, c.returned, c.returnRate, c.revenue, c.profit));
    push("");
    push("SOLD BY", "Orders", "Revenue", "Profit");
    (sheet.bySeller || []).forEach((c) => push(c.key, c.orders, c.revenue, c.profit));
    push("");
    push("BILLED BY", "Orders", "Revenue", "Profit");
    sheet.byStaff.forEach((c) => push(c.key, c.orders, c.revenue, c.profit));
    push("");
    push("PRODUCT", "Units", "Returned units", "Revenue", "Cost", "Profit", "Margin %");
    sheet.byProduct.forEach((pr) => push(pr.name, pr.units, pr.returnedUnits, pr.revenue, pr.cost, pr.profit, pr.margin));
    push("");
    push("RETURN REASON", "Count");
    (sheet.returnReasons || []).forEach((r) => push(r.reason, r.count));
    push("");
    push("LOW STOCK ITEM", "SKU", "Quantity", "Reorder level");
    (sheet.stock?.lowStock || []).forEach((i) => push(i.name, i.sku, i.quantity, i.reorder));
    push("");
    push("Stock invested (at cost)", sheet.stock?.invested ?? 0);
    push("Stock retail value", sheet.stock?.retailValue ?? 0);

    const blob = new Blob([L.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `munshi-analysis-${sheet.month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading && !sheet) return <EmptyRow text="Sheet ban rahi hai..." />;
  if (!sheet) return <EmptyRow text="Sheet load nahi hui." />;
  if (!sheet.summary) return <EmptyRow text="Sheet adhoori aayi — server update karein, phir dobara khole." />;

  const s = sheet.summary;
  const roas = sheet.roas || {};
  const pending = sheet.pending || {};
  const dueOrders = (pending.customers && pending.customers.orders) || [];
  // Profit counts a sale the day it is billed. The cash may still be with
  // the customer, so the sheet shows both numbers side by side.
  const dueFromCustomers = (pending.customers && pending.customers.amount) || 0;
  const realisedProfit = Number(s.netProfit || 0) - Number(dueFromCustomers);
  const owedByUs = Number(pending.salaries || 0) + Number(pending.commissions || 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <input className="mn-input" style={{ width: 160 }} type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        {saved.length > 0 && (
          <select className="mn-input" style={{ width: 200 }} value="" onChange={(e) => e.target.value && setMonth(e.target.value)}>
            <option value="">Saved month-end sheets…</option>
            {saved.map((x) => <option key={x.month} value={x.month}>{x.month}</option>)}
          </select>
        )}
        <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
          <button className="mn-btn-ghost" onClick={() => window.print()}><Printer size={13} /> Print</button>
          <button className="mn-btn" onClick={downloadCsv}><FileText size={13} /> Download CSV</button>
        </div>
      </div>

      <div style={{ fontSize: 11.5, color: COLORS.textFaint }}>
        Har mahine ki 1 tareekh ko pichle mahine ki sheet khud save ho jati hai. Yahan koi bhi mahina dobara bana kar dekh sakte hain.
      </div>

      {/* Sheet do tarah se dekhi ja sakti hai: paise ke saath (profit,
          cost, margin) ya sirf kaam ke aankre. Staff ko sheet dikhani ho
          to profit chhupa dein. */}
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }} className="mn-noprint">
        <button className={showProfit ? "mn-btn" : "mn-btn-ghost"} style={{ fontSize: 12 }} onClick={() => setShowProfit(true)}>
          Profit ke saath
        </button>
        <button className={!showProfit ? "mn-btn" : "mn-btn-ghost"} style={{ fontSize: 12 }} onClick={() => setShowProfit(false)}>
          Profit ke baghair
        </button>
        <span style={{ fontSize: 11, color: COLORS.textFaint }}>
          {showProfit ? "Poori sheet — cost, profit aur margin samet." : "Sirf sale aur orders — cost aur profit chhupe hue."}
        </span>
      </div>

      {/* Baqaya — jo bill ho chuka lekin paisa abhi nahi aaya. */}
      <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
        <SectionHeading title={`Baqaya — ${sheet.month}`} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px,1fr))", gap: 12, marginBottom: 12 }}>
          <StatCard
            label="Customers se lena hai" value={fmt((pending.customers && pending.customers.amount) || 0)}
            sub={`${(pending.customers && pending.customers.count) || 0} bills`}
            tone={((pending.customers && pending.customers.amount) || 0) > 0 ? "negative" : undefined}
          />
          <StatCard label="Staff ki salary baqaya" value={fmt(pending.salaries || 0)} sub={`${pending.salaryPeople || 0} log`} />
          <StatCard label="Affiliate commission baqaya" value={fmt(pending.commissions || 0)} sub="Abhi tak pay nahi hui" />
        </div>
        {dueOrders.length === 0 ? (
          <EmptyRow text="Is mahine ka saara paisa aa chuka hai." />
        ) : (
          <div className="mn-tablewrap"><table className="mn-table">
            <thead><tr><th>Bill</th><th>Customer</th><th>Date</th><th>Total</th><th>Mila</th><th>Baqaya</th><th>Due date</th></tr></thead>
            <tbody>
              {dueOrders.map((o) => (
                <tr key={o.id}>
                  <td>{o.orderNo}</td>
                  <td>{o.customer}{o.phone ? <div style={{ fontSize: 10.5, color: COLORS.textFaint }}>{o.phone}</div> : null}</td>
                  <td style={{ color: COLORS.textFaint, fontSize: 12 }}>{String(o.date || "").slice(0, 10)}</td>
                  <td className="mn-num">{fmt(o.sell)}</td>
                  <td className="mn-num" style={{ color: COLORS.positive }}>{fmt(o.amountPaid)}</td>
                  <td className="mn-num" style={{ color: COLORS.negative, fontWeight: 600 }}>{fmt(o.due)}</td>
                  <td style={{ color: COLORS.textFaint, fontSize: 12 }}>{o.dueDate ? String(o.dueDate).slice(0, 10) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px,1fr))", gap: 12 }}>
        <StatCard label="Revenue" value={fmt(s.revenue)} sub={`${s.orders} orders`} />
        {showProfit && <StatCard label="Gross profit" value={fmt(s.grossProfit)} sub={`COGS ${fmt(s.cogs)}`} />}
        {showProfit && <StatCard label="Net profit (kaghaz par)" value={fmt(s.netProfit)} sub={`${s.margin}% margin`} tone={s.netProfit >= 0 ? "positive" : "negative"} />}
        {showProfit && (
          <StatCard
            label="Asli profit — baqaya nikal kar" value={fmt(realisedProfit)}
            sub={dueFromCustomers > 0 ? `${fmt(dueFromCustomers)} abhi customers ke paas` : "Saara paisa aa chuka"}
            tone={realisedProfit >= 0 ? "positive" : "negative"}
          />
        )}
        <StatCard label="Returns" value={`${s.returnedOrders}`} sub={`${s.returnRate}% · loss ${fmt(s.returnCharges + s.refunds)}`} tone={s.returnRate > 20 ? "negative" : undefined} />
        <StatCard label="Ad spend" value={fmt(s.adSpend)} sub={roas.postDelivery != null ? `${roas.postDelivery}x post-delivery ROAS` : "No ad spend logged"} />
        {showProfit && <StatCard label="Stock invested" value={fmt(sheet.stock?.invested || 0)} sub={`Retail ${fmt(sheet.stock?.retailValue || 0)}`} />}
      </div>

      <div className="mn-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        {showProfit ? (
        <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
          <SectionHeading title={`Profit & loss — ${sheet.month}`} />
          <RowLine label="Revenue" value={s.revenue} bold />
          <RowLine label="− Cost of goods" value={-s.cogs} negative />
          <RowLine label="= Gross profit" value={s.grossProfit} bold />
          <RowLine label="− Delivery + return + refunds" value={-(s.deliveryCharges + s.returnCharges + s.refunds)} negative />
          <RowLine label="− Packaging + cash handling" value={-(s.packaging + s.cashHandling)} negative />
          <RowLine label="− Ad spend" value={-s.adSpend} negative />
          <RowLine label="− Salaries + commissions + expenses" value={-(s.salaries + s.commissions + s.otherExpenses)} negative />
          {s.tax > 0 && <RowLine label="− Tax" value={-s.tax} negative />}
          <div style={{ borderTop: `1px solid ${COLORS.border}`, marginTop: 8, paddingTop: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15, fontWeight: 700, color: s.netProfit >= 0 ? COLORS.positive : COLORS.negative }}>
              <span>Net profit (kaghaz par)</span><span className="mn-num">{fmt(s.netProfit)}</span>
            </div>
          </div>

          {/* Kitabi profit aur haath ka paisa ek cheez nahi. Jo bill ho
              chuka lekin paisa nahi aaya, woh profit mein gina ja chuka
              hai — isay saaf nikal kar dikhana hi kaam ka hisaab hai. */}
          <div style={{ marginTop: 14, borderTop: `1px dashed ${COLORS.border}`, paddingTop: 10 }}>
            <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginBottom: 6 }}>
              Haath mein kitna aaya — baqaya nikal kar
            </div>
            <RowLine label="Net profit (kaghaz par)" value={s.netProfit} />
            <RowLine label="− Jo paisa abhi nahi aaya (customers)" value={-dueFromCustomers} negative />
            <div style={{ borderTop: `1px solid ${COLORS.border}`, marginTop: 8, paddingTop: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15, fontWeight: 700, color: realisedProfit >= 0 ? COLORS.positive : COLORS.negative }}>
                <span>Asli profit (paisa aane ke baad)</span>
                <span className="mn-num">{fmt(realisedProfit)}</span>
              </div>
            </div>
            {owedByUs > 0 && (
              <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 8 }}>
                Is ke ilawa {fmt(owedByUs)} humein dena hai (salary {fmt(pending.salaries || 0)} + commission {fmt(pending.commissions || 0)}) — yeh pehle hi upar kharch mein shamil hai.
              </div>
            )}
          </div>
        </div>
        ) : <div />}

        <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
          <SectionHeading title="Return reasons" />
          {(!sheet.returnReasons || sheet.returnReasons.length === 0) ? <EmptyRow text="Is mahine koi return nahi." /> : (
            sheet.returnReasons.map((r) => (
              <div key={r.reason} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "5px 0" }}>
                <span>{r.reason}</span><span className="mn-num" style={{ color: COLORS.accent }}>{r.count}</span>
              </div>
            ))
          )}
          <div style={{ marginTop: 14 }}>
            <SectionHeading title="Low stock" />
            {(!sheet.stock?.lowStock || sheet.stock.lowStock.length === 0) ? <EmptyRow text="Sab stock theek hai." /> : (
              sheet.stock.lowStock.slice(0, 8).map((i) => (
                <div key={i.sku || i.name} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "5px 0" }}>
                  <span>{i.name}</span>
                  <span className="mn-num" style={{ color: COLORS.negative }}>{i.quantity} / {i.reorder}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <BreakdownTable title="City-wise" rows={sheet.byCity} keyLabel="City" showProfit={showProfit} />
      <BreakdownTable title="Courier-wise" rows={sheet.byCourier} keyLabel="Courier" showProfit={showProfit} />
      <BreakdownTable title="Sold by — kis ke through" rows={sheet.bySeller} keyLabel="Sold by" showProfit={showProfit} />
      <BreakdownTable title="Staff-wise (billed by)" rows={sheet.byStaff} keyLabel="Billed by" showProfit={showProfit} />
    </div>
  );
}


// =====================================================================
// Maal wholesaler ko wapis.
//
// Faulty pieces, wrong article, unsold stock going back — none of it is
// a sale and none of it is a purchase. Without its own record the stock
// either sits on the books as goods the shop no longer has, or gets
// quietly deleted and then nobody can prove what went back or what the
// supplier still owes. Saving a return takes the stock off the shelf;
// deleting one puts it back.
// =====================================================================
function SupplierReturns({ suppliers, inventory, notify, role, reload }) {
  const [rows, setRows] = useState(null);
  const [creating, setCreating] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [q, setQ] = useState("");

  const load = () => {
    listSupplierReturns()
      .then(setRows)
      .catch((err) => notify(`Load failed: ${err.message}`));
  };
  useEffect(load, []);

  const del = async (r) => {
    try {
      await removeSupplierReturn(r.id);
      notify("Return hata diya — stock wapis stock mein aa gaya");
      load();
      reload && reload();
    } catch (err) {
      notify(`Delete failed: ${err.message}`);
    }
  };

  const markRefunded = async (r) => {
    try {
      await updateSupplierReturn(r.id, { status: "Refunded", refundAmount: r.total });
      notify("Refund mil gaya — record ho gaya");
      load();
    } catch (err) {
      notify(`Update failed: ${err.message}`);
    }
  };

  if (!rows) return <EmptyRow text="Load ho raha hai..." />;

  const filtered = rows.filter((r) =>
    `${r.ref_no || ""} ${r.supplier || ""} ${r.reason || ""}`.toLowerCase().includes(q.toLowerCase())
  );
  const pendingValue = rows
    .filter((r) => r.status !== "Refunded")
    .reduce((t, r) => t + Number(r.total || 0), 0);
  const returnedValue = rows.reduce((t, r) => t + Number(r.total || 0), 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px,1fr))", gap: 12 }}>
        <StatCard label="Wapis kiya hua maal" value={fmt(returnedValue)} sub={`${rows.length} returns`} />
        <StatCard
          label="Supplier se lena baqi" value={fmt(pendingValue)}
          sub="Refund ya credit abhi nahi mila"
          tone={pendingValue > 0 ? "negative" : "positive"}
        />
      </div>

      {creating && (
        <SupplierReturnForm
          suppliers={suppliers} inventory={inventory} notify={notify}
          onCancel={() => setCreating(false)}
          onSaved={(summary) => {
            setCreating(false);
            load();
            reload && reload();
            notify(summary ? `Stock update: ${summary}` : "Return save ho gaya");
          }}
        />
      )}

      {viewing && (
        <SupplierReturnDetail id={viewing} notify={notify} inventory={inventory} reload={reload} onClose={() => setViewing(null)} />
      )}

      <Panel
        title="Wholesaler ko wapis" addLabel="Maal wapis karein" onAdd={() => setCreating(true)}
        count={`${rows.length} returns`}
        extra={<SearchBox value={q} onChange={setQ} />}
      >
        {filtered.length === 0 ? (
          <EmptyRow text="Abhi tak koi maal wapis nahi kiya." />
        ) : (
          <div className="mn-tablewrap"><table className="mn-table">
            <thead><tr>
              <th></th><th>Ref</th><th>Supplier</th><th>Date</th><th>Pieces</th>
              <th>Value</th><th>Wajah</th><th>Status</th><th></th>
            </tr></thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div style={{ display: "flex", gap: 3 }}>
                      {(r.item_images || []).length === 0
                        ? <Thumb url={null} size={30} />
                        : (r.item_images || []).map((u, i) => <Thumb key={i} url={u} size={30} />)}
                    </div>
                  </td>
                  <td>{r.ref_no}</td>
                  <td>{r.supplier || "—"}</td>
                  <td style={{ color: COLORS.textFaint, fontSize: 12 }}>{String(r.date || "").slice(0, 10)}</td>
                  <td className="mn-num">{r.total_qty}</td>
                  <td className="mn-num">{fmt(r.total)}</td>
                  <td style={{ color: COLORS.textDim, fontSize: 12 }}>{r.reason || "—"}</td>
                  <td>
                    <Badge
                      text={r.status === "Refunded" ? "Refund mil gaya" : "Lena baqi"}
                      tone={r.status === "Refunded" ? "positive" : "accent"}
                    />
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                      <button className="mn-btn-ghost" style={{ fontSize: 11, padding: "4px 8px" }} onClick={() => setViewing(r.id)}>Items</button>
                      {r.status !== "Refunded" && (
                        <button className="mn-btn" style={{ fontSize: 11, padding: "4px 8px" }} onClick={() => markRefunded(r)}>
                          <Check size={11} /> Refund mila
                        </button>
                      )}
                      {canDelete(role) && <DeleteBtn onClick={() => del(r)} />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Panel>
    </div>
  );
}

function SupplierReturnDetail({ id, notify, onClose, inventory = [], reload }) {
  const [data, setData] = useState(null);
  const [pick, setPick] = useState({});
  const [busy, setBusy] = useState("");
  const load = () => getSupplierReturn(id).then(setData).catch((err) => notify(`Load failed: ${err.message}`));
  useEffect(() => { load(); }, [id]);

  if (!data) return <EmptyRow text="Load ho raha hai..." />;

  const fixStock = async (it) => {
    const invId = it.inventory_id || pick[it.id] || (inventory.find((x) => String(x.name).toLowerCase() === String(it.name).toLowerCase()) || {}).id;
    if (!invId) return notify("Pehle inventory ka item chunein");
    const inv = inventory.find((x) => x.id === invId);
    const sure = window.confirm(
      `${inv ? inv.name : it.name}: ${Number(it.qty)} pieces stock se kam karein?\n\n` +
      (it.stock_applied === null ? "Ye purani return hai: pehle inventory dekh lein ke stock pehle se kam to nahi ho chuka, warna do baar kam ho jayega." : "Is return se stock kam nahi hua tha.")
    );
    if (!sure) return;
    setBusy(it.id);
    try {
      await applyReturnStock(id, [{ id: it.id, inventoryId: invId }]);
      notify("Stock kam ho gaya");
      await load();
      reload && reload();
    } catch (err) { notify(err.message); } finally { setBusy(""); }
  };

  const totalQty = (data.items || []).reduce((t, i) => t + Number(i.qty || 0), 0);
  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <SectionHeading title={`${data.ref_no} — ${data.supplier || "Supplier"}`} />
        <button onClick={onClose} style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer" }}><X size={16} /></button>
      </div>
      <div className="mn-tablewrap"><table className="mn-table">
        <thead><tr><th></th><th>Item</th><th>SKU</th><th>Pieces</th><th>Rate</th><th>Value</th><th>Stock</th></tr></thead>
        <tbody>
          {(data.items || []).map((it) => {
            const applied = it.stock_applied === true;
            const unknown = it.stock_applied === null || it.stock_applied === undefined;
            return (
              <tr key={it.id}>
                <td><Thumb url={it.image_url} size={44} /></td>
                <td>{it.name}</td>
                <td style={{ color: COLORS.textDim }}>{it.sku || "—"}</td>
                <td className="mn-num">{Number(it.qty)}</td>
                <td className="mn-num">{fmt(it.unit_cost)}</td>
                <td className="mn-num">{fmt(Number(it.qty) * Number(it.unit_cost))}</td>
                <td style={{ fontSize: 12, minWidth: 190 }}>
                  {applied ? <span style={{ color: COLORS.positive }}>Stock kam hua ✓</span> : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      <span style={{ color: unknown ? COLORS.accent : COLORS.negative }}>
                        {unknown ? "Pata nahi (purani return)" : "Stock kam nahi hua!"}
                      </span>
                      {!it.inventory_id && (
                        <select className="mn-input" style={{ fontSize: 12 }} value={pick[it.id] || ""} onChange={(e) => setPick((m) => ({ ...m, [it.id]: e.target.value }))}>
                          <option value="">— inventory item chunein —</option>
                          {[...inventory].sort((x, y) => String(x.name).localeCompare(String(y.name))).map((x) => (
                            <option key={x.id} value={x.id}>{x.name}{x.sku ? ` (${x.sku})` : ""} — {x.quantity}</option>
                          ))}
                        </select>
                      )}
                      <button className="mn-btn-ghost" style={{ fontSize: 11, padding: "3px 8px" }} disabled={busy === it.id} onClick={() => fixStock(it)}>
                        {busy === it.id ? "..." : "Stock abhi kam karein"}
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table></div>
      {data.notes && <div style={{ fontSize: 12, color: COLORS.textFaint, marginTop: 10 }}>{data.notes}</div>}
      <BillAttach title="Wapsi ka bill" record={data} calcAmount={Number(data.total || 0)} calcQty={totalQty}
        amountLabel="Supplier ke bill / credit note par total (Rs)"
        save={(b) => saveSupplierReturnBill(id, b)} onSaved={() => load()} notify={notify} />
    </div>
  );
}

function SupplierReturnForm({ suppliers, inventory, notify, onCancel, onSaved }) {
  const [supplierId, setSupplierId] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [date, setDate] = useState(todayISO());
  const [reason, setReason] = useState("Kharab / faulty");
  const [notes, setNotes] = useState("");
  const [billImg, setBillImg] = useState(null);
  const [billAmt, setBillAmt] = useState("");
  const [billQtyVal, setBillQtyVal] = useState("");
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState([
    { key: genId(), inventoryId: "", name: "", sku: "", qty: 1, unitCost: 0, stock: null, image: null },
  ]);

  const setItem = (key, patch) => setItems((l) => l.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  const addRow = () => setItems((l) => [...l, { key: genId(), inventoryId: "", name: "", sku: "", qty: 1, unitCost: 0, stock: null, image: null }]);
  const removeRow = (key) => setItems((l) => (l.length > 1 ? l.filter((it) => it.key !== key) : l));

  const pick = (key, id) => {
    const inv = inventory.find((x) => x.id === id);
    setItem(key, inv
      ? {
          inventoryId: id, name: inv.name, sku: inv.sku || "",
          unitCost: Number(inv.cost) || 0, stock: Number(inv.quantity) || 0,
          image: inv.image || inv.imageUrl || null,
          // Sending the whole lot back is the common case, and leaving
          // this at 1 meant three of four pieces quietly stayed on the
          // books. The number is still editable for a partial return.
          qty: Number(inv.quantity) || 1,
        }
      : { inventoryId: "", name: "", sku: "", stock: null, image: null });
  };

  const totalQty = items.reduce((t, it) => t + (Number(it.qty) || 0), 0);
  const totalValue = items.reduce((t, it) => t + (Number(it.qty) || 0) * (Number(it.unitCost) || 0), 0);
  // Sending back more than the shelf holds means the count is already
  // wrong — better caught here than after the stock goes negative.
  const overReturned = items.filter((it) => it.stock !== null && Number(it.qty) > it.stock);

  const save = async () => {
    const clean = items.filter((it) => String(it.name).trim() && Number(it.qty) > 0);
    if (clean.length === 0) return notify("Kam az kam ek item chunein");
    if (!supplierId && !supplierName.trim()) return notify("Supplier chunein ya naam likhein");
    if (overReturned.length > 0) return notify(`${overReturned[0].name}: itna stock maujood nahi`);
    setSaving(true);
    try {
      await createSupplierReturn({
        supplierId: supplierId || null, supplierName: supplierName || null,
        date, reason, notes,
        bill_image: billImg || undefined,
        bill_amount: billAmt === "" ? undefined : Number(billAmt) || 0,
        bill_qty: billQtyVal === "" ? undefined : Number(billQtyVal) || 0,
        items: clean.map((it) => ({
          inventoryId: it.inventoryId || null, name: it.name, sku: it.sku,
          qty: Number(it.qty), unitCost: Number(it.unitCost) || 0,
        })),
      });
      // Name the stock change, so nobody has to go and check whether it
      // happened.
      onSaved(clean
        .filter((it) => it.stock !== null)
        .map((it) => `${it.name}: ${it.stock} → ${Math.max(0, it.stock - (Number(it.qty) || 0))}`)
        .join(", "));
    } catch (err) {
      notify(`Save failed: ${err.message}`);
    } finally { setSaving(false); }
  };

  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
      <SectionHeading title="Maal wholesaler ko wapis" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px,1fr))", gap: 10, marginBottom: 14 }}>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Supplier</label>
          <select className="mn-input" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
            <option value="">— list mein nahi —</option>
            {(suppliers || []).map((sp) => <option key={sp.id} value={sp.id}>{sp.name}</option>)}
          </select>
        </div>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Ya naam likhein</label>
          <input className="mn-input" value={supplierName} onChange={(e) => setSupplierName(e.target.value)} disabled={Boolean(supplierId)} placeholder="Wholesaler ka naam" />
        </div>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Date</label>
          <input className="mn-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Wajah</label>
          <select className="mn-input" value={reason} onChange={(e) => setReason(e.target.value)}>
            {["Kharab / faulty", "Ghalat article aaya", "Size ghalat", "Bika nahi", "Zyada aa gaya", "Aur wajah"].map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="mn-tablewrap"><table className="mn-table">
        <thead><tr><th>Item</th><th>Abhi stock</th><th>Kitne wapis</th><th>Baad mein bachega</th><th>Kharid rate</th><th>Value</th><th></th></tr></thead>
        <tbody>
          {items.map((it) => {
            const over = it.stock !== null && Number(it.qty) > it.stock;
            return (
              <tr key={it.key}>
                <td style={{ minWidth: 220 }}>
                  <ProductPicker items={inventory || []} value={it.inventoryId} onPick={(inv) => pick(it.key, inv.id)} />
                </td>
                <td className="mn-num" style={{ color: COLORS.textFaint }}>{it.stock === null ? "—" : it.stock}</td>
                <td>
                  <input
                    className="mn-input" type="number" style={{ width: 80, borderColor: over ? COLORS.negative : undefined }}
                    value={it.qty} onChange={(e) => setItem(it.key, { qty: e.target.value })}
                  />
                </td>
                {/* What the shelf will hold after saving. Without this the
                    difference between "sab wapis" and "ek wapis" is
                    invisible until someone looks at inventory later. */}
                <td className="mn-num" style={{ fontWeight: 600, color: it.stock === null ? COLORS.textFaint : (Math.max(0, it.stock - (Number(it.qty) || 0)) === 0 ? COLORS.positive : COLORS.accent) }}>
                  {it.stock === null ? "—" : Math.max(0, it.stock - (Number(it.qty) || 0))}
                </td>
                <td><input className="mn-input" type="number" style={{ width: 90 }} value={it.unitCost} onChange={(e) => setItem(it.key, { unitCost: e.target.value })} /></td>
                <td className="mn-num">{fmt((Number(it.qty) || 0) * (Number(it.unitCost) || 0))}</td>
                <td><button onClick={() => removeRow(it.key)} style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer" }}><X size={14} /></button></td>
              </tr>
            );
          })}
        </tbody>
      </table></div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, flexWrap: "wrap", gap: 8 }}>
        <button className="mn-btn-ghost" onClick={addRow}><Plus size={13} /> Add row</button>
        <div style={{ fontSize: 14, fontWeight: 700 }}>{totalQty} pcs · <span className="mn-num">{fmt(totalValue)}</span></div>
      </div>

      {overReturned.length > 0 && (
        <div style={{ fontSize: 12, color: COLORS.negative, marginTop: 8 }}>
          Itna stock maujood nahi: {overReturned.map((x) => x.name).join(", ")}
        </div>
      )}

      <div style={{ marginTop: 12 }}>
        <input className="mn-input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)" />
      </div>
      <div style={{ marginTop: 12, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Bill / credit note ki tasveer (optional)</label>
          <input type="file" accept="image/*" style={{ fontSize: 11, color: COLORS.textFaint }} onChange={(e) => readBillImage(e.target.files && e.target.files[0], setBillImg)} />
          {billImg && <img src={billImg} alt="Bill" style={{ width: 80, display: "block", marginTop: 6, borderRadius: 6, border: `1px solid ${COLORS.border}` }} />}
        </div>
        <input className="mn-input" type="number" style={{ width: 150 }} value={billAmt} onChange={(e) => setBillAmt(e.target.value)} placeholder="Bill par total Rs" />
        <input className="mn-input" type="number" style={{ width: 130 }} value={billQtyVal} onChange={(e) => setBillQtyVal(e.target.value)} placeholder="Bill par pieces" />
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
        <button className="mn-btn" onClick={save} disabled={saving}>{saving ? "Save ho raha hai..." : "Return save karein"}</button>
        <button className="mn-btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
      <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 8 }}>
        Save karte hi yeh maal stock se nikal jayega. Ghalti ho to return delete karne par stock wapis aa jata hai.
      </div>
    </div>
  );
}

// =====================================================================
// Ad spend — manual replacement for Financify's Meta/Google auto-sync.
// One row per channel per day is enough to make ROAS and CAC real.
// =====================================================================
function AdSpend({ rows, update, notify, role }) {
  const [adding, setAdding] = useState(false);
  const isOwner = role === "owner";

  const fields = [
    { key: "date", label: "Date", type: "date", default: todayISO() },
    { key: "channel", label: "Channel", type: "select", options: ["Facebook", "Instagram", "Google", "TikTok", "WhatsApp", "Influencer", "Other"] },
    { key: "campaign", label: "Campaign (optional)" },
    { key: "amount", label: "Amount spent (Rs)", type: "number", default: 0 },
    { key: "notes", label: "Notes (optional)" },
  ];

  const total = rows.reduce((t, r) => t + Number(r.amount || 0), 0);
  const thisMonth = rows
    .filter((r) => String(r.date || "").slice(0, 7) === todayISO().slice(0, 7))
    .reduce((t, r) => t + Number(r.amount || 0), 0);

  const byChannel = useMemo(() => {
    const map = {};
    rows.forEach((r) => { map[r.channel || "Other"] = (map[r.channel || "Other"] || 0) + Number(r.amount || 0); });
    return Object.entries(map).map(([channel, amount]) => ({ channel, amount })).sort((a, b) => b.amount - a.amount);
  }, [rows]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px,1fr))", gap: 12 }}>
        <StatCard label="This month's ad spend" value={fmt(thisMonth)} sub="Profit tracker mein use hota hai" />
        <StatCard label="All-time ad spend" value={fmt(total)} sub={`${rows.length} entries`} />
        <StatCard label="Top channel" value={byChannel[0]?.channel || "—"} sub={byChannel[0] ? fmt(byChannel[0].amount) : "Abhi kuch add nahi hua"} />
      </div>

      <Panel title="Ad spend" addLabel="Add spend" onAdd={() => setAdding(true)} count={`${rows.length} entries`}>
        {adding && (
          <AddForm
            title="New ad spend" fields={fields} onCancel={() => setAdding(false)}
            onSave={(v) => {
              update((list) => [...list, { id: genId(), ...v, amount: Number(v.amount || 0) }]);
              setAdding(false);
              notify("Ad spend added");
            }}
          />
        )}
        {rows.length === 0 ? <EmptyRow text="Ad spend add karein taake asli ROAS pata chale." /> : (
          <div className="mn-tablewrap"><table className="mn-table">
            <thead><tr><th>Date</th><th>Channel</th><th>Campaign</th><th>Amount</th><th>Notes</th>{canDelete(role) && <th></th>}</tr></thead>
            <tbody>
              {[...rows].sort((a, b) => String(b.date).localeCompare(String(a.date))).map((r) => (
                <tr key={r.id}>
                  <td style={{ color: COLORS.textDim }}>{String(r.date || "").slice(0, 10)}</td>
                  <td><Badge text={r.channel || "Other"} tone="info" /></td>
                  <td style={{ color: COLORS.textDim }}>{r.campaign || "—"}</td>
                  <td className="mn-num">{fmt(r.amount)}</td>
                  <td style={{ color: COLORS.textFaint, fontSize: 12 }}>{r.notes || "—"}</td>
                  {canDelete(role) && <td><DeleteBtn onClick={() => update((list) => list.filter((x) => x.id !== r.id))} /></td>}
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Panel>
    </div>
  );
}

// =====================================================================
// Cost settings — the defaults that make profit maths correct without
// typing the same numbers on every order. Owner only; every change is
// written to the change history.
// =====================================================================
function CostSettings({ settings, onSaved, notify }) {
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);
  useEffect(() => { setForm(settings); }, [settings]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    setSaving(true);
    try {
      const res = await saveSettings({
        default_delivery_charge: Number(form.default_delivery_charge) || 0,
        default_return_charge: Number(form.default_return_charge) || 0,
        cash_handling_pct: Number(form.cash_handling_pct) || 0,
        tax_pct: Number(form.tax_pct) || 0,
        packaging_cost: Number(form.packaging_cost) || 0,
      });
      onSaved(res);
      notify("Settings saved");
    } catch (err) {
      notify(`Save failed: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const rows = [
    { key: "default_delivery_charge", label: "Default delivery charge (Rs)", hint: "Courier har parcel par jo leta hai. Naye order mein khud bhar jayega." },
    { key: "default_return_charge", label: "Default return charge (Rs)", hint: "Return aane par courier ka charge." },
    { key: "packaging_cost", label: "Packaging cost per order (Rs)", hint: "Box, tape, flyer — har order par." },
    { key: "cash_handling_pct", label: "COD cash handling (%)", hint: "Courier COD collection par jo % kaat'ta hai." },
    { key: "tax_pct", label: "Tax on revenue (%)", hint: "0 rakhein agar apply nahi hota." },
  ];

  return (
    <div style={{ maxWidth: 640, display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
        <SectionHeading title="Cost settings" />
        <div style={{ fontSize: 12, color: COLORS.textFaint, marginBottom: 16 }}>
          Ye numbers Profit tracker aur monthly sheet mein asli munafa nikalne ke liye use hote hain.
        </div>
        {rows.map((r) => (
          <div key={r.key} style={{ marginBottom: 14 }}>
            <label style={{ fontSize: 12, color: COLORS.textDim, display: "block", marginBottom: 4 }}>{r.label}</label>
            <input className="mn-input" type="number" value={form[r.key] ?? 0} onChange={(e) => set(r.key, e.target.value)} />
            <div style={{ fontSize: 11, color: COLORS.textFaint, marginTop: 4 }}>{r.hint}</div>
          </div>
        ))}
        <button className="mn-btn" onClick={save} disabled={saving}>{saving ? "Saving..." : "Save settings"}</button>
      </div>

      <BackupPanel notify={notify} />
      <IntegrationsPanel notify={notify} />
    </div>
  );
}

// Integration status + the manual triggers, so nothing has to be tested
// by waiting for a cron job to fire.
function IntegrationsPanel({ notify }) {
  const [health, setHealth] = useState(null);
  const [busy, setBusy] = useState("");

  useEffect(() => { whatsappHealth().then(setHealth).catch(() => setHealth({ configured: false })); }, []);

  const run = async (key, fn, label) => {
    setBusy(key);
    try {
      const res = await fn();
      if (res?.skipped) notify(res.reason || "Skipped");
      else if (key === "stock") notify(`${res.pushed} item website par update huye${res.failed?.length ? `, ${res.failed.length} fail` : ""}`);
      else notify(`${label} ho gaya`);
    } catch (err) {
      notify(`${label} failed: ${err.message}`);
    } finally { setBusy(""); }
  };

  const Row = ({ label, ok, hint }) => (
    <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, padding: "5px 0" }}>
      <span style={{ width: 8, height: 8, borderRadius: 4, background: ok ? COLORS.positive : COLORS.negative, flexShrink: 0 }} />
      <span style={{ flex: 1 }}>{label}</span>
      <span style={{ color: COLORS.textFaint, fontSize: 11.5 }}>{ok ? "Ready" : hint}</span>
    </div>
  );

  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
      <SectionHeading title="Integrations" />
      <Row label="WhatsApp Cloud API" ok={Boolean(health?.configured)} hint="WHATSAPP_TOKEN / WHATSAPP_PHONE_ID set karein" />
      <Row label="Daily digest number" ok={Boolean(health?.ownerNumberSet)} hint="OWNER_WHATSAPP set karein" />
      <Row label="Webhook verify token" ok={Boolean(health?.webhookVerifyTokenSet)} hint="WHATSAPP_VERIFY_TOKEN set karein" />

      <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
        <button className="mn-btn-ghost" disabled={busy === "stock"} onClick={() => run("stock", pushStockToWebsite, "Stock push")}>
          <RefreshCw size={13} className={busy === "stock" ? "mn-spin" : ""} /> Stock website par bhejein
        </button>
        <button className="mn-btn-ghost" disabled={busy === "digest"} onClick={() => run("digest", sendDigestNow, "Digest")}>
          <MessageCircle size={13} /> Digest abhi bhejein
        </button>
      </div>
      <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 10 }}>
        Stock push khud bhi chalta hai — jab bhi kisi item ki quantity badalti hai (POS sale, return, PO receive) website ka stock update ho jata hai. Ye button sirf sab kuch dobara sync karne ke liye hai.
      </div>
    </div>
  );
}

// =====================================================================
// Suppliers & purchase orders.
//
// Receiving a PO is what actually raises stock and sets the real cost
// (weighted average against existing stock), so "Real cost" stops being
// a number somebody types from memory.
// =====================================================================
function Suppliers({ suppliers, update, notify, role }) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const isOwner = role === "owner";
  const editingItem = suppliers.find((x) => x.id === editingId);

  const fields = [
    { key: "name", label: "Supplier name", required: true },
    { key: "contactPerson", label: "Contact person" },
    { key: "phone", label: "Phone" },
    { key: "city", label: "City" },
    { key: "notes", label: "Notes" },
  ];

  return (
    <Panel title="Suppliers" addLabel="Add supplier" onAdd={() => setAdding(true)} count={`${suppliers.length} suppliers`}>
      {adding && (
        <AddForm title="New supplier" fields={fields} onCancel={() => setAdding(false)}
          onSave={(v) => { update((list) => [...list, { id: genId(), ...v }]); setAdding(false); notify("Supplier added"); }} />
      )}
      {editingItem && (
        <AddForm title={`Edit — ${editingItem.name}`} fields={fields} initialValues={editingItem} onCancel={() => setEditingId(null)}
          onSave={(v) => { update((list) => list.map((x) => (x.id === editingId ? { ...x, ...v } : x))); setEditingId(null); notify("Supplier updated"); }} />
      )}
      {suppliers.length === 0 ? <EmptyRow text="Koi supplier add nahi hua." /> : (
        <div className="mn-tablewrap"><table className="mn-table">
          <thead><tr><th>Supplier</th><th>Contact</th><th>Phone</th><th>City</th><th>Notes</th><th></th></tr></thead>
          <tbody>
            {suppliers.map((sp) => (
              <tr key={sp.id}>
                <td>{sp.name}</td>
                <td style={{ color: COLORS.textDim }}>{sp.contactPerson || "—"}</td>
                <td style={{ color: COLORS.textDim }}>{sp.phone || "—"}</td>
                <td style={{ color: COLORS.textDim }}>{sp.city || "—"}</td>
                <td style={{ color: COLORS.textFaint, fontSize: 12 }}>{sp.notes || "—"}</td>
                <td style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                  <button onClick={() => setEditingId(sp.id)} style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer", padding: 2 }}><Pencil size={14} /></button>
                  {canDelete(role) && <DeleteBtn onClick={() => update((list) => list.filter((x) => x.id !== sp.id))} />}
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </Panel>
  );
}

function Purchases({ suppliers, inventory, notify, role, reload }) {
  const [rows, setRows] = useState(null);
  const [creating, setCreating] = useState(false);
  const [detail, setDetail] = useState(null);
  const isOwner = role === "owner";

  const load = () => listPurchases().then(setRows).catch((err) => notify(`Purchases load failed: ${err.message}`));
  useEffect(() => { load(); }, []);

  const receive = async (po) => {
    if (!window.confirm(`${po.po_no} receive karein? Stock barh jayega aur cost update ho jayegi. Ye wapas nahi hota.`)) return;
    try {
      const res = await receivePurchase(po.id);
      const summary = (res.applied || []).map((a) => `${a.name} +${a.added}`).join(", ");
      notify(summary ? `Received — ${summary}` : "Received");
      load();
      reload && reload();
    } catch (err) { notify(`Receive failed: ${err.message}`); }
  };

  if (!rows) return <EmptyRow text="Purchase orders load ho rahe hain..." />;

  const pendingValue = rows.filter((r) => r.status !== "Received" && r.status !== "Cancelled").reduce((t, r) => t + Number(r.total || 0), 0);
  const unpaid = rows.reduce((t, r) => t + Math.max(0, Number(r.total || 0) - Number(r.amount_paid || 0)), 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px,1fr))", gap: 12 }}>
        <StatCard label="Purchase orders" value={rows.length} sub={`${rows.filter((r) => r.status === "Received").length} received`} />
        <StatCard label="Raste mein stock" value={fmt(pendingValue)} sub="Ordered but not received" />
        <StatCard label="Suppliers ko dena hai" value={fmt(unpaid)} tone={unpaid > 0 ? "negative" : undefined} sub="Total minus paid" />
      </div>

      {creating && (
        <PurchaseForm
          suppliers={suppliers} inventory={inventory}
          onCancel={() => setCreating(false)}
          onSaved={() => { setCreating(false); notify("Purchase order banaya gaya"); load(); }}
          notify={notify}
        />
      )}

      {detail && <PurchaseDetail id={detail} onClose={() => setDetail(null)} notify={notify} />}

      <Panel title="Purchase orders" addLabel="New PO" onAdd={() => setCreating(true)} count={`${rows.length} orders`}>
        {rows.length === 0 ? <EmptyRow text="Koi purchase order nahi. Stock aane par PO banayein — cost khud set ho jayegi." /> : (
          <div className="mn-tablewrap"><table className="mn-table">
            <thead><tr><th>PO No</th><th>Supplier</th><th>Date</th><th>Items</th><th>Total</th><th>Paid</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {rows.map((po) => (
                <tr key={po.id}>
                  <td>{po.po_no}</td>
                  <td style={{ color: COLORS.textDim }}>{po.supplier_name || "—"}</td>
                  <td style={{ color: COLORS.textFaint, fontSize: 12 }}>{String(po.date).slice(0, 10)}</td>
                  <td className="mn-num">{po.item_count}</td>
                  <td className="mn-num">{fmt(po.total)}</td>
                  <td className="mn-num" style={{ color: Number(po.amount_paid) >= Number(po.total) ? COLORS.positive : COLORS.negative }}>{fmt(po.amount_paid)}</td>
                  <td><Badge text={po.status} tone={po.status === "Received" ? "positive" : po.status === "Cancelled" ? "negative" : "accent"} /></td>
                  <td>
                    <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                      <button className="mn-btn-ghost" style={{ fontSize: 11, padding: "4px 8px" }} onClick={() => setDetail(po.id)}>Items</button>
                      {po.status !== "Received" && po.status !== "Cancelled" && (
                        <button className="mn-btn" style={{ fontSize: 11, padding: "4px 8px" }} onClick={() => receive(po)}>
                          <Check size={11} /> Receive
                        </button>
                      )}
                      {canDelete(role) && <DeleteBtn onClick={async () => { await removePurchase(po.id); load(); }} />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Panel>
    </div>
  );
}

function PurchaseForm({ suppliers, inventory, onCancel, onSaved, notify }) {
  const [poNo, setPoNo] = useState("PO-" + Math.floor(1000 + Math.random() * 9000));
  const [supplierId, setSupplierId] = useState("");
  const [date, setDate] = useState(todayISO());
  const [amountPaid, setAmountPaid] = useState(0);
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState([{ key: genId(), inventory_id: "", name: "", sku: "", qty: 1, unit_cost: 0 }]);
  const [saving, setSaving] = useState(false);

  const setItem = (key, patch) => setItems((list) => list.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  const addRow = () => setItems((l) => [...l, { key: genId(), inventory_id: "", name: "", sku: "", qty: 1, unit_cost: 0 }]);
  const removeRow = (key) => setItems((l) => (l.length > 1 ? l.filter((it) => it.key !== key) : l));

  // Picking an existing item fills name/SKU/last cost; leaving it on
  // "New item" lets you type a product that isn't in inventory yet —
  // receiving the PO will create it.
  const pickInventory = (key, id) => {
    const inv = inventory.find((x) => x.id === id);
    setItem(key, inv
      // The photo travels with the row so the person placing the order
      // can see what they are buying, not just a name they typed.
      ? { inventory_id: id, name: inv.name, sku: inv.sku || "", unit_cost: Number(inv.cost) || 0, image: inv.image || inv.imageUrl || null }
      : { inventory_id: "", name: "", sku: "", image: null });
  };

  const total = items.reduce((t, it) => t + (Number(it.qty) || 0) * (Number(it.unit_cost) || 0), 0);

  const save = async () => {
    const clean = items.filter((it) => String(it.name).trim() && Number(it.qty) > 0);
    if (clean.length === 0) return notify("Kam az kam ek item add karein");
    setSaving(true);
    try {
      await createPurchase({
        po_no: poNo, supplier_id: supplierId || null, date, notes,
        amount_paid: Number(amountPaid) || 0,
        items: clean.map((it) => ({
          inventory_id: it.inventory_id || null, name: it.name, sku: it.sku,
          qty: Number(it.qty), unit_cost: Number(it.unit_cost),
        })),
      });
      onSaved();
    } catch (err) {
      notify(`Save failed: ${err.message}`);
    } finally { setSaving(false); }
  };

  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
      <SectionHeading title="New purchase order" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px,1fr))", gap: 10, marginBottom: 14 }}>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>PO number</label>
          <input className="mn-input" value={poNo} onChange={(e) => setPoNo(e.target.value)} />
        </div>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Supplier</label>
          <select className="mn-input" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
            <option value="">— select —</option>
            {suppliers.map((sp) => <option key={sp.id} value={sp.id}>{sp.name}</option>)}
          </select>
        </div>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Date</label>
          <input className="mn-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Supplier ko diya (Rs)</label>
          <input className="mn-input" type="number" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} />
        </div>
      </div>

      <div className="mn-tablewrap"><table className="mn-table">
        <thead><tr><th>Item</th><th>Name</th><th>SKU</th><th>Qty</th><th>Unit cost</th><th>Line total</th><th></th></tr></thead>
        <tbody>
          {items.map((it) => (
            <tr key={it.key}>
              <td style={{ minWidth: 220 }}>
                <ProductPicker
                  items={inventory} value={it.inventory_id}
                  placeholder="+ Naya item (naam neeche likhein)"
                  onPick={(inv) => pickInventory(it.key, inv.id)}
                />
              </td>
              <td><input className="mn-input" value={it.name} onChange={(e) => setItem(it.key, { name: e.target.value })} placeholder="Item name" /></td>
              <td><input className="mn-input" style={{ width: 100 }} value={it.sku} onChange={(e) => setItem(it.key, { sku: e.target.value })} /></td>
              <td><input className="mn-input" style={{ width: 70 }} type="number" value={it.qty} onChange={(e) => setItem(it.key, { qty: e.target.value })} /></td>
              <td><input className="mn-input" style={{ width: 90 }} type="number" value={it.unit_cost} onChange={(e) => setItem(it.key, { unit_cost: e.target.value })} /></td>
              <td className="mn-num">{fmt((Number(it.qty) || 0) * (Number(it.unit_cost) || 0))}</td>
              <td><button onClick={() => removeRow(it.key)} style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer" }}><X size={14} /></button></td>
            </tr>
          ))}
        </tbody>
      </table></div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
        <button className="mn-btn-ghost" onClick={addRow}><Plus size={13} /> Add row</button>
        <div style={{ fontSize: 15, fontWeight: 700 }}>Total: <span className="mn-num">{fmt(total)}</span></div>
      </div>

      <div style={{ marginTop: 12 }}>
        <input className="mn-input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)" />
      </div>
      <div style={{ marginTop: 14, display: "flex", gap: 8 }}>
        <button className="mn-btn" onClick={save} disabled={saving}>{saving ? "Saving..." : "Save PO"}</button>
        <button className="mn-btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
      <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 10 }}>
        PO save karne se stock nahi barhta. Jab maal pahunch jaye tab <b style={{ color: COLORS.textDim }}>Receive</b> dabayein — tab quantity add hogi aur cost weighted average se update hogi.
      </div>
    </div>
  );
}

function PurchaseDetail({ id, onClose, notify }) {
  const [po, setPo] = useState(null);
  useEffect(() => { getPurchase(id).then(setPo).catch((err) => notify(`Load failed: ${err.message}`)); }, [id]);
  if (!po) return null;
  return (
    <div style={{ background: COLORS.surface2, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
        <span style={{ fontSize: 13.5, fontWeight: 600 }}>{po.po_no} — {po.supplier_name || "No supplier"}</span>
        <button onClick={onClose} style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer" }}><X size={16} /></button>
      </div>
      <div className="mn-tablewrap"><table className="mn-table">
        <thead><tr><th></th><th>Item</th><th>SKU</th><th>Qty</th><th>Unit cost</th><th>Total</th></tr></thead>
        <tbody>
          {po.items.map((it) => (
            <tr key={it.id}>
              <td><Thumb url={it.image_url} size={44} /></td>
              <td>{it.name}</td>
              <td style={{ color: COLORS.textDim }}>{it.sku || "—"}</td>
              <td className="mn-num">{Number(it.qty)}</td>
              <td className="mn-num">{fmt(it.unit_cost)}</td>
              <td className="mn-num">{fmt(Number(it.qty) * Number(it.unit_cost))}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
      {po.notes && <div style={{ fontSize: 12, color: COLORS.textFaint, marginTop: 10 }}>{po.notes}</div>}
      <PurchaseBill po={po} notify={notify} onSaved={(next) => setPo((p) => ({ ...p, ...next }))} />
    </div>
  );
}

// The wholesaler's own bill, attached to the purchase order.
//
// Paper bills get lost, and when they do there is no way to check what
// was actually charged. The photo lives with the order, and the amount
// written on it is compared against the total the app worked out from
// the lines — a mismatch is where money quietly leaks.
// Shrinks a photo of a paper bill so it stays readable but small.
function readBillImage(file, done) {
  if (!file) return;
  const img = new Image();
  const reader = new FileReader();
  reader.onload = (e) => {
    img.onload = () => {
      const scale = Math.min(1, 1400 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      done(canvas.toDataURL("image/jpeg", 0.75));
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

// The supplier's paper bill: photo, what it says in total (Rs and pieces),
// checked against what was entered in the app so a missed or extra item
// shows up straight away.
function BillAttach({ title, record, calcAmount, calcQty, save, onSaved, notify, amountLabel }) {
  const [amount, setAmount] = useState(record.bill_amount ?? "");
  const [qty, setQty] = useState(record.bill_qty ?? "");
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);

  const statedAmount = amount === "" || amount === null ? null : Number(amount) || 0;
  const statedQty = qty === "" || qty === null ? null : Number(qty) || 0;
  const gap = statedAmount === null ? null : Math.round((statedAmount - calcAmount) * 100) / 100;
  const qtyGap = statedQty === null ? null : statedQty - calcQty;

  const doSave = async () => {
    setSaving(true);
    try {
      const next = await save({
        billImage: preview === null ? undefined : preview,
        billAmount: amount === "" ? undefined : Number(amount) || 0,
        billQty: qty === "" ? undefined : Number(qty) || 0,
      });
      setPreview(null);
      onSaved && onSaved(next);
      notify("Bill save ho gaya");
    } catch (err) {
      notify(`Bill save nahi hua: ${err.message}`);
    } finally { setSaving(false); }
  };

  const shown = preview || (record.bill_image_url ? `${API_BASE_URL}${record.bill_image_url}` : null);
  const warn = { display: "flex", justifyContent: "space-between", fontSize: 13.5, fontWeight: 700, color: COLORS.negative, paddingTop: 6 };

  return (
    <div style={{ marginTop: 14, borderTop: `1px solid ${COLORS.border}`, paddingTop: 14 }}>
      <SectionHeading title={title} />
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div>
          {shown ? (
            <a href={shown} target="_blank" rel="noreferrer">
              <img src={shown} alt="Bill" style={{ width: 150, borderRadius: 8, border: `1px solid ${COLORS.border}`, display: "block" }} />
            </a>
          ) : (
            <div style={{ width: 150, height: 110, borderRadius: 8, border: `1px dashed ${COLORS.border}`, display: "flex", alignItems: "center", justifyContent: "center", color: COLORS.textFaint, fontSize: 11 }}>
              Bill ki tasveer nahi
            </div>
          )}
          <input type="file" accept="image/*" style={{ marginTop: 8, fontSize: 11, color: COLORS.textFaint, maxWidth: 150 }}
            onChange={(e) => readBillImage(e.target.files && e.target.files[0], setPreview)} />
        </div>

        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <div>
              <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>{amountLabel || "Bill par likha total (Rs)"}</label>
              <input className="mn-input" type="number" style={{ width: 150 }} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
            </div>
            <div>
              <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Bill par kul pieces</label>
              <input className="mn-input" type="number" style={{ width: 120 }} value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" />
            </div>
          </div>
          <div style={{ marginTop: 10 }}>
            <RowLine label="App ka hisaab (items se)" value={calcAmount} />
            {statedAmount !== null && <RowLine label="Bill par likha hua" value={statedAmount} />}
            {gap !== null && gap !== 0 && (
              <div style={warn}><span>{gap > 0 ? "Bill zyada hai" : "Bill kam hai"}</span><span className="mn-num">{fmt(Math.abs(gap))}</span></div>
            )}
            {gap === 0 && <div style={{ fontSize: 12, color: COLORS.positive, paddingTop: 6 }}>Rupay ka hisaab barabar hai.</div>}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, paddingTop: 8 }}>
              <span>Pieces (app mein)</span><span className="mn-num">{calcQty}</span>
            </div>
            {qtyGap !== null && qtyGap !== 0 && (
              <div style={warn}>
                <span>{qtyGap > 0 ? `Bill ke hisaab se ${qtyGap} pieces app mein add nahi hue` : `App mein ${Math.abs(qtyGap)} pieces bill se zyada hain`}</span>
              </div>
            )}
            {qtyGap === 0 && <div style={{ fontSize: 12, color: COLORS.positive, paddingTop: 6 }}>Pieces barabar hain, kuch miss nahi hua.</div>}
          </div>
          <button className="mn-btn" style={{ marginTop: 10 }} onClick={doSave} disabled={saving}>
            {saving ? "Save ho raha hai..." : "Bill save karein"}
          </button>
        </div>
      </div>
    </div>
  );
}

function PurchaseBill({ po, notify, onSaved }) {
  const qty = (po.items || []).reduce((t, i) => t + Number(i.qty || 0), 0) || Number(po.total_qty || 0);
  return (
    <BillAttach title="Supplier ka bill" record={po} calcAmount={Number(po.total || 0)} calcQty={qty}
      save={(b) => savePurchaseBill(po.id, b)} onSaved={onSaved} notify={notify} />
  );
}

// =====================================================================
// WhatsApp order confirmation cell.
//
// In a COD business this is the single biggest lever on return rate:
// send the message, ship only what gets a reply. The customer's "HAAN"
// updates the status automatically via the webhook; the dropdown is
// there for the ones who reply by phone call instead.
// =====================================================================
const CONFIRM_TONE = {
  Confirmed: "positive",
  Sent: "info",
  Cancelled: "negative",
  "No response": "negative",
  "Not sent": undefined,
};

function ConfirmationCell({ order, notify, onChanged }) {
  const [busy, setBusy] = useState(false);
  const status = order.confirmationStatus || "Not sent";

  const send = async () => {
    if (!order.phone) return notify("Is order par phone number nahi hai");
    setBusy(true);
    try {
      await sendConfirmation(order.id);
      notify("WhatsApp confirmation bhej diya");
      onChanged && onChanged();
    } catch (err) {
      notify(`WhatsApp failed: ${err.message}`);
    } finally { setBusy(false); }
  };

  const setStatus = async (value) => {
    setBusy(true);
    try {
      await setConfirmationStatus(order.id, value);
      onChanged && onChanged();
    } catch (err) {
      notify(`Update failed: ${err.message}`);
    } finally { setBusy(false); }
  };

  if (order.status === "Returned") return <span style={{ color: COLORS.textFaint, fontSize: 12 }}>—</span>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 118 }}>
      <Badge text={status} tone={CONFIRM_TONE[status]} />
      <div style={{ display: "flex", gap: 4 }}>
        {status !== "Confirmed" && (
          <button
            onClick={send} disabled={busy || !order.phone} title={order.phone ? "WhatsApp bhejein" : "Phone number nahi hai"}
            style={{ background: "none", border: "none", cursor: order.phone ? "pointer" : "not-allowed", color: order.phone ? COLORS.positive : COLORS.textFaint, padding: 0, display: "flex", alignItems: "center", gap: 3, fontSize: 11, fontFamily: "inherit" }}
          >
            <MessageCircle size={12} /> {status === "Sent" ? "Dobara" : "Bhejein"}
          </button>
        )}
        <select
          value={status} disabled={busy} onChange={(e) => setStatus(e.target.value)}
          style={{ background: "none", border: "none", color: COLORS.textFaint, fontSize: 11, cursor: "pointer", fontFamily: "inherit" }}
        >
          {["Not sent", "Sent", "Confirmed", "No response", "Cancelled"].map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
      </div>
    </div>
  );
}

// Shown while writing a new order: as soon as a phone number is typed,
// this checks the customer's history and warns before the parcel is booked.
function CustomerRiskBanner({ phone }) {
  const [risk, setRisk] = useState(null);

  useEffect(() => {
    const digits = String(phone || "").replace(/[^0-9]/g, "");
    if (digits.length < 7) { setRisk(null); return; }
    let alive = true;
    const t = setTimeout(() => {
      customerRisk(digits).then((r) => { if (alive) setRisk(r); }).catch(() => {});
    }, 400);
    return () => { alive = false; clearTimeout(t); };
  }, [phone]);

  if (!risk || !risk.found) return null;

  const danger = risk.risky || risk.codBlocked;
  return (
    <div style={{
      marginTop: 10, padding: "10px 12px", borderRadius: 7, fontSize: 12.5,
      background: danger ? COLORS.negativeDim : COLORS.surface,
      border: `1px solid ${danger ? COLORS.negative : COLORS.border}`,
      color: danger ? COLORS.negative : COLORS.textDim,
      display: "flex", alignItems: "flex-start", gap: 8,
    }}>
      {danger ? <ShieldAlert size={15} style={{ flexShrink: 0, marginTop: 1 }} /> : <BookUser size={15} style={{ flexShrink: 0, marginTop: 1, color: COLORS.textFaint }} />}
      <div>
        {risk.codBlocked && <div><b>COD blocked customer.</b> Sirf advance par bhejein.</div>}
        {!risk.codBlocked && risk.risky && <div><b>{risk.returned} parcel return kar chuke hain.</b> Advance lena behtar hai.</div>}
        <div style={{ color: danger ? COLORS.negative : COLORS.textFaint }}>
          {risk.orders} purane order · lifetime {fmt(risk.lifetimeValue)}
          {risk.returned > 0 && !risk.risky ? ` · ${risk.returned} return` : ""}
        </div>
        {risk.notes && <div style={{ marginTop: 3, fontStyle: "italic" }}>{risk.notes}</div>}
      </div>
    </div>
  );
}

// =====================================================================
// Payments against an order — recording the udhaar as it comes in.
//
// Each instalment is its own record, so a bill settled in three visits
// shows three entries with dates instead of one number that quietly
// changed. The cash also lands in whichever account is chosen.
// =====================================================================
function PaymentPanel({ order, accounts, notify, onDone, onCancel }) {
  const due = Math.max(0, Number(order.sell || 0) - Number(order.amountPaid || 0));
  const [amount, setAmount] = useState(due);
  const [method, setMethod] = useState(order.method || "Cash");
  const [accountId, setAccountId] = useState(accounts[0]?.id || "");
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [rows, setRows] = useState([]);
  const [saving, setSaving] = useState(false);

  const load = () => listPayments(order.id).then(setRows).catch(() => {});
  useEffect(() => { load(); }, [order.id]);

  const save = async () => {
    const value = Number(amount);
    if (!value || value <= 0) return notify("Amount likhein");
    if (value > due + 0.01) return notify(`Baqaya sirf ${fmt(due)} hai`);
    setSaving(true);
    try {
      await addPayment(order.id, { amount: value, method, accountId: accountId || null, date, note });
      notify(`${fmt(value)} receive ho gaya`);
      onDone();
    } catch (err) {
      notify(`Payment failed: ${err.message}`);
    } finally { setSaving(false); }
  };

  const del = async (p) => {
    if (!window.confirm(`${fmt(p.amount)} wali payment delete karein?`)) return;
    try {
      await removePayment(order.id, p.id);
      notify("Payment delete ho gayi");
      onDone();
    } catch (err) { notify(`Delete failed: ${err.message}`); }
  };

  return (
    <div style={{ padding: 18, borderBottom: `1px solid ${COLORS.border}`, background: COLORS.surface2 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
        <span style={{ fontSize: 13.5, fontWeight: 600 }}>
          Payment — {order.orderNo} · {order.customer}
          <span style={{ color: due > 0 ? COLORS.negative : COLORS.positive, marginLeft: 10, fontWeight: 400 }}>
            Baqaya {fmt(due)}
          </span>
        </span>
        <button onClick={onCancel} style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer" }}><X size={16} /></button>
      </div>

      {due > 0 ? (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px,1fr))", gap: 10 }}>
            <div>
              <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Kitna mila (Rs)</label>
              <input className="mn-input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Tareeqa</label>
              <select className="mn-input" value={method} onChange={(e) => setMethod(e.target.value)}>
                {["Cash", "COD", "Bank Transfer", "JazzCash", "EasyPaisa"].map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Kis account mein</label>
              <select className="mn-input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                <option value="">— koi nahi —</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Tareekh</label>
              <input className="mn-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <input className="mn-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" />
            </div>
          </div>
          <div style={{ marginTop: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="mn-btn" onClick={save} disabled={saving}>{saving ? "Saving..." : "Payment receive karein"}</button>
            <button className="mn-btn-ghost" onClick={() => setAmount(due)}>Poora baqaya</button>
            <button className="mn-btn-ghost" onClick={onCancel}>Cancel</button>
          </div>
        </>
      ) : (
        <div style={{ fontSize: 13, color: COLORS.positive }}>Ye order poora clear ho chuka hai.</div>
      )}

      {rows.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <SectionHeading title="Payment history" />
          {rows.map((p) => (
            <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 12.5, padding: "5px 0", borderBottom: `1px solid ${COLORS.borderSoft}` }}>
              <span style={{ color: COLORS.textFaint, minWidth: 88 }}>{String(p.date).slice(0, 10)}</span>
              <span className="mn-num" style={{ minWidth: 88, color: COLORS.positive }}>{fmt(p.amount)}</span>
              <span style={{ color: COLORS.textDim, minWidth: 90 }}>{p.method || "—"}</span>
              <span style={{ color: COLORS.textFaint, flex: 1 }}>
                {p.account_name ? `${p.account_name} · ` : ""}{p.received_by || ""}{p.note ? ` · ${p.note}` : ""}
              </span>
              <DeleteBtn onClick={() => del(p)} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Undoing a return that was marked by mistake. Asks what the order should
// go back to, because "it wasn't returned" can mean delivered or still out.
function UndoReturnForm({ order, notify, onDone, onCancel }) {
  const [status, setStatus] = useState("Delivered");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      const res = await undoReturn(order.id, status);
      const back = (res.removed || []).map((r) => `${r.name} -${r.removed}`).join(", ");
      notify(back ? `Return hata diya. Stock wapas nikala: ${back}` : "Return hata diya");
      onDone();
    } catch (err) {
      notify(`Undo failed: ${err.message}`);
    } finally { setBusy(false); }
  };

  return (
    <div style={{ padding: 18, background: COLORS.surface2, border: `1px solid ${COLORS.border}`, borderRadius: 9 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
        <span style={{ fontSize: 13.5, fontWeight: 600 }}>Return hatayein — {order.orderNo} · {order.customer}</span>
        <button onClick={onCancel} style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer" }}><X size={16} /></button>
      </div>
      <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Order ab kis halat mein hai?</label>
      <select className="mn-input" style={{ maxWidth: 220 }} value={status} onChange={(e) => setStatus(e.target.value)}>
        {["Delivered", "Shipped", "Pending"].map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
      <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 10 }}>
        {order.restocked
          ? "Return ke waqt stock wapas inventory mein gaya tha — woh dobara nikal liya jayega."
          : "Return ke waqt stock wapas nahi gaya tha, is liye inventory par koi asar nahi hoga."}
        {" "}Refund aur return charge sifar ho jayenge.
      </div>
      <div style={{ marginTop: 14, display: "flex", gap: 8 }}>
        <button className="mn-btn" onClick={submit} disabled={busy}>{busy ? "..." : "Haan, return hatayein"}</button>
        <button className="mn-btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

// =====================================================================
// Consignment stock — maal jo affiliate ko bechne ke liye diya gaya.
//
// The goods leave the shop but are still ours, so handing them out drops
// the inventory count and records who is holding what. When the affiliate
// comes back, unsold pieces go straight back on the shelf and sold ones
// are simply marked sold — the remaining figure is always
// qty_out − returned − sold, so nothing can quietly drift.
// =====================================================================
function Consignments({ inventory, affiliates, orders, notify, role, reload }) {
  const [rows, setRows] = useState(null);
  const [creating, setCreating] = useState(false);
  const [settling, setSettling] = useState(null);
  const [q, setQ] = useState("");
  const isOwner = role === "owner";

  const load = () => listConsignments().then(setRows).catch((err) => notify(`Load failed: ${err.message}`));
  useEffect(() => { load(); }, []);

  const del = async (c) => {
    if (!window.confirm(`${c.ref_no} delete karein? Jo maal abhi ${c.holder} ke paas hai woh wapas inventory mein chala jayega.`)) return;
    try {
      await removeConsignment(c.id);
      notify("Consignment delete ho gaya");
      load();
      reload && reload();
    } catch (err) { notify(`Delete failed: ${err.message}`); }
  };

  // Who is holding the most right now — the person to chase first.
  //
  // This has to sit ABOVE the loading return. React counts hooks per
  // render, so a useMemo below an early return runs on some renders and
  // not others, and the whole app white-screens the moment the data
  // arrives. Hence the null guard inside rather than around it.
  const byHolder = useMemo(() => {
    const map = {};
    (rows || []).forEach((c) => {
      const k = c.holder || "—";
      if (!map[k]) map[k] = { holder: k, units: 0, value: 0, open: 0 };
      map[k].units += Number(c.remaining || 0);
      map[k].value += Number(c.value_out || 0);
      if (c.status !== "Settled") map[k].open += 1;
    });
    return Object.values(map).filter((x) => x.units > 0).sort((a, b) => b.value - a.value);
  }, [rows]);

  if (!rows) return <EmptyRow text="Load ho raha hai..." />;

  const filtered = rows.filter((c) =>
    `${c.ref_no || ""} ${c.holder || ""} ${c.phone || ""}`.toLowerCase().includes(q.toLowerCase())
  );
  const open = rows.filter((c) => c.status !== "Settled");
  const outValue = rows.reduce((t, c) => t + Number(c.value_out || 0), 0);
  const outUnits = rows.reduce((t, c) => t + Number(c.remaining || 0), 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px,1fr))", gap: 12 }}>
        <StatCard label="Bahar gaya stock" value={`${outUnits} pcs`} sub={`${open.length} consignment khulay hain`} tone={outUnits > 0 ? "negative" : undefined} />
        <StatCard label="Us ki sale value" value={fmt(outValue)} sub="Jo abhi logon ke paas hai" />
        <StatCard label="Sab se zyada kis ke paas" value={byHolder[0]?.holder || "—"} sub={byHolder[0] ? `${byHolder[0].units} pcs · ${fmt(byHolder[0].value)}` : "Kisi ke paas nahi"} />
      </div>

      {creating && (
        <ConsignmentForm
          inventory={inventory} affiliates={affiliates}
          onCancel={() => setCreating(false)}
          onSaved={() => { setCreating(false); notify("Stock issue ho gaya"); load(); reload && reload(); }}
          notify={notify}
        />
      )}

      {settling && (
        <SettleConsignment
          id={settling}
          onCancel={() => setSettling(null)}
          onDone={() => { setSettling(null); load(); reload && reload(); }}
          notify={notify}
        />
      )}

      <Panel
        title="Stock diya hua" addLabel="Stock issue karein" onAdd={() => setCreating(true)}
        count={`${rows.length} consignments`}
        extra={<SearchBox value={q} onChange={setQ} />}
      >
        {filtered.length === 0 ? (
          <EmptyRow text="Abhi tak kisi ko stock nahi diya. 'Stock issue karein' se shuru karein." />
        ) : (
          <div className="mn-tablewrap"><table className="mn-table">
            <thead><tr>
              <th></th><th>Ref</th><th>Kis ke paas</th><th>Date</th><th>Diya</th><th>Wapas</th><th>Becha</th>
              <th>Abhi paas hai</th><th>Value</th><th>Status</th><th></th>
            </tr></thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id}>
                  {/* Photos of what went out — the holder's name and a
                      reference number say nothing about which dresses
                      are sitting at their shop. */}
                  <td>
                    <div style={{ display: "flex", gap: 3 }}>
                      {(c.item_images || []).length === 0
                        ? <Thumb url={null} size={30} />
                        : (c.item_images || []).map((u, i) => <Thumb key={i} url={u} size={30} />)}
                    </div>
                  </td>
                  <td>{c.ref_no}</td>
                  <td>
                    {c.holder || "—"}
                    {c.phone && <div style={{ fontSize: 11, color: COLORS.textFaint }}>{c.phone}</div>}
                  </td>
                  <td style={{ color: COLORS.textFaint, fontSize: 12 }}>{String(c.date).slice(0, 10)}</td>
                  <td className="mn-num">{c.total_out}</td>
                  <td className="mn-num" style={{ color: COLORS.textDim }}>{c.total_returned || "—"}</td>
                  <td className="mn-num" style={{ color: c.total_sold ? COLORS.positive : COLORS.textFaint }}>{c.total_sold || "—"}</td>
                  <td className="mn-num" style={{ color: c.remaining > 0 ? COLORS.accent : COLORS.textFaint }}>{c.remaining}</td>
                  <td className="mn-num">{fmt(c.value_out)}</td>
                  <td><Badge text={c.status} tone={c.status === "Settled" ? "positive" : c.status === "Partial" ? "accent" : "info"} /></td>
                  <td>
                    <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                      {c.status !== "Settled" && (
                        <button className="mn-btn" style={{ fontSize: 11, padding: "4px 8px" }} onClick={() => setSettling(c.id)}>
                          <Check size={11} /> Hisab
                        </button>
                      )}
                      <button className="mn-btn-ghost" style={{ fontSize: 11, padding: "4px 8px" }} onClick={() => setSettling(c.id)}>Items</button>
                      {canDelete(role) && <DeleteBtn onClick={() => del(c)} />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Panel>

      {byHolder.length > 0 && (
        <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
          <SectionHeading title="Kis ke paas kitna maal hai" />
          <div className="mn-tablewrap"><table className="mn-table">
            <thead><tr><th>Naam</th><th>Khulay consignment</th><th>Units</th><th>Value</th></tr></thead>
            <tbody>
              {byHolder.map((h) => (
                <tr key={h.holder}>
                  <td>{h.holder}</td>
                  <td className="mn-num" style={{ color: COLORS.textDim }}>{h.open}</td>
                  <td className="mn-num" style={{ color: COLORS.accent }}>{h.units}</td>
                  <td className="mn-num">{fmt(h.value)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </div>
      )}
    </div>
  );
}

function ConsignmentForm({ inventory, affiliates, onCancel, onSaved, notify }) {
  const sellers = useSellers();
  // Prefer the full list when it loaded (manager+), fall back to the
  // names-only list so staff get the same dropdown.
  const holderOptions = affiliates.length > 0 ? affiliates : sellers.affiliates;
  const [refNo, setRefNo] = useState("CN-" + Math.floor(1000 + Math.random() * 9000));
  const [affiliateId, setAffiliateId] = useState("");
  const [holderName, setHolderName] = useState("");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState(todayISO());
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState([{ key: genId(), inventoryId: "", name: "", sku: "", qty: 1, unitPrice: 0, unitCost: 0, stock: null, image: null }]);
  const [saving, setSaving] = useState(false);

  const setItem = (key, patch) => setItems((l) => l.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  const addRow = () => setItems((l) => [...l, { key: genId(), inventoryId: "", name: "", sku: "", qty: 1, unitPrice: 0, unitCost: 0, stock: null, image: null }]);
  const removeRow = (key) => setItems((l) => (l.length > 1 ? l.filter((it) => it.key !== key) : l));

  const pick = (key, id) => {
    const inv = inventory.find((x) => x.id === id);
    setItem(key, inv
      ? {
          inventoryId: id, name: inv.name, sku: inv.sku || "",
          unitPrice: Number(inv.price) || 0, unitCost: Number(inv.cost) || 0,
          stock: Number(inv.quantity) || 0,
          // Photo travels with the row so the person packing the bag can
          // check by sight that the right thing is going out.
          image: inv.image || inv.imageUrl || null,
        }
      : { inventoryId: "", name: "", sku: "", stock: null, image: null });
  };

  const totalUnits = items.reduce((t, it) => t + (Number(it.qty) || 0), 0);
  const totalValue = items.reduce((t, it) => t + (Number(it.qty) || 0) * (Number(it.unitPrice) || 0), 0);
  // Catch an over-issue before the server has to reject the whole batch.
  const overIssued = items.filter((it) => it.stock !== null && Number(it.qty) > it.stock);

  const save = async () => {
    const clean = items.filter((it) => String(it.name).trim() && Number(it.qty) > 0);
    if (clean.length === 0) return notify("Kam az kam ek item add karein");
    if (!affiliateId && !holderName.trim()) return notify("Affiliate chunein ya naam likhein");
    if (overIssued.length > 0) return notify(`${overIssued[0].name}: itna stock nahi hai`);
    setSaving(true);
    try {
      await createConsignment({
        refNo, affiliateId: affiliateId || null, holderName: holderName || null,
        phone, date, notes,
        items: clean.map((it) => ({
          inventoryId: it.inventoryId || null, name: it.name, sku: it.sku,
          qty: Number(it.qty), unitPrice: Number(it.unitPrice) || 0, unitCost: Number(it.unitCost) || 0,
        })),
      });
      onSaved();
    } catch (err) {
      notify(`Save failed: ${err.message}`);
    } finally { setSaving(false); }
  };

  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
      <SectionHeading title="Stock issue karein" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px,1fr))", gap: 10, marginBottom: 14 }}>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Ref number</label>
          <input className="mn-input" value={refNo} onChange={(e) => setRefNo(e.target.value)} />
        </div>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Affiliate</label>
          <select className="mn-input" value={affiliateId} onChange={(e) => setAffiliateId(e.target.value)}>
            <option value="">— list mein nahi —</option>
            {holderOptions.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Ya naam likhein</label>
          <input className="mn-input" value={holderName} onChange={(e) => setHolderName(e.target.value)} placeholder="Jis ko de rahe hain" disabled={Boolean(affiliateId)} />
        </div>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Phone</label>
          <input className="mn-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div>
          <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>Date</label>
          <input className="mn-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>

      <div className="mn-tablewrap"><table className="mn-table">
        <thead><tr><th>Item</th><th>Stock</th><th>Kitne diye</th><th>Rate</th><th>Value</th><th></th></tr></thead>
        <tbody>
          {items.map((it) => {
            const over = it.stock !== null && Number(it.qty) > it.stock;
            return (
              <tr key={it.key}>
                <td style={{ minWidth: 220 }}>
                  <ProductPicker
                    items={inventory.filter((inv) => Number(inv.quantity || 0) > 0)}
                    value={it.inventoryId} onPick={(inv) => pick(it.key, inv.id)}
                  />
                </td>
                <td className="mn-num" style={{ color: COLORS.textFaint }}>{it.stock === null ? "—" : it.stock}</td>
                <td>
                  <input
                    className="mn-input" type="number" style={{ width: 80, borderColor: over ? COLORS.negative : undefined }}
                    value={it.qty} onChange={(e) => setItem(it.key, { qty: e.target.value })}
                  />
                </td>
                <td><input className="mn-input" type="number" style={{ width: 90 }} value={it.unitPrice} onChange={(e) => setItem(it.key, { unitPrice: e.target.value })} /></td>
                <td className="mn-num">{fmt((Number(it.qty) || 0) * (Number(it.unitPrice) || 0))}</td>
                <td><button onClick={() => removeRow(it.key)} style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer" }}><X size={14} /></button></td>
              </tr>
            );
          })}
        </tbody>
      </table></div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, flexWrap: "wrap", gap: 8 }}>
        <button className="mn-btn-ghost" onClick={addRow}><Plus size={13} /> Add row</button>
        <div style={{ fontSize: 14, fontWeight: 700 }}>{totalUnits} pcs · <span className="mn-num">{fmt(totalValue)}</span></div>
      </div>

      {overIssued.length > 0 && (
        <div style={{ fontSize: 12, color: COLORS.negative, marginTop: 8 }}>
          Itna stock maujood nahi: {overIssued.map((x) => x.name).join(", ")}
        </div>
      )}

      <div style={{ marginTop: 12 }}>
        <input className="mn-input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)" />
      </div>
      <div style={{ marginTop: 14, display: "flex", gap: 8 }}>
        <button className="mn-btn" onClick={save} disabled={saving}>{saving ? "Saving..." : "Stock issue karein"}</button>
        <button className="mn-btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
      <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 10 }}>
        Issue karte hi ye maal inventory se kam ho jayega — kyunki dukan mein ab maujood nahi. Jab wapas aayega ya bik jayega, <b style={{ color: COLORS.textDim }}>Hisab</b> se record karein.
      </div>
    </div>
  );
}

// The settle screen: what came back, what sold. Both together in one pass,
// because that's how it actually happens — the affiliate walks in with
// some cash and some unsold pieces.
function SettleConsignment({ id, onCancel, onDone, notify }) {
  const [c, setC] = useState(null);
  const [lines, setLines] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getConsignment(id).then((data) => {
      setC(data);
      setLines(Object.fromEntries(data.items.map((it) => [it.id, { returned: "", sold: "" }])));
    }).catch((err) => notify(`Load failed: ${err.message}`));
  }, [id]);

  if (!c) return null;

  const setLine = (itemId, patch) => setLines((l) => ({ ...l, [itemId]: { ...l[itemId], ...patch } }));

  const save = async () => {
    const payload = c.items
      .map((it) => ({
        itemId: it.id,
        returned: Number(lines[it.id]?.returned) || 0,
        sold: Number(lines[it.id]?.sold) || 0,
      }))
      .filter((l) => l.returned > 0 || l.sold > 0);
    if (payload.length === 0) return notify("Kuch record karne ko nahi");

    const bad = payload.find((l) => {
      const item = c.items.find((x) => x.id === l.itemId);
      return l.returned + l.sold > item.remaining;
    });
    if (bad) {
      const item = c.items.find((x) => x.id === bad.itemId);
      return notify(`${item.name}: sirf ${item.remaining} baqi hain`);
    }

    setSaving(true);
    try {
      const res = await settleConsignment(id, payload);
      const back = res.applied.filter((a) => a.returned > 0).map((a) => `${a.name} +${a.returned}`).join(", ");
      notify(back ? `Record ho gaya. Stock wapas: ${back}` : "Record ho gaya");
      onDone();
    } catch (err) {
      notify(`Save failed: ${err.message}`);
    } finally { setSaving(false); }
  };

  const allSettled = c.items.every((it) => it.remaining <= 0);

  return (
    <div style={{ background: COLORS.surface2, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
        <span style={{ fontSize: 13.5, fontWeight: 600 }}>
          {c.ref_no} — {c.holder}
          <span style={{ color: COLORS.textFaint, fontWeight: 400, marginLeft: 8 }}>{String(c.date).slice(0, 10)}</span>
        </span>
        <button onClick={onCancel} style={{ background: "none", border: "none", color: COLORS.textFaint, cursor: "pointer" }}><X size={16} /></button>
      </div>

      <div className="mn-tablewrap"><table className="mn-table">
        <thead><tr>
          <th></th><th>Item</th><th>Diya</th><th>Pehle wapas</th><th>Pehle becha</th><th>Abhi paas hai</th>
          <th>Ab wapas aya</th><th>Ab bika</th>
        </tr></thead>
        <tbody>
          {c.items.map((it) => (
            <tr key={it.id}>
              {/* image_url comes straight from the API — the server joins
                  the photo on from inventory, so a settled item still shows
                  its picture even years later. */}
              <td><Thumb url={it.image_url} size={52} /></td>
              <td>{it.name}{it.sku && <div style={{ fontSize: 11, color: COLORS.textFaint }}>{it.sku}</div>}</td>
              <td className="mn-num">{it.qty_out}</td>
              <td className="mn-num" style={{ color: COLORS.textDim }}>{it.qty_returned || "—"}</td>
              <td className="mn-num" style={{ color: COLORS.textDim }}>{it.qty_sold || "—"}</td>
              <td className="mn-num" style={{ color: it.remaining > 0 ? COLORS.accent : COLORS.positive }}>{it.remaining}</td>
              <td>
                <input
                  className="mn-input" type="number" style={{ width: 75 }} disabled={it.remaining <= 0}
                  value={lines[it.id]?.returned ?? ""} placeholder="0"
                  onChange={(e) => setLine(it.id, { returned: e.target.value })}
                />
              </td>
              <td>
                <input
                  className="mn-input" type="number" style={{ width: 75 }} disabled={it.remaining <= 0}
                  value={lines[it.id]?.sold ?? ""} placeholder="0"
                  onChange={(e) => setLine(it.id, { sold: e.target.value })}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table></div>

      {c.notes && <div style={{ fontSize: 12, color: COLORS.textFaint, marginTop: 10 }}>{c.notes}</div>}

      {allSettled ? (
        <div style={{ fontSize: 13, color: COLORS.positive, marginTop: 14 }}>Is consignment ka poora hisab ho chuka hai.</div>
      ) : (
        <>
          <div style={{ marginTop: 14, display: "flex", gap: 8 }}>
            <button className="mn-btn" onClick={save} disabled={saving}>{saving ? "Saving..." : "Hisab save karein"}</button>
            <button className="mn-btn-ghost" onClick={onCancel}>Cancel</button>
          </div>
          <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 10 }}>
            Jo maal wapas aya woh inventory mein add ho jayega. Jo bik gaya uska stock pehle hi kam ho chuka hai, is liye dobara kuch nahi hoga — us ki sale POS ya Orders se alag record karein, <b style={{ color: COLORS.textDim }}>Sold by</b> mein isi banday ka naam daal kar.
          </div>
        </>
      )}
    </div>
  );
}

// =====================================================================
// "Sold by" — who the sale actually came through.
//
// billed_by is whoever typed the bill in; this is the person or affiliate
// the customer dealt with. Months later, when someone rings up about an
// order, this is the field that answers "kis ke through gaya tha".
//
// Loads names once and shares them across every screen that needs them,
// so opening POS doesn't refetch the same list on every render.
// =====================================================================
let sellerCache = null;
let sellerPromise = null;

function useSellers() {
  const [sellers, setSellers] = useState(sellerCache);
  useEffect(() => {
    if (sellerCache) return;
    if (!sellerPromise) sellerPromise = listSellers().catch(() => ({ affiliates: [], staff: [] }));
    let alive = true;
    sellerPromise.then((data) => {
      sellerCache = data;
      if (alive) setSellers(data);
    });
    return () => { alive = false; };
  }, []);
  return sellers || { affiliates: [], staff: [] };
}

// Lets a name be picked from the list or typed in free-hand, because there
// is always a walk-in helper or a new referrer who isn't on any list yet.
function SellerPicker({ value, type, onChange, label = "Sold by — kis ke through", compact }) {
  const sellers = useSellers();
  const [custom, setCustom] = useState(false);

  const known = [
    ...sellers.staff.map((n) => ({ name: n, kind: "Staff" })),
    ...sellers.affiliates.map((a) => ({ name: a.name, kind: "Affiliate" })),
  ];
  const isKnown = !value || known.some((k) => k.name === value);

  useEffect(() => { if (value && !isKnown) setCustom(true); }, [value, isKnown]);

  const pick = (name) => {
    if (name === "__other__") { setCustom(true); onChange("", "Other"); return; }
    const match = known.find((k) => k.name === name);
    onChange(name, match ? match.kind : "Other");
  };

  return (
    <div>
      {label && <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>{label}</label>}
      {custom ? (
        <div style={{ display: "flex", gap: 6 }}>
          <input
            className="mn-input" value={value || ""} placeholder="Naam likhein"
            onChange={(e) => onChange(e.target.value, type || "Other")}
          />
          <button className="mn-btn-ghost" style={{ fontSize: 11, padding: "4px 8px" }} onClick={() => { setCustom(false); onChange("", ""); }}>
            List
          </button>
        </div>
      ) : (
        <select className="mn-input" value={value || ""} onChange={(e) => pick(e.target.value)}>
          <option value="">— chunein —</option>
          {sellers.staff.length > 0 && (
            <optgroup label="Apne log">
              {sellers.staff.map((n) => <option key={`s-${n}`} value={n}>{n}</option>)}
            </optgroup>
          )}
          {sellers.affiliates.length > 0 && (
            <optgroup label="Affiliates">
              {sellers.affiliates.map((a) => <option key={`a-${a.id}`} value={a.name}>{a.name}</option>)}
            </optgroup>
          )}
          <option value="__other__">+ Koi aur (naam likhein)</option>
        </select>
      )}
      {!compact && value && (
        <div style={{ fontSize: 10.5, color: COLORS.textFaint, marginTop: 3 }}>
          {type === "Affiliate" ? "Affiliate sale — commission isi ke khate mein" : type === "Staff" ? "Apne staff ki sale" : "List se bahar"}
        </div>
      )}
    </div>
  );
}

// =====================================================================
// Backup & restore.
//
// Everything this shop has lives in one database on one hosting account.
// This panel makes that survivable: one click pulls the whole thing down
// as a file the owner keeps, and the same file puts it all back.
// =====================================================================
const kb = (bytes) => {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
};

const saveFile = (text, filename, type = "application/json") => {
  const blob = new Blob([text], { type: `${type};charset=utf-8;` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

// Turns any array of rows into a CSV, quoting whatever needs quoting.
const toCsv = (rows) => {
  if (!rows || rows.length === 0) return "";
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const cell = (v) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    // A base64 photo in a spreadsheet cell helps nobody.
    if (s.startsWith("data:image")) return "(photo)";
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n");
};

function BackupPanel({ notify }) {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState("");
  const [restoreFile, setRestoreFile] = useState(null);
  const [confirmText, setConfirmText] = useState("");
  const [mail, setMail] = useState(null);

  useEffect(() => { backupStatus().then(setStatus).catch(() => {}); }, []);
  const loadMail = () => backupEmailStatus().then(setMail).catch(() => {});
  useEffect(() => { loadMail(); }, []);

  const emailNow = async (full) => {
    setBusy(full ? "mailfull" : "mail");
    try {
      const res = await sendBackupEmail({ full });
      notify(`Backup email ho gaya (${res.to})`);
    } catch (err) {
      notify(`Email nahi gayi: ${err.message}`);
    } finally { setBusy(""); loadMail(); }
  };

  const stamp = todayISO();

  const take = async (includeImages) => {
    setBusy(includeImages ? "full" : "light");
    try {
      const backup = await downloadBackup({ includeImages });
      saveFile(JSON.stringify(backup), `munshi-backup-${stamp}${includeImages ? "" : "-light"}.json`);
      try { localStorage.setItem("munshi-last-backup", new Date().toISOString()); } catch { /* storage blocked */ }
      notify("Backup download ho gaya — ab isay Drive ya phone mein save karein");
    } catch (err) {
      notify(`Backup failed: ${err.message}`);
    } finally { setBusy(""); }
  };

  // A spreadsheet pack for reading, not for restoring. Browsers block
  // rapid-fire downloads, so they're spaced out a little.
  const takeCsvPack = async () => {
    setBusy("csv");
    try {
      const backup = await downloadBackup({ includeImages: false });
      const wanted = ["orders", "inventory", "customers", "payments", "expenses", "consignments", "consignment_items", "purchase_orders"];
      let saved = 0;
      for (const table of wanted) {
        const rows = backup.data[table];
        if (!rows || rows.length === 0) continue;
        saveFile(toCsv(rows), `munshi-${table}-${stamp}.csv`, "text/csv");
        saved += 1;
        await new Promise((r) => setTimeout(r, 350));
      }
      notify(`${saved} CSV file download ho gayin`);
    } catch (err) {
      notify(`CSV pack failed: ${err.message}`);
    } finally { setBusy(""); }
  };

  const pickRestore = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!parsed.munshi_backup) return notify("Ye Munshi ka backup file nahi lag raha");
        setRestoreFile(parsed);
      } catch {
        notify("File parh nahi saka — kya ye wahi JSON file hai?");
      }
    };
    reader.readAsText(file);
  };

  const doRestore = async () => {
    if (confirmText !== "RESTORE") return notify('Confirm karne ke liye RESTORE likhein');
    setBusy("restore");
    try {
      const res = await restoreBackup(restoreFile);
      const total = Object.values(res.restored || {}).reduce((t, c) => t + c, 0);
      notify(`${total} record restore ho gaye — page refresh karein`);
      setRestoreFile(null);
      setConfirmText("");
    } catch (err) {
      notify(`Restore failed: ${err.message}`);
    } finally { setBusy(""); }
  };

  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 9, padding: 18 }}>
      <SectionHeading title="Backup" />

      {status ? (
        <div style={{ fontSize: 12.5, color: COLORS.textDim, marginBottom: 14 }}>
          Database mein abhi <b style={{ color: COLORS.text }}>{status.totalRows}</b> record hain
          {status.counts.orders ? ` (${status.counts.orders} orders, ${status.counts.inventory || 0} items)` : ""}.
          Tasveerein <b style={{ color: COLORS.text }}>{kb(status.imageBytes)}</b> ki hain.
        </div>
      ) : (
        <div style={{ fontSize: 12.5, color: COLORS.textFaint, marginBottom: 14 }}>Status load ho raha hai...</div>
      )}

      <div style={{ background: COLORS.surface2, border: `1px solid ${COLORS.borderSoft}`, borderRadius: 9, padding: 12, marginBottom: 14 }}>
        <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Automatic email backup</div>
        {mail && mail.configured ? (
          <div style={{ fontSize: 12.5, color: COLORS.textDim, lineHeight: 1.6 }}>
            Har raat 2 baje backup <b style={{ color: COLORS.text }}>{mail.to}</b> par jata hai (Itwar ko tasveeron ke saath).{" "}
            {mail.lastOk ? <>Aakhri kamyab: <b style={{ color: COLORS.positive }}>{new Date(mail.lastOk.created_at).toLocaleString("en-GB")}</b>.</> : "Abhi tak koi nahi gaya."}
            {mail.recent && mail.recent[0] && !mail.recent[0].ok && <div style={{ color: COLORS.negative }}>Aakhri koshish fail: {mail.recent[0].error}</div>}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
              <button className="mn-btn" disabled={Boolean(busy)} onClick={() => emailNow(false)}>{busy === "mail" ? "Bhej raha hai..." : "Abhi backup email karein"}</button>
              <button className="mn-btn-ghost" disabled={Boolean(busy)} onClick={() => emailNow(true)}>{busy === "mailfull" ? "..." : "Tasveeron ke saath email"}</button>
            </div>
          </div>
        ) : (
          <div style={{ fontSize: 12.5, color: COLORS.textDim, lineHeight: 1.6 }}>
            Abhi band hai. Railway ke Variables mein <b>RESEND_API_KEY</b> aur <b>BACKUP_EMAIL</b> daalein, phir redeploy karein.
          </div>
        )}
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button className="mn-btn" disabled={Boolean(busy)} onClick={() => take(true)}>
          <FileText size={13} /> {busy === "full" ? "Ban raha hai..." : "Backup download karein"}
        </button>
        <button className="mn-btn-ghost" disabled={Boolean(busy)} onClick={() => take(false)}>
          {busy === "light" ? "..." : "Chhota backup (bina tasveer)"}
        </button>
        <button className="mn-btn-ghost" disabled={Boolean(busy)} onClick={takeCsvPack}>
          {busy === "csv" ? "..." : "Excel ke liye CSV"}
        </button>
      </div>

      <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 10, lineHeight: 1.6 }}>
        Poore backup mein sab kuch hota hai — orders, inventory, customers, payments, consignments, tasveerein.
        File download karke <b style={{ color: COLORS.textDim }}>Google Drive ya apne phone</b> mein rakh lein;
        sirf server par honay se backup ka koi faida nahi.
        Logins ke passwords is mein nahi jate.
      </div>

      <div style={{ borderTop: `1px solid ${COLORS.borderSoft}`, marginTop: 16, paddingTop: 16 }}>
        <SectionHeading title="Restore" />
        <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginBottom: 10, lineHeight: 1.6 }}>
          Backup file wapas daalne ke liye. Purana data delete nahi hota — jo record file mein hain woh
          add ya update ho jate hain, baqi waise ke waise rehte hain.
        </div>

        <input
          type="file" accept="application/json,.json"
          onChange={(e) => pickRestore(e.target.files[0])}
          style={{ fontSize: 12, color: COLORS.textDim }}
        />

        {restoreFile && (
          <div style={{ marginTop: 12, padding: 12, background: COLORS.surface2, border: `1px solid ${COLORS.accent}`, borderRadius: 7 }}>
            <div style={{ fontSize: 12.5, marginBottom: 8 }}>
              <b>{String(restoreFile.generated_at).slice(0, 10)}</b> ka backup —{" "}
              {Object.values(restoreFile.counts || {}).reduce((t, c) => t + c, 0)} record
              {restoreFile.includes_images === false && " (bina tasveeron ke)"}
            </div>
            <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginBottom: 10 }}>
              {Object.entries(restoreFile.counts || {}).filter(([, c]) => c > 0).map(([t, c]) => `${t}: ${c}`).join(" · ")}
            </div>
            <label style={{ fontSize: 11, color: COLORS.textFaint, display: "block", marginBottom: 4 }}>
              Confirm karne ke liye <b style={{ color: COLORS.accent }}>RESTORE</b> likhein
            </label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input
                className="mn-input" style={{ maxWidth: 160 }} value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)} placeholder="RESTORE"
              />
              <button className="mn-btn" disabled={busy === "restore" || confirmText !== "RESTORE"} onClick={doRestore}>
                {busy === "restore" ? "Restore ho raha hai..." : "Restore karein"}
              </button>
              <button className="mn-btn-ghost" onClick={() => { setRestoreFile(null); setConfirmText(""); }}>Cancel</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


// ---------------------------------------------------------------- Team board
const KIND_LABEL = { meeting: "Meeting", task: "Task", news: "News" };
const AUD_LABEL = { all: "Sab", worker: "Workers", staff: "Staff", manager: "Managers" };

function TeamBoard({ user, role, notify }) {
  const isBoss = role === "owner" || role === "manager";
  const [posts, setPosts] = useState(null);
  const [people, setPeople] = useState([]);
  const [adding, setAdding] = useState(false);
  const blank = { kind: "news", title: "", body: "", important: false, event_at: "", due_date: "", audience: "all", assignee_id: "" };
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [chat, setChat] = useState(null);

  const load = () => listBoard().then(setPosts).catch((e) => notify(e.message));
  useEffect(() => { load(); if (isBoss) boardPeople().then(setPeople).catch(() => {}); }, []);

  const save = async () => {
    setBusy(true);
    try {
      await createBoardPost({ ...f, assignee_id: f.assignee_id || null, event_at: f.event_at || null, due_date: f.due_date || null });
      setF(blank); setAdding(false); notify("Post ho gayi"); await load();
    } catch (e) { notify(e.message); } finally { setBusy(false); }
  };
  const act = async (fn, msg) => { try { await fn(); if (msg) notify(msg); await load(); } catch (e) { notify(e.message); } };
  const when = (p) => p.event_at ? new Date(p.event_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "";

  const box = { background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 14 };
  const area = { width: "100%", background: COLORS.surface2, color: COLORS.text, border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: 10, fontFamily: "inherit", fontSize: 13.5, boxSizing: "border-box" };
  const lbl = { fontSize: 12, color: COLORS.textFaint, display: "block", margin: "8px 0 4px" };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <div style={{ fontWeight: 700, fontSize: 15 }}>Team board — meeting, zaroori kaam aur khabrein</div>
        {isBoss && <button className="mn-btn" onClick={() => setAdding((v) => !v)}>{adding ? "Band karein" : "Nayi post"}</button>}
      </div>

      {adding && (
        <div style={box}>
          <label style={lbl}>Kya hai?</label>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {Object.entries(KIND_LABEL).map(([k, v]) => <button key={k} className={f.kind === k ? "mn-btn" : "mn-btn-ghost"} style={{ fontSize: 12, padding: "5px 12px" }} onClick={() => setF({ ...f, kind: k })}>{v}</button>)}
          </div>
          <label style={lbl}>Title</label>
          <input className="mn-input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={f.kind === "meeting" ? "Jaise: Haftawar meeting" : f.kind === "task" ? "Jaise: Naya maal gin kar add karna" : "Jaise: Kal dukaan band rahegi"} />
          <label style={lbl}>Tafseel (optional)</label>
          <textarea rows={3} style={area} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
          {f.kind === "meeting" && (<><label style={lbl}>Meeting ka din aur waqt</label><input type="datetime-local" className="mn-input" value={f.event_at} onChange={(e) => setF({ ...f, event_at: e.target.value })} /></>)}
          {f.kind === "task" && (<>
            <label style={lbl}>Aakhri tareekh (optional)</label>
            <input type="date" className="mn-input" value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} />
            <label style={lbl}>Kis ko dena hai (khali = sab ko)</label>
            <select className="mn-input" value={f.assignee_id} onChange={(e) => setF({ ...f, assignee_id: e.target.value })}>
              <option value="">Sab</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.role})</option>)}
            </select>
          </>)}
          <label style={lbl}>Kis ko dikhani hai</label>
          <select className="mn-input" value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value })}>
            {Object.entries(AUD_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginTop: 10 }}>
            <input type="checkbox" checked={f.important} onChange={(e) => setF({ ...f, important: e.target.checked })} /> Zaroori hai (laal nishan)
          </label>
          <button className="mn-btn" style={{ marginTop: 12 }} disabled={busy} onClick={save}>{busy ? "..." : "Post karein"}</button>
        </div>
      )}

      {!posts ? <EmptyRow text="Load ho raha hai..." /> : posts.length === 0 ? <EmptyRow text="Abhi koi post nahi." /> : posts.map((p) => (
        <div key={p.id} style={{ ...box, borderColor: p.important && p.status === "open" ? COLORS.negative : COLORS.border, opacity: p.status === "done" ? 0.6 : 1 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
              <Badge text={KIND_LABEL[p.kind]} tone={p.kind === "meeting" ? "info" : p.kind === "task" ? "accent" : "positive"} />
              {p.important && <Badge text="Zaroori" tone="negative" />}
              {p.status === "done" && <Badge text="Ho gaya" tone="positive" />}
              <b style={{ fontSize: 14 }}>{p.title}</b>
            </div>
            <span style={{ fontSize: 11.5, color: COLORS.textFaint }}>{p.created_by_name} · {String(p.created_at).slice(0, 10)}</span>
          </div>
          {p.kind === "meeting" && p.event_at && <div style={{ fontSize: 13, marginTop: 6 }}>Waqt: <b>{when(p)}</b></div>}
          {p.kind === "task" && (p.due_date || p.assignee_name) && <div style={{ fontSize: 13, marginTop: 6 }}>{p.assignee_name ? <>Zimmedar: <b>{p.assignee_name}</b> </> : null}{p.due_date ? <>· Aakhri tareekh: <b>{p.due_date}</b></> : null}</div>}
          {p.body && <div style={{ fontSize: 13.5, whiteSpace: "pre-wrap", marginTop: 6 }}>{p.body}</div>}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 10 }}>
            {p.kind === "meeting" && <a className="mn-btn" style={{ fontSize: 12, padding: "5px 12px", textDecoration: "none" }} target="_blank" rel="noreferrer" href={`https://meet.jit.si/ZairaMunshi${String(p.id).replace(/-/g, "")}#userInfo.displayName=%22${encodeURIComponent(user.name)}%22`}>Video call join</a>}
            <button className="mn-btn-ghost" style={{ fontSize: 12, padding: "5px 12px" }} onClick={() => setChat(chat === p.id ? null : p.id)}>{chat === p.id ? "Chat band" : "Chat"}</button>
            {!p.acked ? <button className="mn-btn" style={{ fontSize: 12, padding: "5px 12px" }} onClick={() => act(() => ackBoardPost(p.id))}>Samajh gaya</button> : <span style={{ fontSize: 12, color: COLORS.positive }}>Aap ne dekh liya</span>}
            {p.kind === "task" && (p.status === "open"
              ? <button className="mn-btn-ghost" style={{ fontSize: 12, padding: "5px 12px" }} onClick={() => act(() => doneBoardPost(p.id, true), "Task ho gaya")}>Ho gaya</button>
              : <button className="mn-btn-ghost" style={{ fontSize: 12, padding: "5px 12px" }} onClick={() => act(() => doneBoardPost(p.id, false))}>Dobara kholein</button>)}
            {isBoss && <button className="mn-btn-ghost" style={{ fontSize: 12, padding: "5px 12px", color: COLORS.negative }} onClick={() => { if (window.confirm("Ye post delete karein?")) act(() => deleteBoardPost(p.id), "Delete ho gayi"); }}>Delete</button>}
            {isBoss && <span style={{ fontSize: 11.5, color: COLORS.textFaint }}>Dekha: {p.acked_by && p.acked_by.length ? p.acked_by.join(", ") : "abhi kisi ne nahi"} · {AUD_LABEL[p.audience]}</span>}
          </div>
          {chat === p.id && <BoardChat postId={p.id} user={user} notify={notify} />}
        </div>
      ))}
    </div>
  );
}

// Workers: daily report + board, nothing else.
function WorkerPortal({ user, onLogout, onChangePassword, notify }) {
  const [view, setView] = useState("report");
  const [unread, setUnread] = useState(0);
  useEffect(() => { boardUnread().then((r) => setUnread(r.unread)).catch(() => {}); }, [view]);
  const seg = (on) => ({ padding: "8px 14px", borderRadius: 999, border: `1px solid ${on ? COLORS.accent : COLORS.border}`, background: on ? COLORS.accent : "transparent", color: on ? COLORS.onAccent || "#000" : COLORS.text, fontSize: 13, cursor: "pointer", fontWeight: 600 });
  return (
    <div style={{ background: COLORS.bg, minHeight: "100dvh", color: COLORS.text, fontFamily: "'Inter', sans-serif", display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", borderBottom: `1px solid ${COLORS.border}`, paddingTop: "calc(12px + env(safe-area-inset-top))" }}>
        <LogoMark size={30} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 15 }}>Zaira's Collection</div>
          <div style={{ fontSize: 11.5, color: COLORS.textFaint }}>{user.name} · Worker</div>
        </div>
        <NotificationBell onOpen={() => setView("board")} />
        <ThemeToggle style={{ width: "auto", padding: "7px 10px" }} />
        <button className="mn-btn-ghost" onClick={onChangePassword} style={{ padding: "7px 10px" }}>Password</button>
        <button className="mn-btn-ghost" onClick={onLogout} style={{ padding: "7px 10px" }}><LogOut size={14} /></button>
      </div>
      <div style={{ display: "flex", gap: 8, padding: "10px 14px 0" }}>
        <button style={seg(view === "report")} onClick={() => setView("report")}>Meri report</button>
        <button style={seg(view === "board")} onClick={() => setView("board")}>Board{unread > 0 ? ` (${unread})` : ""}</button>
        <button style={seg(view === "punch")} onClick={() => setView("punch")}>Hazri</button>
      </div>
      <div style={{ flex: 1, padding: "12px 14px 24px", overflowY: "auto" }}>
        {view === "report" ? <DailyReports user={user} role="worker" notify={notify} /> : view === "punch" ? <PunchPage user={user} role="worker" notify={notify} /> : <TeamBoard user={user} role="worker" notify={notify} />}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Alerts
const ALERT_TONE = { high: "negative", medium: "accent", info: "info" };
function AlertsCard({ role, notify, setTab }) {
  const [list, setList] = useState(null);
  const [open, setOpen] = useState(null);
  useEffect(() => { getAlerts().then(setList).catch(() => setList(null)); }, []);
  if (!list) return null;
  if (list.length === 0) return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: "12px 18px", fontSize: 13, color: COLORS.positive }}>Sab theek hai: abhi koi alert nahi.</div>
  );
  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: "14px 18px" }}>
      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 8 }}>Dhyan talab ({list.length})</div>
      {list.map((a) => (
        <div key={a.key} style={{ borderTop: `1px solid ${COLORS.borderSoft}`, padding: "8px 0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <Badge text={a.count} tone={ALERT_TONE[a.level]} />
              <div><div style={{ fontSize: 13.5, fontWeight: 600 }}>{a.title}</div><div style={{ fontSize: 12, color: COLORS.textFaint }}>{a.detail}</div></div>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              {a.items && a.items.length > 0 && <button className="mn-btn-ghost" style={{ fontSize: 12, padding: "4px 10px" }} onClick={() => setOpen(open === a.key ? null : a.key)}>{open === a.key ? "Chhupayein" : "Dekhein"}</button>}
              {a.tab && <button className="mn-btn-ghost" style={{ fontSize: 12, padding: "4px 10px" }} onClick={() => setTab(a.tab)}>Kholein</button>}
            </div>
          </div>
          {open === a.key && <ul style={{ margin: "8px 0 0 18px", padding: 0, fontSize: 12.5, color: COLORS.textDim }}>{a.items.slice(0, 15).map((x, i) => <li key={i}>{typeof x === "string" ? x : x.label || JSON.stringify(x)}</li>)}</ul>}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Settings: automatic messages and reports
function AutoMessages({ role, settings, onSaved, notify }) {
  const owner = role === "owner";
  const [form, setForm] = useState({});
  const [msgs, setMsgs] = useState([]);
  const [busy, setBusy] = useState("");
  useEffect(() => {
    setForm({
      auto_payment_reminders: String(settings.auto_payment_reminders) === "1",
      auto_bill_whatsapp: String(settings.auto_bill_whatsapp) === "1",
      punch_require_fingerprint: String(settings.punch_require_fingerprint) === "1",
      auto_woo_confirmation: String(settings.auto_woo_confirmation) === "1",
      auto_winback: String(settings.auto_winback) === "1",
      winback_days: settings.winback_days || 60,
      reminder_after_days: settings.reminder_after_days || 15,
      dead_stock_days: settings.dead_stock_days || 60,
      late_payment_days: settings.late_payment_days || 7,
    });
  }, [settings]);
  useEffect(() => { listCustomerMessages().then(setMsgs).catch(() => {}); }, []);
  const run = async (name, fn, ok) => { setBusy(name); try { const r = await fn(); notify(typeof ok === "function" ? ok(r) : ok); } catch (e) { notify(e.message); } finally { setBusy(""); } };
  const save = () => run("save", async () => {
    const res = await saveSettings({
      auto_payment_reminders: form.auto_payment_reminders ? "1" : "0",
      auto_bill_whatsapp: form.auto_bill_whatsapp ? "1" : "0",
      punch_require_fingerprint: form.punch_require_fingerprint ? "1" : "0",
      auto_woo_confirmation: form.auto_woo_confirmation ? "1" : "0",
      auto_winback: form.auto_winback ? "1" : "0",
      winback_days: Number(form.winback_days) || 60,
      reminder_after_days: Number(form.reminder_after_days) || 15,
      dead_stock_days: Number(form.dead_stock_days) || 60,
      late_payment_days: Number(form.late_payment_days) || 7,
    });
    onSaved(res);
  }, "Settings save ho gayi");
  const box = { background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 16, marginTop: 16 };
  const row = { display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, margin: "8px 0" };
  const num = { width: 80 };
  return (
    <div style={box}>
      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>Automatic messages aur reports</div>
      <div style={{ fontSize: 12, color: COLORS.textFaint, marginBottom: 8 }}>Ye dono abhi band hain. Pehle Meta mein templates approve karwa lein (neeche note dekhein), phir on karein.</div>
      <label style={row}><input type="checkbox" disabled={!owner} checked={!!form.auto_bill_whatsapp} onChange={(e) => setForm({ ...form, auto_bill_whatsapp: e.target.checked })} /> Bill banne ke baad customer ko WhatsApp par khud bhejein</label>
      <label style={row}><input type="checkbox" disabled={!owner} checked={!!form.auto_payment_reminders} onChange={(e) => setForm({ ...form, auto_payment_reminders: e.target.checked })} /> Baqaya yaad dahani khud bhejein, bill ke</label>
      <label style={row}><input type="checkbox" disabled={!owner} checked={!!form.auto_woo_confirmation} onChange={(e) => setForm({ ...form, auto_woo_confirmation: e.target.checked })} /> Website ke naye order par customer ko confirmation (HAAN / NAHI) khud bhejein</label>
      <label style={row}><input type="checkbox" disabled={!owner} checked={!!form.auto_winback} onChange={(e) => setForm({ ...form, auto_winback: e.target.checked })} /> Purane customers ko "naya collection" ka message khud bhejein (roz zyada se zyada 15)</label>
      <div style={row}>Customer ko <input className="mn-input" style={num} type="number" min="1" disabled={!owner} value={form.winback_days || ""} onChange={(e) => setForm({ ...form, winback_days: e.target.value })} /> din se kharidari na ki ho to purana maana jaye</div>
      <label style={row}><input type="checkbox" disabled={!owner} checked={!!form.punch_require_fingerprint} onChange={(e) => setForm({ ...form, punch_require_fingerprint: e.target.checked })} /> Hazri sirf fingerprint se lagey (bina fingerprint wali hazri band)</label>
      <div style={row}><input className="mn-input" style={num} type="number" min="1" disabled={!owner} value={form.reminder_after_days || ""} onChange={(e) => setForm({ ...form, reminder_after_days: e.target.value })} /> din baad (har itne din baad dobara, zyada se zyada 3 baar)</div>
      <div style={row}>Purana stock: <input className="mn-input" style={num} type="number" min="1" disabled={!owner} value={form.dead_stock_days || ""} onChange={(e) => setForm({ ...form, dead_stock_days: e.target.value })} /> din se na bika to alert</div>
      <div style={row}>Late payment: <input className="mn-input" style={num} type="number" min="1" disabled={!owner} value={form.late_payment_days || ""} onChange={(e) => setForm({ ...form, late_payment_days: e.target.value })} /> din se purana baqaya to alert</div>
      {owner && <button className="mn-btn" disabled={busy === "save"} onClick={save}>Save karein</button>}

      <div style={{ fontWeight: 700, fontSize: 14, margin: "18px 0 6px" }}>Weekly / Monthly PDF report</div>
      <div style={{ fontSize: 12, color: COLORS.textFaint, marginBottom: 8 }}>Har Peer ko pichle hafte ki aur har mahine ki 1 tareekh ko pichle mahine ki report khud email aur WhatsApp par aati hai.</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button className="mn-btn-ghost" disabled={!!busy} onClick={() => run("w", () => downloadReportPdf("weekly"), "Weekly report download ho gayi")}>Weekly PDF download</button>
        <button className="mn-btn-ghost" disabled={!!busy} onClick={() => run("m", () => downloadReportPdf("monthly"), "Monthly report download ho gayi")}>Monthly PDF download</button>
        {owner && <button className="mn-btn-ghost" disabled={!!busy} onClick={() => run("sw", () => sendReportNow("weekly"), (r) => `Weekly report: email ${r.email ? "gayi" : "nahi gayi"}, WhatsApp ${r.whatsapp ? "gayi" : "nahi gayi"}`)}>Weekly abhi bhejein</button>}
        {owner && <button className="mn-btn-ghost" disabled={!!busy} onClick={() => run("sm", () => sendReportNow("monthly"), (r) => `Monthly report: email ${r.email ? "gayi" : "nahi gayi"}, WhatsApp ${r.whatsapp ? "gayi" : "nahi gayi"}`)}>Monthly abhi bhejein</button>}
      </div>

      {owner && <button className="mn-btn-ghost" style={{ marginTop: 14, marginRight: 8 }} disabled={!!busy} onClick={() => run("wb", runWinbackNow, (r) => `Win-back: ${r.sent} gaye, ${r.failed} fail`)}>Purane customers ko abhi bhejein</button>}
      {owner && <button className="mn-btn-ghost" style={{ marginTop: 14 }} disabled={!!busy} onClick={() => run("rem", runRemindersNow, (r) => r.skipped ? "Reminders band hain" : `Reminders: ${r.sent} gaye, ${r.failed} fail`)}>Baqaya reminders abhi bhejein</button>}

      <div style={{ fontWeight: 700, fontSize: 14, margin: "18px 0 6px" }}>Customers ko gaye hue messages</div>
      {msgs.length === 0 ? <div style={{ fontSize: 12.5, color: COLORS.textFaint }}>Abhi koi nahi.</div> : (
        <div className="mn-tablewrap"><table className="mn-table"><thead><tr><th>Waqt</th><th>Bill</th><th>Phone</th><th>Kya</th><th>Nateeja</th></tr></thead>
          <tbody>{msgs.map((m) => <tr key={m.id}><td>{String(m.created_at).slice(0, 16).replace("T", " ")}</td><td>{m.order_no}</td><td>{m.phone}</td><td>{m.kind === "receipt" ? "Bill" : m.kind === "winback" ? "Naya collection" : "Yaad dahani"}</td><td style={{ color: m.ok ? COLORS.positive : COLORS.negative }}>{m.ok ? "Gaya" : m.detail}</td></tr>)}</tbody></table></div>
      )}
      <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 14, lineHeight: 1.6 }}>
        Note: jis customer ne pichle 24 ghante mein aap ko likha nahi, use Meta ka approved template hi bheja ja sakta hai. Railway mein <b>WHATSAPP_BILL_TEMPLATE</b> aur <b>WHATSAPP_REMINDER_TEMPLATE</b> mein template ke naam daalein. Template na ho to sada text jata hai, jo aksar customer tak nahi pahunchta.
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Inventory categories helper
function CategoryHelper({ items, update, notify, onClose }) {
  const proposals = useMemo(() => items.map((i) => ({ item: i, to: guessCategory(i) })).filter((p) => p.to && p.to !== (p.item.category || "").trim()), [items]);
  const [skip, setSkip] = useState({});
  const chosen = proposals.filter((p) => !skip[p.item.id]);
  const apply = () => {
    const map = Object.fromEntries(chosen.map((p) => [p.item.id, p.to]));
    update((list) => list.map((i) => (map[i.id] ? { ...i, category: map[i.id] } : i)));
    notify(`${chosen.length} items ki category badal di`);
    onClose();
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <div style={{ fontWeight: 700, fontSize: 15 }}>Categories theek karein</div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="mn-btn-ghost" onClick={onClose}>Wapis</button>
          <button className="mn-btn" disabled={chosen.length === 0} onClick={apply}>{chosen.length} badlein</button>
        </div>
      </div>
      <div style={{ fontSize: 12.5, color: COLORS.textFaint }}>Item ke naam (jaise "3pc unstitched") se andaza lagaya hai. Jo galat lage us ka tick hata dein. Kuch badalne se pehle yahan kuch save nahi hota.</div>
      {proposals.length === 0 ? <EmptyRow text="Kuch badalne ko nahi mila. Sab categories theek lag rahi hain." /> : (
        <div className="mn-tablewrap"><table className="mn-table"><thead><tr><th></th><th>Item</th><th>Ab</th><th>Nayi</th></tr></thead>
          <tbody>{proposals.map((p) => (
            <tr key={p.item.id}>
              <td><input type="checkbox" checked={!skip[p.item.id]} onChange={(e) => setSkip({ ...skip, [p.item.id]: !e.target.checked })} /></td>
              <td>{p.item.name}</td><td style={{ color: COLORS.textFaint }}>{p.item.category || "—"}</td><td><b>{p.to}</b></td>
            </tr>))}</tbody></table></div>
      )}
    </div>
  );
}


// ---------------------------------------------------------------- Notifications bell
function NotificationBell({ onOpen }) {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const seen = useRef(null);
  const poll = useCallback(() => {
    boardNotifications().then((list) => {
      setItems(list);
      // Phone / browser pop-up for anything new while the app is open.
      if (seen.current === null) { seen.current = new Set(list.map((x) => x.key)); return; }
      list.filter((x) => !seen.current.has(x.key)).forEach((x) => {
        seen.current.add(x.key);
        try { if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification(x.title, { body: x.detail || "", icon: "/icon-192.png" }); } catch { /* not allowed */ }
      });
    }).catch(() => {});
  }, []);
  useEffect(() => { poll(); const t = setInterval(poll, 60000); return () => clearInterval(t); }, [poll]);
  const [pushOn, setPushOn] = useState(false);
  useEffect(() => { try { navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((x) => setPushOn(!!x)).catch(() => {}); } catch { /* no service worker */ } }, []);
  const enable = async () => {
    try {
      if (typeof Notification === "undefined") return;
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return;
      const reg = await navigator.serviceWorker.ready;
      const { key } = await pushKey();
      const pad = "=".repeat((4 - (key.length % 4)) % 4);
      const raw = atob((key + pad).replace(/-/g, "+").replace(/_/g, "/"));
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)) });
      await pushSubscribe(sub.endpoint);
      setPushOn(true);
      pushTest().catch(() => {});
    } catch (e) { alert(/iP(hone|ad)/.test(navigator.userAgent) ? "iPhone par pehle Safari mein Share, phir Add to Home Screen karein, phir wahan se Munshi kholein." : `Pop-up chalu nahi hua: ${e.message}`); }
    poll();
  };
  const canAsk = typeof Notification !== "undefined" && (Notification.permission === "default" || !pushOn);
  return (
    <div style={{ position: "relative" }}>
      <button className="mn-btn-ghost" style={{ padding: "6px 9px", position: "relative" }} onClick={() => setOpen((v) => !v)} aria-label="Notifications">
        <Megaphone size={15} />
        {items.length > 0 && <span style={{ position: "absolute", top: -5, right: -5, background: COLORS.negative, color: "#fff", fontSize: 10, fontWeight: 700, borderRadius: 10, padding: "1px 5px" }}>{items.length}</span>}
      </button>
      {open && (
        <div style={{ position: "absolute", right: 0, top: "110%", width: 300, maxWidth: "88vw", maxHeight: 380, overflowY: "auto", background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: 8, zIndex: 80, boxShadow: "0 8px 24px rgba(0,0,0,.35)" }}>
          {items.length === 0 ? <div style={{ fontSize: 12.5, color: COLORS.textFaint, padding: 8 }}>Koi nayi notification nahi.</div> : items.map((x) => (
            <div key={x.key} onClick={() => { setOpen(false); onOpen && onOpen(x); }} style={{ padding: "8px 10px", borderRadius: 8, cursor: "pointer", borderLeft: `3px solid ${x.important ? COLORS.negative : COLORS.accent}`, marginBottom: 4, background: COLORS.surface2 }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{x.title}</div>
              {x.detail && <div style={{ fontSize: 11.5, color: COLORS.textFaint }}>{x.detail}</div>}
            </div>
          ))}
          {canAsk && <button className="mn-btn-ghost" style={{ width: "100%", fontSize: 12, marginTop: 4 }} onClick={enable}>App band hone par bhi pop-up chalu karein</button>}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Meeting / post chat
function BoardChat({ postId, user, notify }) {
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const last = useRef(0);
  const box = useRef(null);
  const load = useCallback(() => {
    boardMessages(postId, last.current).then((rows) => {
      if (!rows.length) return;
      last.current = rows[rows.length - 1].id;
      setMsgs((m) => [...m, ...rows]);
    }).catch(() => {});
  }, [postId]);
  useEffect(() => { last.current = 0; setMsgs([]); load(); const t = setInterval(load, 5000); return () => clearInterval(t); }, [load]);
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [msgs]);
  const send = async () => {
    const t = text.trim(); if (!t) return;
    setText("");
    try { await sendBoardMessage(postId, t); load(); } catch (e) { notify(e.message); setText(t); }
  };
  return (
    <div style={{ marginTop: 10, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: 10, background: COLORS.surface2 }}>
      <div ref={box} style={{ maxHeight: 220, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
        {msgs.length === 0 ? <div style={{ fontSize: 12, color: COLORS.textFaint }}>Abhi koi message nahi.</div> : msgs.map((m) => {
          const mine = String(m.user_id) === String(user.id);
          return (
            <div key={m.id} style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "85%", background: mine ? COLORS.accentDim : COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: "6px 10px" }}>
              {!mine && <div style={{ fontSize: 11, color: COLORS.accent, fontWeight: 600 }}>{m.user_name}</div>}
              <div style={{ fontSize: 13, whiteSpace: "pre-wrap" }}>{m.body}</div>
              <div style={{ fontSize: 10, color: COLORS.textFaint, textAlign: "right" }}>{String(m.created_at).slice(11, 16)}</div>
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
        <input className="mn-input" style={{ flex: 1 }} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Message likhein..." />
        <button className="mn-btn" onClick={send}>Bhejein</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Fingerprint attendance
const toBuf = (b64u) => { const p = b64u.replace(/-/g, "+").replace(/_/g, "/"); const bin = atob(p + "=".repeat((4 - (p.length % 4)) % 4)); return Uint8Array.from(bin, (c) => c.charCodeAt(0)).buffer; };
const fromBuf = (buf) => { let s = ""; new Uint8Array(buf).forEach((b) => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const fpSupported = () => typeof window !== "undefined" && !!window.PublicKeyCredential && !!navigator.credentials;
const clockOf = (v) => (v ? new Date(v).toLocaleTimeString("en-GB", { timeZone: "Asia/Karachi", hour: "2-digit", minute: "2-digit" }) : "—");
const hm = (mins) => `${Math.floor(mins / 60)}h ${mins % 60}m`;

function PunchPage({ user, role, notify }) {
  const isBoss = role === "owner" || role === "manager";
  const [me, setMe] = useState(null);
  const [busy, setBusy] = useState(false);
  const [day, setDay] = useState(todayISO());
  const [board, setBoard] = useState(null);
  const load = () => punchMe().then(setMe).catch((e) => notify(e.message));
  const loadBoard = () => punchDay(day).then(setBoard).catch(() => setBoard(null));
  useEffect(() => { load(); }, []);
  useEffect(() => { if (isBoss) loadBoard(); }, [day, me]);

  const register = async () => {
    setBusy(true);
    try {
      const o = await punchRegisterOptions();
      const cred = await navigator.credentials.create({ publicKey: {
        ...o, challenge: toBuf(o.challenge), user: { ...o.user, id: toBuf(o.user.id) },
        excludeCredentials: (o.excludeCredentials || []).map((c) => ({ ...c, id: toBuf(c.id) })),
      } });
      await punchRegister({ attestationObject: fromBuf(cred.response.attestationObject), clientDataJSON: fromBuf(cred.response.clientDataJSON), label: /iPhone|iPad/.test(navigator.userAgent) ? "iPhone" : /Android/.test(navigator.userAgent) ? "Android phone" : "Computer" });
      notify("Is device ka fingerprint register ho gaya"); await load();
    } catch (e) { notify(e.name === "NotAllowedError" ? "Fingerprint scan cancel ya fail ho gaya" : e.message); } finally { setBusy(false); }
  };
  const punch = async (manual) => {
    setBusy(true);
    try {
      let body;
      if (manual) body = { manual: true };
      else {
        const o = await punchOptions();
        const a = await navigator.credentials.get({ publicKey: { ...o, challenge: toBuf(o.challenge), allowCredentials: o.allowCredentials.map((c) => ({ ...c, id: toBuf(c.id) })) } });
        body = { assertion: { id: a.id, authenticatorData: fromBuf(a.response.authenticatorData), clientDataJSON: fromBuf(a.response.clientDataJSON), signature: fromBuf(a.response.signature) } };
      }
      const r = await punchSubmit(body);
      notify(`${r.kind === "in" ? "Aamad" : "Rukhsat"} lag gayi: ${clockOf(r.at)}`); await load();
    } catch (e) {
      if (e.status === 409) notify("Pehle is phone ka fingerprint register karein");
      else notify(e.name === "NotAllowedError" ? "Fingerprint scan cancel ya fail ho gaya" : e.message);
    } finally { setBusy(false); }
  };

  const box = { background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 16 };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={box}>
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>Meri hazri — {me ? me.day : ""}</div>
        {!me ? <EmptyRow text="Load ho raha hai..." /> : (<>
          {!fpSupported() && <div style={{ fontSize: 12.5, color: COLORS.negative, marginBottom: 8 }}>Is browser mein fingerprint nahi chalta. Phone ka Chrome ya Safari use karein.</div>}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "8px 0" }}>
            {me.fingerprints.length === 0
              ? <button className="mn-btn" disabled={busy || !fpSupported()} onClick={register}>Is phone ka fingerprint register karein</button>
              : <button className="mn-btn" style={{ fontSize: 15, padding: "12px 20px" }} disabled={busy || !fpSupported()} onClick={() => punch(false)}>{me.next === "in" ? "Aamad lagayein (fingerprint)" : "Rukhsat lagayein (fingerprint)"}</button>}
            {me.fingerprints.length > 0 && <button className="mn-btn-ghost" disabled={busy} onClick={register}>Dusra phone jorein</button>}
            {!me.requireFingerprint && <button className="mn-btn-ghost" disabled={busy} onClick={() => punch(true)}>Bina fingerprint ke lagayein</button>}
          </div>
          {me.fingerprints.length > 0 && <div style={{ fontSize: 11.5, color: COLORS.textFaint }}>Registered: {me.fingerprints.map((f) => f.label).join(", ")}</div>}
          {me.punches.length === 0 ? <div style={{ fontSize: 13, color: COLORS.textFaint, marginTop: 8 }}>Aaj abhi hazri nahi lagi.</div> : (
            <div className="mn-tablewrap" style={{ marginTop: 8 }}><table className="mn-table"><thead><tr><th>Kya</th><th>Waqt</th><th>Tareeqa</th></tr></thead>
              <tbody>{me.punches.map((p, i) => <tr key={i}><td>{p.kind === "in" ? "Aamad" : "Rukhsat"}</td><td>{clockOf(p.at)}</td><td>{p.method === "fingerprint" ? "Fingerprint" : "Bina fingerprint"}</td></tr>)}</tbody></table></div>
          )}
        </>)}
      </div>

      {isBoss && (
        <div style={box}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>Team ki hazri</div>
            <input type="date" className="mn-input" style={{ width: 160 }} value={day} max={todayISO()} onChange={(e) => e.target.value && setDay(e.target.value)} />
          </div>
          {!board ? <EmptyRow text="Load ho raha hai..." /> : board.people.length === 0 ? <EmptyRow text="Koi team member nahi." /> : (
            <div className="mn-tablewrap"><table className="mn-table"><thead><tr><th>Naam</th><th>Role</th><th>Pehli aamad</th><th>Aakhri rukhsat</th><th>Kul waqt</th><th>Tareeqa</th></tr></thead>
              <tbody>{board.people.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td><td>{p.role}</td>
                  <td>{p.firstIn ? clockOf(p.firstIn) : <span style={{ color: COLORS.negative }}>Nahi aaya</span>}</td>
                  <td>{p.stillIn ? <span style={{ color: COLORS.positive }}>Abhi maujood</span> : clockOf(p.lastOut)}</td>
                  <td>{p.minutes ? hm(p.minutes) : "—"}</td>
                  <td>{p.punches.length === 0 ? "—" : p.punches.every((x) => x.method === "fingerprint") ? "Fingerprint" : "Kuch bina fingerprint"}</td>
                </tr>))}</tbody></table></div>
          )}
          <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 8 }}>Ye waqt server ka hai, banda khud badal nahi sakta. Salary wali "Attendance" sheet ab bhi haath se bharti hai.</div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Physical stock count
function StockCount({ notify }) {
  const [list, setList] = useState(null);
  const [cur, setCur] = useState(null);
  const [vals, setVals] = useState({});
  const [q, setQ] = useState("");
  const [onlyGaps, setOnlyGaps] = useState(false);
  const [busy, setBusy] = useState(false);
  const loadList = () => listStockCounts().then(setList).catch((e) => notify(e.message));
  useEffect(() => { loadList(); }, []);
  const open = (id) => getStockCount(id).then((c) => { setCur(c); setVals(Object.fromEntries(c.lines.filter((l) => l.counted !== null).map((l) => [l.inventory_id, String(l.counted)]))); }).catch((e) => notify(e.message));
  const start = async () => { setBusy(true); try { const c = await startStockCount(); await open(c.id); } catch (e) { notify(e.message); } finally { setBusy(false); } };
  const save = async () => {
    const lines = Object.entries(vals).map(([inventory_id, counted]) => ({ inventory_id, counted }));
    await saveStockCountLines(cur.id, lines);
  };
  const finish = async (apply) => {
    if (apply && !window.confirm("Inventory ki quantity ginti ke mutabiq badal di jaye? Har tabdeeli History mein likhi jayegi.")) return;
    setBusy(true);
    try { await save(); const r = await finishStockCount(cur.id, apply); notify(apply ? `${r.changed} items ka stock theek kar diya` : "Count mukammal"); setCur(null); loadList(); }
    catch (e) { notify(e.message); } finally { setBusy(false); }
  };

  if (cur) {
    const rows = cur.lines.map((l) => { const v = vals[l.inventory_id]; const counted = v === undefined || v === "" ? null : Number(v); return { ...l, c: counted, diff: counted === null ? null : counted - l.expected }; });
    const done = cur.status === "done";
    const filtered = rows.filter((r) => (!q || `${r.name} ${r.sku || ""}`.toLowerCase().includes(q.toLowerCase())) && (!onlyGaps || (r.diff !== null && r.diff !== 0)));
    const counted = rows.filter((r) => r.c !== null);
    const lost = counted.filter((r) => r.diff < 0).reduce((s, r) => s + -r.diff * r.price, 0);
    const extra = counted.filter((r) => r.diff > 0).reduce((s, r) => s + r.diff * r.price, 0);
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ fontWeight: 700, fontSize: 15 }}>Stock gin'na — {String(cur.day).slice(0, 10)} {done ? "(mukammal)" : ""}</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="mn-btn-ghost" onClick={() => { setCur(null); loadList(); }}>Wapis</button>
            {!done && <button className="mn-btn-ghost" disabled={busy} onClick={async () => { try { await save(); notify("Save ho gaya"); } catch (e) { notify(e.message); } }}>Save karein</button>}
            {!done && <button className="mn-btn-ghost" disabled={busy} onClick={() => finish(false)}>Khatam (stock na badlein)</button>}
            {!done && <button className="mn-btn" disabled={busy} onClick={() => finish(true)}>Khatam aur stock theek karein</button>}
          </div>
        </div>
        <div style={{ fontSize: 12.5, color: COLORS.textDim }}>
          Gine hue: <b>{counted.length}</b> / {rows.length} · Kami ki qeemat: <b style={{ color: COLORS.negative }}>{fmt(lost)}</b> · Zyada nikla: <b style={{ color: COLORS.positive }}>{fmt(extra)}</b>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input className="mn-input" style={{ maxWidth: 260 }} placeholder="Naam ya SKU" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className={onlyGaps ? "mn-btn" : "mn-btn-ghost"} onClick={() => setOnlyGaps((v) => !v)}>Sirf farq wale</button>
        </div>
        <div className="mn-tablewrap"><table className="mn-table"><thead><tr><th>Item</th><th>App ke mutabiq</th><th>Asal ginti</th><th>Farq</th></tr></thead>
          <tbody>{filtered.map((r) => (
            <tr key={r.inventory_id}>
              <td>{r.name}{r.sku ? <span style={{ color: COLORS.textFaint, fontSize: 11 }}> · {r.sku}</span> : null}</td>
              <td>{r.expected}</td>
              <td><input className="mn-input" style={{ width: 80 }} type="number" min="0" disabled={done} value={vals[r.inventory_id] ?? ""} onChange={(e) => setVals({ ...vals, [r.inventory_id]: e.target.value })} /></td>
              <td style={{ color: r.diff === null ? COLORS.textFaint : r.diff < 0 ? COLORS.negative : r.diff > 0 ? COLORS.positive : COLORS.textDim, fontWeight: 600 }}>{r.diff === null ? "—" : r.diff > 0 ? `+${r.diff}` : r.diff}</td>
            </tr>))}</tbody></table></div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <div style={{ fontWeight: 700, fontSize: 15 }}>Stock gin'na (shelf ki asli ginti)</div>
        <button className="mn-btn" disabled={busy} onClick={start}>Nayi ginti shuru karein</button>
      </div>
      <div style={{ fontSize: 12.5, color: COLORS.textFaint }}>Shuru karte hi app ka maujooda stock note ho jata hai. Aap shelf par jaa kar asli ginti likhein, app farq aur us ki qeemat dikhata hai. Chahein to ginti ke mutabiq stock theek bhi kar sakte hain. Ginti ke dauran bikri na karein, warna farq ghalat aayega.</div>
      {!list ? <EmptyRow text="Load ho raha hai..." /> : list.length === 0 ? <EmptyRow text="Abhi koi ginti nahi hui." /> : (
        <div className="mn-tablewrap"><table className="mn-table"><thead><tr><th>Tareekh</th><th>Items</th><th>Gine gaye</th><th>Farq ki qeemat</th><th>Halat</th><th></th></tr></thead>
          <tbody>{list.map((c) => (
            <tr key={c.id}>
              <td>{String(c.day).slice(0, 10)}</td><td>{c.items}</td><td>{c.counted_items}</td>
              <td style={{ color: c.gap_value < 0 ? COLORS.negative : COLORS.text }}>{fmt(c.gap_value)}</td>
              <td>{c.status === "done" ? (c.applied ? "Mukammal, stock theek kiya" : "Mukammal") : "Jari"}</td>
              <td><button className="mn-btn-ghost" style={{ fontSize: 12, padding: "4px 10px" }} onClick={() => open(c.id)}>{c.status === "done" ? "Dekhein" : "Jari rakhein"}</button>
                {c.status === "open" && <button className="mn-btn-ghost" style={{ fontSize: 12, padding: "4px 10px", color: COLORS.negative }} onClick={async () => { if (window.confirm("Ye ginti delete karein?")) { await deleteStockCount(c.id).catch((e) => notify(e.message)); loadList(); } }}>Delete</button>}</td>
            </tr>))}</tbody></table></div>
      )}
    </div>
  );
}


// ---------------------------------------------------------------- Two-factor + Cloudinary panels (Settings)
function SecurityPanel({ role, notify }) {
  const [st, setSt] = useState(null);
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState(null);
  const [pw, setPw] = useState("");
  const load = () => twoFaStatus().then(setSt).catch(() => setSt(null));
  useEffect(() => { load(); }, []);
  if (!st) return null;
  const box = { background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 16, marginTop: 16 };
  const go = async (fn, after) => { try { const r = await fn(); if (after) after(r); await load(); } catch (e) { notify(e.message); } };
  return (
    <div style={box}>
      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>Dohra lock (2FA) {st.enabled ? "— chalu hai" : "— band hai"}</div>
      <div style={{ fontSize: 12, color: COLORS.textFaint, marginBottom: 8 }}>Password ke baad phone ki Authenticator app (Google ya Microsoft Authenticator) ka 6 hindson wala code bhi maanga jata hai. Owner ke liye sab se zaroori hai.</div>
      {codes && (
        <div style={{ background: COLORS.accentDim, border: `1px solid ${COLORS.accent}`, borderRadius: 8, padding: 10, marginBottom: 10 }}>
          <b style={{ fontSize: 13 }}>Recovery codes. Abhi kisi safe jagah likh lein, ye dobara nahi dikhenge.</b>
          <div style={{ fontFamily: "monospace", fontSize: 14, marginTop: 6, columns: 2 }}>{codes.map((c) => <div key={c}>{c}</div>)}</div>
          <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 6 }}>Phone kho jaye to inme se ek code login par code ki jagah likh sakte hain (har code ek baar chalta hai).</div>
          <button className="mn-btn-ghost" style={{ marginTop: 8 }} onClick={() => setCodes(null)}>Likh liye</button>
        </div>
      )}
      {!st.enabled && !setup && <button className="mn-btn" onClick={() => go(twoFaSetup, setSetup)}>2FA shuru karein</button>}
      {!st.enabled && setup && (
        <div>
          <div style={{ fontSize: 13, marginBottom: 6 }}>1. Authenticator app kholein, "Add account" aur "Enter a setup key" chunein.<br />2. Account ka naam Munshi likhein, aur ye key daalein (time based):</div>
          <div style={{ fontFamily: "monospace", fontSize: 15, background: COLORS.surface2, padding: 10, borderRadius: 8, wordBreak: "break-all", margin: "6px 0" }}>{setup.secret}</div>
          <div style={{ fontSize: 13, margin: "8px 0 4px" }}>3. App jo 6 hindson ka code dikhaye wo yahan likhein:</div>
          <div style={{ display: "flex", gap: 8 }}>
            <input className="mn-input" style={{ width: 130 }} inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456" />
            <button className="mn-btn" onClick={() => go(() => twoFaEnable(code), (r) => { setCodes(r.recoveryCodes); setSetup(null); setCode(""); notify("2FA chalu ho gaya"); })}>Chalu karein</button>
          </div>
        </div>
      )}
      {st.enabled && (
        <div>
          <div style={{ fontSize: 12.5, color: COLORS.textDim, marginBottom: 8 }}>Bache hue recovery codes: {st.recoveryLeft}</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input className="mn-input" style={{ width: 160 }} type="password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} />
            <input className="mn-input" style={{ width: 120 }} inputMode="numeric" placeholder="App ka code" value={code} onChange={(e) => setCode(e.target.value)} />
            <button className="mn-btn-ghost" onClick={() => go(() => twoFaDisable(pw, code), () => { setPw(""); setCode(""); notify("2FA band kar diya"); })}>2FA band karein</button>
          </div>
        </div>
      )}
    </div>
  );
}

function MediaPanel({ notify }) {
  const [st, setSt] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = () => mediaStatus().then(setSt).catch(() => setSt(null));
  useEffect(() => { load(); }, []);
  if (!st) return null;
  const inDb = Object.values(st.tables).reduce((s, t) => s + t.in_db, 0);
  const onCloud = Object.values(st.tables).reduce((s, t) => s + t.on_cloud, 0);
  const migrate = async () => {
    setBusy(true);
    try {
      let left = inDb, guard = 0;
      while (left > 0 && guard++ < 60) {
        const r = await mediaMigrate();
        left = Object.values(r.left).reduce((a, b) => a + b, 0);
        if (r.moved === 0) { if (r.lastError) notify(`Ruk gaya: ${r.lastError}`); break; }
      }
      notify(left === 0 ? "Sab photos Cloudinary par chali gayi" : `${left} photos abhi baqi hain`);
    } catch (e) { notify(e.message); } finally { setBusy(false); load(); }
  };
  const box = { background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 16, marginTop: 16 };
  return (
    <div style={box}>
      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>Photos ki jagah (Cloudinary)</div>
      {!st.configured ? (
        <div style={{ fontSize: 12.5, color: COLORS.textFaint }}>Abhi band hai. Cloudinary ka free account bana kar Railway Variables mein <b>CLOUDINARY_CLOUD_NAME</b>, <b>CLOUDINARY_API_KEY</b> aur <b>CLOUDINARY_API_SECRET</b> daalein. Phir nayi photos khud wahan jayengi.</div>
      ) : (
        <>
          <div style={{ fontSize: 12.5, color: COLORS.textDim, marginBottom: 8 }}>Database mein: <b>{inDb}</b> photos · Cloudinary par: <b>{onCloud}</b></div>
          {inDb > 0 && <button className="mn-btn" disabled={busy} onClick={migrate}>{busy ? "Photos ja rahi hain..." : "Purani photos Cloudinary par bhejein"}</button>}
          <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 8 }}>Har photo pehle upload hoti hai, tabhi database se hat'ti hai. Bill ki photos (purchase aur supplier return) abhi database mein hi rehti hain.</div>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Commission & target
function Commissions({ role, notify }) {
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [data, setData] = useState(null);
  const [edit, setEdit] = useState({});
  const load = () => getCommissions(month).then((d) => { setData(d); setEdit({}); }).catch((e) => notify(e.message));
  useEffect(() => { setData(null); load(); }, [month]);
  const owner = role === "owner";
  const save = async (p) => {
    const e = edit[p.id] || {};
    try { await saveCommission(p.id, e.target ?? p.target, e.pct ?? p.pct); notify("Save ho gaya"); load(); } catch (err) { notify(err.message); }
  };
  const total = data ? data.people.reduce((s, p) => s + p.commission, 0) : 0;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <div style={{ fontWeight: 700, fontSize: 15 }}>Commission aur target</div>
        <input type="month" className="mn-input" style={{ width: 160 }} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
      </div>
      <div style={{ fontSize: 12.5, color: COLORS.textFaint }}>Sale usi ke naam lagti hai jis ne bechi (bill par "Sold by"). Wapis aaye hue orders sale mein nahi gine jate. Commission = sale ka % jo aap tay karein.</div>
      {!data ? <EmptyRow text="Load ho raha hai..." /> : data.people.length === 0 ? <EmptyRow text="Koi team member nahi." /> : (
        <div className="mn-tablewrap"><table className="mn-table"><thead><tr><th>Naam</th><th>Sale</th><th>Bills</th><th>Target</th><th>Poora hua</th><th>Commission %</th><th>Commission</th>{owner && <th></th>}</tr></thead>
          <tbody>{data.people.map((p) => (
            <tr key={p.id}>
              <td>{p.name} <span style={{ color: COLORS.textFaint, fontSize: 11 }}>{p.role}</span></td>
              <td>{fmt(p.sales)}</td><td>{p.bills}</td>
              <td>{owner ? <input className="mn-input" style={{ width: 100 }} type="number" min="0" value={edit[p.id]?.target ?? p.target} onChange={(e) => setEdit({ ...edit, [p.id]: { ...edit[p.id], target: e.target.value } })} /> : fmt(p.target)}</td>
              <td style={{ color: p.achieved === null ? COLORS.textFaint : p.achieved >= 100 ? COLORS.positive : COLORS.text, fontWeight: 600 }}>{p.achieved === null ? "—" : `${p.achieved}%`}</td>
              <td>{owner ? <input className="mn-input" style={{ width: 70 }} type="number" min="0" max="100" step="0.5" value={edit[p.id]?.pct ?? p.pct} onChange={(e) => setEdit({ ...edit, [p.id]: { ...edit[p.id], pct: e.target.value } })} /> : `${p.pct}%`}</td>
              <td><b>{fmt(p.commission)}</b></td>
              {owner && <td><button className="mn-btn-ghost" style={{ fontSize: 12, padding: "4px 10px" }} disabled={!edit[p.id]} onClick={() => save(p)}>Save</button></td>}
            </tr>))}</tbody></table></div>
      )}
      {data && <div style={{ fontSize: 13 }}>Is mahine ki kul commission: <b>{fmt(total)}</b></div>}
    </div>
  );
}

function MyTarget() {
  const [d, setD] = useState(null);
  useEffect(() => { getMyCommission(todayISO().slice(0, 7)).then(setD).catch(() => {}); }, []);
  if (!d || !d.me) return null;
  const m = d.me;
  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: 12, marginBottom: 10 }}>
      <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 6 }}>Is mahine meri sale</div>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 13 }}>
        <span>Sale: <b>{fmt(m.sales)}</b></span><span>Bills: <b>{m.bills}</b></span>
        {m.target > 0 && <span>Target: <b>{fmt(m.target)}</b> ({m.achieved}%)</span>}
        {m.pct > 0 && <span>Commission: <b>{fmt(m.commission)}</b></span>}
      </div>
      {m.target > 0 && <div style={{ height: 6, background: COLORS.surface2, borderRadius: 4, marginTop: 8 }}><div style={{ height: 6, width: `${Math.min(100, m.achieved)}%`, background: m.achieved >= 100 ? COLORS.positive : COLORS.accent, borderRadius: 4 }} /></div>}
    </div>
  );
}

// ---------------------------------------------------------------- Supplier ledger
function SupplierLedger({ notify }) {
  const [rows, setRows] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [detail, setDetail] = useState(null);
  useEffect(() => { getSupplierLedger().then(setRows).catch((e) => notify(e.message)); }, []);
  const show = (id) => {
    if (openId === id) { setOpenId(null); return; }
    setOpenId(id); setDetail(null);
    getSupplierLedgerDetail(id).then(setDetail).catch((e) => notify(e.message));
  };
  const owe = rows ? rows.reduce((s, r) => s + Math.max(0, r.net), 0) : 0;
  const back = rows ? rows.reduce((s, r) => s + Math.max(0, -r.net), 0) : 0;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ fontWeight: 700, fontSize: 15 }}>Supplier ka hisaab</div>
      <div style={{ fontSize: 12.5, color: COLORS.textFaint }}>Sirf "Received" purchases gine jate hain. Net = jo hum ne dena hai minus jo supplier se refund aana hai.</div>
      {rows && <div style={{ fontSize: 13 }}>Kul humne dena: <b style={{ color: COLORS.negative }}>{fmt(owe)}</b> · Kul supplier ne dena: <b style={{ color: COLORS.positive }}>{fmt(back)}</b></div>}
      {!rows ? <EmptyRow text="Load ho raha hai..." /> : rows.length === 0 ? <EmptyRow text="Koi supplier nahi." /> : (
        <div className="mn-tablewrap"><table className="mn-table"><thead><tr><th>Supplier</th><th>Maal liya</th><th>Ada kiya</th><th>Baqaya (humne dena)</th><th>Wapis kiya</th><th>Refund aana</th><th>Net</th><th>Aakhri khareed</th><th></th></tr></thead>
          <tbody>{rows.map((r) => (
            <Fragment key={r.id}>
              <tr>
                <td>{r.name}{r.city ? <span style={{ color: COLORS.textFaint, fontSize: 11 }}> · {r.city}</span> : null}</td>
                <td>{fmt(r.bought)}</td><td>{fmt(r.paid)}</td>
                <td style={{ color: r.unpaid > 0 ? COLORS.negative : COLORS.text }}>{fmt(r.unpaid)}</td>
                <td>{fmt(r.returned)}</td><td style={{ color: r.refundDue > 0 ? COLORS.accent : COLORS.text }}>{fmt(r.refundDue)}</td>
                <td><b style={{ color: r.net > 0 ? COLORS.negative : r.net < 0 ? COLORS.positive : COLORS.text }}>{fmt(r.net)}</b></td>
                <td>{r.lastBuy || "—"}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <button className="mn-btn-ghost" style={{ fontSize: 12, padding: "4px 10px" }} onClick={() => show(r.id)}>{openId === r.id ? "Band" : "Tafseel"}</button>
                  {r.phone && r.refundDue > 0 && <a className="mn-btn-ghost" style={{ fontSize: 12, padding: "4px 10px", textDecoration: "none", marginLeft: 6 }} target="_blank" rel="noreferrer" href={`https://wa.me/${String(r.phone).replace(/[^\d]/g, "").replace(/^0/, "92")}?text=${encodeURIComponent(`Assalam o Alaikum ${r.name}, humari wapis kiye hue maal ka Rs ${Math.round(r.refundDue)} refund abhi baqi hai. Meherbani karke bhej dein. Shukriya.`)}`}>Refund yaad dilayein</a>}
                </td>
              </tr>
              {openId === r.id && (
                <tr><td colSpan={9} style={{ background: COLORS.surface2 }}>
                  {!detail ? "Load ho raha hai..." : (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px,1fr))", gap: 12, fontSize: 12.5 }}>
                      <div><b>Purchases</b>{detail.purchases.length === 0 ? <div style={{ color: COLORS.textFaint }}>Koi nahi</div> : detail.purchases.map((p) => <div key={p.id}>{p.date} · {p.ref} · {fmt(p.total)} (ada {fmt(p.amount_paid)}) · {p.status}</div>)}</div>
                      <div><b>Wapis</b>{detail.returns.length === 0 ? <div style={{ color: COLORS.textFaint }}>Koi nahi</div> : detail.returns.map((p) => <div key={p.id}>{p.date} · {p.ref || "—"} · {fmt(p.total)} (refund mila {fmt(p.refund_amount)}) · {p.status}</div>)}</div>
                    </div>
                  )}
                </td></tr>
              )}
            </Fragment>))}</tbody></table></div>
      )}
    </div>
  );
}


// ---------------------------------------------------------------- Customers who still owe money
function PendingPayments({ notify }) {
  const [rows, setRows] = useState(null);
  const [pick, setPick] = useState({});
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(true);
  const load = () => getPendingPayments().then((r) => { setRows(r); setPick(Object.fromEntries(r.filter((c) => !c.lastReminder || Date.now() - new Date(c.lastReminder).getTime() > 2 * 86400000).map((c) => [c.phone, true]))); }).catch(() => setRows([]));
  useEffect(() => { load(); }, []);
  if (!rows || rows.length === 0) return null;
  const chosen = rows.filter((c) => pick[c.phone]);
  const total = rows.reduce((s, c) => s + c.due, 0);
  const send = async () => {
    if (!window.confirm(`${chosen.length} customers ko baqaya ka WhatsApp message bheja jaye?`)) return;
    setBusy(true);
    try {
      const r = await sendPendingReminders(chosen.map((c) => c.phone));
      notify(`${r.sent} gaye, ${r.failed} fail, ${r.skipped} chhor diye (2 din mein ja chuke)${r.lastError ? `. Wajah: ${r.lastError}` : ""}`);
      load();
    } catch (e) { notify(e.message); } finally { setBusy(false); }
  };
  const manual = (c) => `https://wa.me/${String(c.phone).replace(/[^\d]/g, "").replace(/^0/, "92")}?text=${encodeURIComponent(c.text)}`;
  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: "14px 18px", marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <div style={{ fontWeight: 700, fontSize: 14 }}>Baqaya wale customers ({rows.length}) · kul {fmt(total)}</div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="mn-btn-ghost" style={{ fontSize: 12, padding: "5px 10px" }} onClick={() => setOpen((v) => !v)}>{open ? "Chhupayein" : "Dekhein"}</button>
          {open && <button className="mn-btn" style={{ fontSize: 12.5 }} disabled={busy || chosen.length === 0} onClick={send}>{busy ? "Ja rahe hain..." : `Chune hue ${chosen.length} ko WhatsApp bhejein`}</button>}
        </div>
      </div>
      {open && (
        <div className="mn-tablewrap" style={{ marginTop: 10 }}><table className="mn-table"><thead><tr><th></th><th>Customer</th><th>Bills</th><th>Baqaya</th><th>Kitne din purana</th><th>Aakhri yaad dahani</th><th></th></tr></thead>
          <tbody>{rows.map((c) => (
            <tr key={c.phone}>
              <td><input type="checkbox" checked={!!pick[c.phone]} onChange={(e) => setPick({ ...pick, [c.phone]: e.target.checked })} /></td>
              <td>{c.customer}<div style={{ fontSize: 11, color: COLORS.textFaint }}>{c.phone}</div></td>
              <td>{c.bills}</td><td><b style={{ color: COLORS.negative }}>{fmt(c.due)}</b></td>
              <td style={{ color: c.days >= 15 ? COLORS.negative : COLORS.text }}>{c.days} din</td>
              <td style={{ fontSize: 12, color: COLORS.textFaint }}>{c.lastReminder ? String(c.lastReminder).slice(0, 10) : "kabhi nahi"}</td>
              <td style={{ whiteSpace: "nowrap" }}>
                <a className="mn-btn-ghost" style={{ fontSize: 12, padding: "4px 10px", textDecoration: "none" }} target="_blank" rel="noreferrer" href={manual(c)}>WhatsApp khol kar</a>
                <button className="mn-btn-ghost" style={{ fontSize: 12, padding: "4px 10px", marginLeft: 6 }} onClick={() => downloadStatementPdf(c.phone).catch((e) => notify(e.message))}>PDF</button>
              </td>
            </tr>))}</tbody></table></div>
      )}
      <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 8 }}>Message mein har bill ke items, qeemat, ada shuda aur baqaya likha hota hai, saath mein PDF hisaab bhi. Ek customer ke sab bills ka ek hi message jata hai. Jise pichle 2 din mein message gaya ho use dobara nahi jata. "WhatsApp khol kar" mein poori tafseel likhi hui khulti hai; PDF alag se "PDF" button se utar kar attach kar lein.</div>
    </div>
  );
}
