import React, {
  useState, useEffect, useCallback, useMemo, useRef,
  createContext, useContext, useReducer, Suspense,
  Component
} from "react";
import { createSlice, configureStore } from "@reduxjs/toolkit";
import { Provider, useSelector, useDispatch } from "react-redux";
import {
  BrowserRouter, Routes, Route, Link, useNavigate,
  Navigate, useLocation
} from "react-router-dom";
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from "recharts";

/* ═══════════════════════════════════════════════════
   CONSTANTS & MOCK DATA
═══════════════════════════════════════════════════ */

const STOCK_KEY = import.meta.env.VITE_STOCK_KEY || "";

const MOCK_STOCKS = {
  AAPL: { symbol: "AAPL", name: "Apple Inc.",        price: 189.84, change: 2.31,  pct: 1.23,  mktCap: "2.95T", pe: 29.4, sector: "Technology" },
  MSFT: { symbol: "MSFT", name: "Microsoft Corp.",   price: 415.32, change: -1.87, pct: -0.45, mktCap: "3.09T", pe: 35.1, sector: "Technology" },
  GOOGL:{ symbol: "GOOGL",name: "Alphabet Inc.",     price: 176.49, change: 3.12,  pct: 1.80,  mktCap: "2.21T", pe: 23.7, sector: "Technology" },
  AMZN: { symbol: "AMZN", name: "Amazon.com Inc.",   price: 198.73, change: -0.54, pct: -0.27, mktCap: "2.11T", pe: 43.2, sector: "Consumer"   },
  TSLA: { symbol: "TSLA", name: "Tesla Inc.",        price: 177.58, change: 8.44,  pct: 4.98,  mktCap: "565B",  pe: 56.8, sector: "Auto/EV"    },
  NVDA: { symbol: "NVDA", name: "NVIDIA Corp.",      price: 875.39, change: 22.11, pct: 2.59,  mktCap: "2.16T", pe: 73.1, sector: "Technology" },
  META: { symbol: "META", name: "Meta Platforms",    price: 527.14, change: -3.22, pct: -0.61, mktCap: "1.34T", pe: 28.9, sector: "Technology" },
  JPM:  { symbol: "JPM",  name: "JPMorgan Chase",    price: 205.11, change: 1.09,  pct: 0.53,  mktCap: "593B",  pe: 12.1, sector: "Finance"    },
  JNJ:  { symbol: "JNJ",  name: "Johnson & Johnson", price: 147.22, change: -0.33, pct: -0.22, mktCap: "354B",  pe: 15.7, sector: "Healthcare" },
  V:    { symbol: "V",    name: "Visa Inc.",          price: 276.89, change: 0.78,  pct: 0.28,  mktCap: "571B",  pe: 30.2, sector: "Finance"    },
};

const generateCandleData = (base, days = 30) =>
  Array.from({ length: days }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (days - i));
    const noise = (Math.random() - 0.49) * base * 0.03;
    base = +(base + noise).toFixed(2);
    return {
      date: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      price: base,
      volume: Math.floor(Math.random() * 80000000 + 20000000),
    };
  });

const SECTOR_DATA = [
  { name: "Technology", value: 32, color: "#6366f1" },
  { name: "Finance",    value: 18, color: "#22d3ee" },
  { name: "Healthcare", value: 14, color: "#34d399" },
  { name: "Consumer",   value: 12, color: "#f59e0b" },
  { name: "Auto/EV",    value: 10, color: "#f87171" },
  { name: "Other",      value: 14, color: "#94a3b8" },
];

const MARKET_INDICES = [
  { name: "S&P 500",   value: "5,308.15",  change: "+0.74%", up: true  },
  { name: "NASDAQ",    value: "18,742.60", change: "+1.12%", up: true  },
  { name: "DOW JONES", value: "39,387.76", change: "-0.18%", up: false },
  { name: "VIX",       value: "13.42",     change: "-2.31%", up: false },
];

/* ═══════════════════════════════════════════════════
   REDUX STORE
═══════════════════════════════════════════════════ */

const watchlistSlice = createSlice({
  name: "watchlist",
  initialState: { items: ["AAPL", "TSLA", "NVDA"], alerts: {} },
  reducers: {
    addToWatchlist:      (s, a) => { if (!s.items.includes(a.payload)) s.items.push(a.payload); },
    removeFromWatchlist: (s, a) => { s.items = s.items.filter(x => x !== a.payload); },
    setAlert:            (s, a) => { s.alerts[a.payload.symbol] = a.payload.price; },
    removeAlert:         (s, a) => { delete s.alerts[a.payload]; },
  },
});

const themeSlice = createSlice({
  name: "theme",
  initialState: { dark: true },
  reducers: { toggleTheme: s => { s.dark = !s.dark; } },
});

const store = configureStore({
  reducer: {
    watchlist: watchlistSlice.reducer,
    theme: themeSlice.reducer,
  },
});

const { addToWatchlist, removeFromWatchlist, setAlert, removeAlert } = watchlistSlice.actions;
const { toggleTheme } = themeSlice.actions;

/* ═══════════════════════════════════════════════════
   AUTH CONTEXT
═══════════════════════════════════════════════════ */

const AuthContext = createContext(null);

const USERS = {
  "admin@stockpulse.io": { password: "Admin@123", role: "admin",  name: "Alex Morgan" },
  "user@stockpulse.io":  { password: "User@123",  role: "viewer", name: "Sam Rivera"  },
};

function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem("sp_user")); } catch { return null; }
  });

  const login = (email, password) => {
    const u = USERS[email];
    if (u && u.password === password) {
      const session = { email, role: u.role, name: u.name };
      sessionStorage.setItem("sp_user", JSON.stringify(session));
      setUser(session);
      return true;
    }
    return false;
  };

  const logout = () => { sessionStorage.removeItem("sp_user"); setUser(null); };

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}

const useAuth = () => useContext(AuthContext);

/* ═══════════════════════════════════════════════════
   ERROR BOUNDARY
═══════════════════════════════════════════════════ */

class ErrorBoundary extends Component {
  state = { hasError: false, error: null };
  static getDerivedStateFromError(e) { return { hasError: true, error: e }; }
  render() {
    if (this.state.hasError)
      return (
        <div className="flex flex-col items-center justify-center h-64 gap-4">
          <div className="text-5xl">⚠️</div>
          <p className="text-red-400 font-mono text-sm">{this.state.error?.message}</p>
          <button
            onClick={() => this.setState({ hasError: false, error: null })}
            className="px-4 py-2 bg-indigo-600 rounded-lg text-white text-sm hover:bg-indigo-700"
          >Retry</button>
        </div>
      );
    return this.props.children;
  }
}

/* ═══════════════════════════════════════════════════
   UTILITY HOOKS
═══════════════════════════════════════════════════ */

function useDebounce(value, delay = 400) {
  const [dv, setDv] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDv(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return dv;
}

function useRealTimeRefresh(intervalMs = 30000) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return tick;
}

/* ═══════════════════════════════════════════════════
   SMALL REUSABLE COMPONENTS
═══════════════════════════════════════════════════ */

const Badge = ({ children, color = "indigo" }) => {
  const map = {
    indigo: "bg-indigo-900/50 text-indigo-300 border-indigo-700",
    green:  "bg-green-900/50  text-green-300  border-green-700",
    red:    "bg-red-900/50    text-red-300    border-red-700",
    amber:  "bg-amber-900/50  text-amber-300  border-amber-700",
    cyan:   "bg-cyan-900/50   text-cyan-300   border-cyan-700",
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs border font-mono ${map[color] || map.indigo}`}>
      {children}
    </span>
  );
};

const StatCard = ({ label, value, sub, up }) => (
  <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-4 flex flex-col gap-1">
    <span className="text-xs text-gray-400 font-mono uppercase tracking-widest">{label}</span>
    <span className="text-2xl font-bold text-white font-mono">{value}</span>
    {sub !== undefined && (
      <span className={`text-sm font-mono ${up ? "text-green-400" : "text-red-400"}`}>{sub}</span>
    )}
  </div>
);

const Sparkline = ({ data, color }) => (
  <ResponsiveContainer width="100%" height={50}>
    <LineChart data={data}>
      <Line type="monotone" dataKey="price" stroke={color} dot={false} strokeWidth={1.5} />
    </LineChart>
  </ResponsiveContainer>
);

/* ═══════════════════════════════════════════════════
   STOCK CARD
═══════════════════════════════════════════════════ */

const StockCard = React.memo(({ symbol, onClick }) => {
  const dispatch = useDispatch();
  const watchlist = useSelector(s => s.watchlist.items);
  const stock = MOCK_STOCKS[symbol] || { symbol, name: symbol, price: 0, change: 0, pct: 0 };
  const inWL = watchlist.includes(symbol);
  const up = stock.change >= 0;
  const sparkData = useMemo(() => generateCandleData(stock.price - stock.change * 5), [symbol]);

  return (
    <div
      className="bg-gray-800/70 border border-gray-700/50 rounded-xl p-4 cursor-pointer hover:border-indigo-500/60 transition-all hover:shadow-lg hover:shadow-indigo-900/20"
      onClick={() => onClick(symbol)}
    >
      <div className="flex justify-between items-start mb-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-white font-mono text-lg">{symbol}</span>
            <Badge color="cyan">{stock.sector}</Badge>
          </div>
          <p className="text-xs text-gray-400 mt-0.5 truncate max-w-[140px]">{stock.name}</p>
        </div>
        <button
          onClick={e => { e.stopPropagation(); dispatch(inWL ? removeFromWatchlist(symbol) : addToWatchlist(symbol)); }}
          className={`text-lg transition-colors ${inWL ? "text-yellow-400 hover:text-yellow-300" : "text-gray-600 hover:text-yellow-400"}`}
          title={inWL ? "Remove from watchlist" : "Add to watchlist"}
        >★</button>
      </div>
      <Sparkline data={sparkData} color={up ? "#4ade80" : "#f87171"} />
      <div className="flex justify-between items-end mt-2">
        <span className="text-xl font-bold text-white font-mono">${stock.price.toFixed(2)}</span>
        <span className={`text-sm font-mono font-bold ${up ? "text-green-400" : "text-red-400"}`}>
          {up ? "▲" : "▼"} {Math.abs(stock.pct).toFixed(2)}%
        </span>
      </div>
    </div>
  );
});

/* ═══════════════════════════════════════════════════
   MARKET TICKER
═══════════════════════════════════════════════════ */

const MarketTicker = () => {
  const tick = useRealTimeRefresh(15000);
  return (
    <div className="bg-gray-900 border-b border-gray-800 px-4 py-1.5 flex gap-8 overflow-x-auto scrollbar-none">
      {MARKET_INDICES.map(idx => (
        <div key={idx.name} className="flex items-center gap-2 shrink-0">
          <span className="text-gray-400 text-xs font-mono">{idx.name}</span>
          <span className="text-white text-sm font-mono font-bold">{idx.value}</span>
          <span className={`text-xs font-mono ${idx.up ? "text-green-400" : "text-red-400"}`}>{idx.change}</span>
        </div>
      ))}
      <div className="ml-auto shrink-0 flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse inline-block"></span>
        <span className="text-gray-500 text-xs font-mono">LIVE · refresh #{tick}</span>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════
   STOCK DETAIL MODAL
═══════════════════════════════════════════════════ */

function StockDetailModal({ symbol, onClose }) {
  const stock = MOCK_STOCKS[symbol];
  const [chartData] = useState(() => generateCandleData(stock?.price || 100, 60));
  const [period, setPeriod] = useState(30);
  const [aiInsight, setAiInsight] = useState("");
  const [loadingAI, setLoadingAI] = useState(false);
  const dispatch = useDispatch();
  const watchlist = useSelector(s => s.watchlist.items);
  const inWL = watchlist.includes(symbol);
  const up = (stock?.change ?? 0) >= 0;

  const visibleData = chartData.slice(-period);

  const fetchAIInsight = async () => {
    if (!CLAUDE_KEY) {
      setAiInsight("Add VITE_CLAUDE_KEY to your .env file for AI insights.");
      return;
    }
    setLoadingAI(true);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": CLAUDE_KEY,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 300,
          messages: [{
            role: "user",
            content: `Give a 3-sentence investment insight for ${symbol} (${stock?.name}). Current price: $${stock?.price}, change: ${stock?.pct}%, P/E: ${stock?.pe}, Sector: ${stock?.sector}. Be concise and balanced, mentioning one risk.`,
          }],
        }),
      });
      const data = await res.json();
      setAiInsight(data.content?.[0]?.text || "Could not retrieve insight.");
    } catch {
      setAiInsight("AI insight unavailable.");
    } finally {
      setLoadingAI(false);
    }
  };

  if (!stock) return null;

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-gray-900 border border-gray-700 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex justify-between items-start p-6 border-b border-gray-800">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-bold text-white font-mono">{symbol}</h2>
              <Badge color={up ? "green" : "red"}>{up ? "▲" : "▼"} {Math.abs(stock.pct).toFixed(2)}%</Badge>
              <Badge color="cyan">{stock.sector}</Badge>
            </div>
            <p className="text-gray-400 text-sm mt-1">{stock.name}</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => dispatch(inWL ? removeFromWatchlist(symbol) : addToWatchlist(symbol))}
              className={`px-3 py-1.5 rounded-lg text-sm font-mono border transition-colors ${inWL ? "border-yellow-600 text-yellow-400 bg-yellow-900/20" : "border-gray-600 text-gray-400 hover:border-yellow-600 hover:text-yellow-400"}`}
            >{inWL ? "★ Watching" : "☆ Watch"}</button>
            <button onClick={onClose} className="text-gray-400 hover:text-white text-xl px-2">✕</button>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-6">
          <StatCard label="Price"     value={`$${stock.price.toFixed(2)}`} sub={`${up ? "+" : ""}${stock.change.toFixed(2)}`} up={up} />
          <StatCard label="Mkt Cap"   value={stock.mktCap} />
          <StatCard label="P/E Ratio" value={stock.pe} />
          <StatCard label="Volume"    value="52.4M" sub="avg 48.1M" up={true} />
        </div>

        {/* Chart */}
        <div className="px-6 pb-2">
          <div className="flex gap-2 mb-3">
            {[7, 14, 30, 60].map(d => (
              <button key={d} onClick={() => setPeriod(d)}
                className={`px-3 py-1 rounded-lg text-xs font-mono transition-colors ${period === d ? "bg-indigo-600 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"}`}
              >{d}D</button>
            ))}
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={visibleData}>
              <defs>
                <linearGradient id="priceGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor={up ? "#4ade80" : "#f87171"} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={up ? "#4ade80" : "#f87171"} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="date" tick={{ fill: "#9ca3af", fontSize: 10, fontFamily: "monospace" }} tickLine={false} />
              <YAxis domain={["auto", "auto"]} tick={{ fill: "#9ca3af", fontSize: 10, fontFamily: "monospace" }} tickLine={false} tickFormatter={v => `$${v}`} />
              <Tooltip
                contentStyle={{ background: "#1f2937", border: "1px solid #374151", borderRadius: 8, fontFamily: "monospace" }}
                labelStyle={{ color: "#9ca3af" }}
                itemStyle={{ color: up ? "#4ade80" : "#f87171" }}
              />
              <Area type="monotone" dataKey="price" stroke={up ? "#4ade80" : "#f87171"} fill="url(#priceGrad)" strokeWidth={2} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Volume Bar */}
        <div className="px-6 pb-4">
          <p className="text-xs text-gray-500 font-mono mb-1">VOLUME</p>
          <ResponsiveContainer width="100%" height={60}>
            <BarChart data={visibleData}>
              <Bar dataKey="volume" fill="#6366f1" opacity={0.6} radius={[2, 2, 0, 0]} />
              <XAxis hide /><YAxis hide />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* AI Insight */}
        <div className="mx-6 mb-6 bg-indigo-950/40 border border-indigo-800/40 rounded-xl p-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs text-indigo-400 font-mono uppercase tracking-widest">⚡ AI Insight</span>
            <button onClick={fetchAIInsight} disabled={loadingAI}
              className="text-xs bg-indigo-700 hover:bg-indigo-600 text-white px-3 py-1 rounded-lg font-mono transition-colors disabled:opacity-50"
            >{loadingAI ? "Analyzing..." : "Analyze"}</button>
          </div>
          <p className="text-gray-300 text-sm leading-relaxed">
            {aiInsight || "Click Analyze for an AI-powered investment insight on this stock."}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   SEARCH + FILTER BAR
═══════════════════════════════════════════════════ */

function SearchBar({ query, setQuery, sector, setSector, sort, setSort }) {
  const sectors = ["All", ...new Set(Object.values(MOCK_STOCKS).map(s => s.sector))];
  return (
    <div className="flex flex-wrap gap-3 items-center">
      <div className="relative flex-1 min-w-[12rem]">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">🔍</span>
        <input
          type="text" placeholder="Search stocks..."
          value={query} onChange={e => setQuery(e.target.value)}
          className="w-full bg-gray-800 border border-gray-700 rounded-xl pl-9 pr-4 py-2 text-white text-sm font-mono placeholder-gray-500 focus:outline-none focus:border-indigo-500 transition-colors"
        />
      </div>
      <select value={sector} onChange={e => setSector(e.target.value)}
        className="bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-indigo-500"
      >
        {sectors.map(s => <option key={s}>{s}</option>)}
      </select>
      <select value={sort} onChange={e => setSort(e.target.value)}
        className="bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-indigo-500"
      >
        <option value="pct_desc">Top Gainers</option>
        <option value="pct_asc">Top Losers</option>
        <option value="price_desc">Price ↓</option>
        <option value="price_asc">Price ↑</option>
        <option value="alpha">A–Z</option>
      </select>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   DASHBOARD PAGE
═══════════════════════════════════════════════════ */

function Dashboard() {
  const [query, setQuery]   = useState("");
  const [sector, setSector] = useState("All");
  const [sort, setSort]     = useState("pct_desc");
  const [selectedSymbol, setSelectedSymbol] = useState(null);
  const [page, setPage]     = useState(1);
  const PER_PAGE = 6;

  const debouncedQuery = useDebounce(query, 400);
  useRealTimeRefresh();

  const [spData] = useState(() => generateCandleData(5308, 30));

  const filtered = useMemo(() => {
    let list = Object.values(MOCK_STOCKS);
    if (debouncedQuery)
      list = list.filter(s =>
        s.symbol.includes(debouncedQuery.toUpperCase()) ||
        s.name.toLowerCase().includes(debouncedQuery.toLowerCase())
      );
    if (sector !== "All") list = list.filter(s => s.sector === sector);
    const sortFns = {
      pct_desc:   (a, b) => b.pct - a.pct,
      pct_asc:    (a, b) => a.pct - b.pct,
      price_desc: (a, b) => b.price - a.price,
      price_asc:  (a, b) => a.price - b.price,
      alpha:      (a, b) => a.symbol.localeCompare(b.symbol),
    };
    return [...list].sort(sortFns[sort] || sortFns.pct_desc);
  }, [debouncedQuery, sector, sort]);

  const paginated   = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const totalPages  = Math.ceil(filtered.length / PER_PAGE);

  return (
    <div className="flex flex-col gap-6">
      {/* Market Overview */}
      <div>
        <h2 className="text-xs text-gray-500 font-mono uppercase tracking-widest mb-3">Market Overview</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {MARKET_INDICES.map(idx => (
            <StatCard key={idx.name} label={idx.name} value={idx.value} sub={idx.change} up={idx.up} />
          ))}
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-gray-800/60 border border-gray-700/50 rounded-xl p-4">
          <p className="text-xs text-gray-500 font-mono uppercase tracking-widest mb-3">S&P 500 — 30D Trend</p>
          <ResponsiveContainer width="100%" height={160}>
            <AreaChart data={spData}>
              <defs>
                <linearGradient id="spGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="date" tick={{ fill: "#6b7280", fontSize: 9, fontFamily: "monospace" }} tickLine={false} />
              <YAxis domain={["auto", "auto"]} tick={{ fill: "#6b7280", fontSize: 9 }} tickLine={false} tickFormatter={v => `${(v / 1000).toFixed(1)}K`} />
              <Tooltip contentStyle={{ background: "#1f2937", border: "1px solid #374151", borderRadius: 8, fontFamily: "monospace", fontSize: 12 }} />
              <Area type="monotone" dataKey="price" stroke="#6366f1" fill="url(#spGrad)" strokeWidth={2} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-4">
          <p className="text-xs text-gray-500 font-mono uppercase tracking-widest mb-3">Sector Allocation</p>
          <ResponsiveContainer width="100%" height={160}>
            <PieChart>
              <Pie data={SECTOR_DATA} cx="50%" cy="50%" innerRadius={45} outerRadius={70} paddingAngle={3} dataKey="value">
                {SECTOR_DATA.map((entry, i) => <Cell key={i} fill={entry.color} />)}
              </Pie>
              <Tooltip contentStyle={{ background: "#1f2937", border: "1px solid #374151", borderRadius: 8, fontFamily: "monospace", fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 mt-1">
            {SECTOR_DATA.map(s => (
              <div key={s.name} className="flex items-center gap-1.5 text-xs font-mono text-gray-400">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: s.color }} />
                {s.name}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Search + Stocks */}
      <div>
        <SearchBar query={query} setQuery={setQuery} sector={sector} setSector={setSector} sort={sort} setSort={setSort} />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
          {paginated.map(s => (
            <StockCard key={s.symbol} symbol={s.symbol} onClick={setSelectedSymbol} />
          ))}
        </div>
        {totalPages > 1 && (
          <div className="flex justify-center gap-2 mt-6">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
              <button key={p} onClick={() => setPage(p)}
                className={`w-8 h-8 rounded-lg text-sm font-mono transition-colors ${page === p ? "bg-indigo-600 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"}`}
              >{p}</button>
            ))}
          </div>
        )}
      </div>

      {selectedSymbol && <StockDetailModal symbol={selectedSymbol} onClose={() => setSelectedSymbol(null)} />}
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   WATCHLIST PAGE
═══════════════════════════════════════════════════ */

function Watchlist() {
  const dispatch = useDispatch();
  const { items, alerts } = useSelector(s => s.watchlist);
  const [alertInputs, setAlertInputs]   = useState({});
  const [selectedSymbol, setSelectedSymbol] = useState(null);

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-bold text-white font-mono">My Watchlist</h2>
        <Badge color="indigo">{items.length} stocks</Badge>
      </div>
      {items.length === 0 && (
        <div className="text-center py-16 text-gray-500 font-mono">
          <div className="text-4xl mb-3">☆</div>
          <p>Your watchlist is empty.</p>
          <p className="text-sm mt-1">Star any stock from the Dashboard to add it here.</p>
        </div>
      )}
      <div className="flex flex-col gap-3">
        {items.map(sym => {
          const s  = MOCK_STOCKS[sym] || { symbol: sym, name: sym, price: 0, change: 0, pct: 0 };
          const up = s.change >= 0;
          return (
            <div key={sym} className="bg-gray-800/60 border border-gray-700/50 rounded-xl p-4 flex flex-wrap gap-4 items-center justify-between hover:border-indigo-500/40 transition-colors">
              <div className="flex gap-4 items-center min-w-0">
                <div>
                  <span className="font-bold text-white font-mono cursor-pointer hover:text-indigo-400" onClick={() => setSelectedSymbol(sym)}>{sym}</span>
                  <p className="text-xs text-gray-400 truncate max-w-[140px]">{s.name}</p>
                </div>
                <div>
                  <p className="text-white font-mono font-bold">${s.price.toFixed(2)}</p>
                  <p className={`text-xs font-mono ${up ? "text-green-400" : "text-red-400"}`}>{up ? "+" : ""}{s.pct.toFixed(2)}%</p>
                </div>
              </div>
              <div className="flex gap-2 items-center">
                <input
                  type="number" placeholder="Alert $"
                  value={alertInputs[sym] || alerts[sym] || ""}
                  onChange={e => setAlertInputs(prev => ({ ...prev, [sym]: e.target.value }))}
                  className="w-24 bg-gray-900 border border-gray-700 rounded-lg px-2 py-1 text-sm font-mono text-white focus:outline-none focus:border-indigo-500"
                />
                <button
                  onClick={() => { if (alertInputs[sym]) dispatch(setAlert({ symbol: sym, price: alertInputs[sym] })); }}
                  className="text-xs bg-amber-800/50 hover:bg-amber-700/50 text-amber-300 px-2 py-1 rounded-lg font-mono"
                >Set Alert</button>
                {alerts[sym] && (
                  <span className="text-xs text-amber-400 font-mono cursor-pointer" onClick={() => dispatch(removeAlert(sym))}>🔔 ${alerts[sym]} ✕</span>
                )}
                <button onClick={() => dispatch(removeFromWatchlist(sym))} className="text-gray-600 hover:text-red-400 text-lg transition-colors">✕</button>
              </div>
            </div>
          );
        })}
      </div>
      {selectedSymbol && <StockDetailModal symbol={selectedSymbol} onClose={() => setSelectedSymbol(null)} />}
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   MULTI-STEP PORTFOLIO FORM
═══════════════════════════════════════════════════ */

function PortfolioForm() {
  const [step, setStep]           = useState(0);
  const [form, setForm]           = useState({ name: "", risk: "", capital: "", symbols: [], goal: "" });
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors]       = useState({});

  const STEPS = [
    {
      title: "Investor Profile",
      fields: (
        <div className="flex flex-col gap-4">
          <div>
            <label className="text-xs text-gray-400 font-mono uppercase tracking-widest mb-1 block">Full Name *</label>
            <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-white font-mono focus:outline-none focus:border-indigo-500"
              placeholder="Jane Doe" />
            {errors.name && <p className="text-red-400 text-xs mt-1 font-mono">{errors.name}</p>}
          </div>
          <div>
            <label className="text-xs text-gray-400 font-mono uppercase tracking-widest mb-1 block">Risk Tolerance</label>
            <div className="flex gap-3">
              {["Conservative", "Moderate", "Aggressive"].map(r => (
                <button key={r} onClick={() => setForm(f => ({ ...f, risk: r }))}
                  className={`flex-1 py-2 rounded-xl text-sm font-mono border transition-colors ${form.risk === r ? "bg-indigo-700 border-indigo-500 text-white" : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"}`}
                >{r}</button>
              ))}
            </div>
          </div>
        </div>
      ),
      validate: () => {
        const e = {};
        if (!form.name.trim()) e.name = "Name is required";
        return e;
      },
    },
    {
      title: "Investment Goals",
      fields: (
        <div className="flex flex-col gap-4">
          <div>
            <label className="text-xs text-gray-400 font-mono uppercase tracking-widest mb-1 block">Starting Capital ($) *</label>
            <input type="number" value={form.capital} onChange={e => setForm(f => ({ ...f, capital: e.target.value }))}
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-white font-mono focus:outline-none focus:border-indigo-500"
              placeholder="10000" />
            {errors.capital && <p className="text-red-400 text-xs mt-1 font-mono">{errors.capital}</p>}
          </div>
          <div>
            <label className="text-xs text-gray-400 font-mono uppercase tracking-widest mb-1 block">Primary Goal</label>
            <textarea value={form.goal} onChange={e => setForm(f => ({ ...f, goal: e.target.value }))} rows={3}
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-white font-mono focus:outline-none focus:border-indigo-500 resize-none"
              placeholder="e.g. Long-term wealth building over 10 years..." />
          </div>
        </div>
      ),
      validate: () => {
        const e = {};
        if (!form.capital || isNaN(form.capital) || +form.capital <= 0) e.capital = "Enter a valid amount";
        return e;
      },
    },
    {
      title: "Stock Preferences",
      fields: (
        <div>
          <label className="text-xs text-gray-400 font-mono uppercase tracking-widest mb-2 block">Select Stocks of Interest</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {Object.values(MOCK_STOCKS).map(s => {
              const sel = form.symbols.includes(s.symbol);
              return (
                <button key={s.symbol} onClick={() => setForm(f => ({
                  ...f,
                  symbols: sel ? f.symbols.filter(x => x !== s.symbol) : [...f.symbols, s.symbol],
                }))}
                  className={`text-left p-2 rounded-xl border text-xs font-mono transition-colors ${sel ? "bg-indigo-900/60 border-indigo-500 text-indigo-200" : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"}`}
                >
                  <div className="font-bold">{s.symbol}</div>
                  <div className="opacity-70 truncate">{s.name}</div>
                </button>
              );
            })}
          </div>
        </div>
      ),
      validate: () => ({}),
    },
  ];

  const handleNext = () => {
    const e = STEPS[step].validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setErrors({});
    if (step < STEPS.length - 1) setStep(s => s + 1);
    else setSubmitted(true);
  };

  if (submitted)
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <div className="text-5xl">✅</div>
        <h3 className="text-xl font-bold text-white font-mono">Portfolio Profile Created!</h3>
        <div className="bg-gray-800/60 border border-gray-700 rounded-xl p-4 font-mono text-sm text-gray-300 max-w-sm w-full">
          <p><span className="text-gray-500">Name:</span> {form.name}</p>
          <p><span className="text-gray-500">Risk:</span> {form.risk || "Not specified"}</p>
          <p><span className="text-gray-500">Capital:</span> ${(+form.capital).toLocaleString()}</p>
          <p><span className="text-gray-500">Stocks:</span> {form.symbols.join(", ") || "None selected"}</p>
        </div>
        <button
          onClick={() => { setSubmitted(false); setStep(0); setForm({ name: "", risk: "", capital: "", symbols: [], goal: "" }); }}
          className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-mono hover:bg-indigo-700"
        >Start Over</button>
      </div>
    );

  return (
    <div className="max-w-xl mx-auto">
      <div className="flex gap-2 mb-8">
        {STEPS.map((s, i) => (
          <React.Fragment key={i}>
            <div className={`flex items-center gap-2 ${i < step ? "text-green-400" : i === step ? "text-indigo-400" : "text-gray-600"}`}>
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono border ${i < step ? "bg-green-900/50 border-green-600" : i === step ? "bg-indigo-900/50 border-indigo-500" : "bg-gray-800 border-gray-700"}`}>
                {i < step ? "✓" : i + 1}
              </div>
              <span className="text-xs font-mono hidden sm:block">{s.title}</span>
            </div>
            {i < STEPS.length - 1 && <div className="flex-1 h-px bg-gray-700 self-center mx-1" />}
          </React.Fragment>
        ))}
      </div>

      <div className="bg-gray-800/60 border border-gray-700/50 rounded-2xl p-6">
        <h3 className="text-lg font-bold text-white font-mono mb-4">{STEPS[step].title}</h3>
        {STEPS[step].fields}
        <div className="flex gap-3 mt-6">
          {step > 0 && (
            <button onClick={() => setStep(s => s - 1)}
              className="flex-1 py-2.5 rounded-xl bg-gray-700 text-gray-300 font-mono text-sm hover:bg-gray-600">
              ← Back
            </button>
          )}
          <button onClick={handleNext}
            className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white font-mono text-sm hover:bg-indigo-700">
            {step === STEPS.length - 1 ? "✓ Submit" : "Next →"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   LOGIN PAGE  — rendered OUTSIDE the main shell
═══════════════════════════════════════════════════ */

function Login() {
  const { login } = useAuth();
  const navigate  = useNavigate();
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [error, setError]       = useState("");
  const [loading, setLoading]   = useState(false);

  const handleSubmit = async () => {
    setLoading(true);
    await new Promise(r => setTimeout(r, 600));
    if (login(email, password)) navigate("/");
    else setError("Invalid credentials. Try admin@stockpulse.io / Admin@123");
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="text-4xl mb-2">📈</div>
          <h1 className="text-2xl font-bold text-white font-mono">StockPulse</h1>
          <p className="text-gray-400 text-sm font-mono mt-1">AI-Powered Market Intelligence</p>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 flex flex-col gap-4">
          <div>
            <label className="text-xs text-gray-400 font-mono uppercase tracking-widest mb-1 block">Email</label>
            <input value={email} onChange={e => setEmail(e.target.value)} type="email"
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-white font-mono focus:outline-none focus:border-indigo-500 text-sm"
              placeholder="admin@stockpulse.io" onKeyDown={e => e.key === "Enter" && handleSubmit()} />
          </div>
          <div>
            <label className="text-xs text-gray-400 font-mono uppercase tracking-widest mb-1 block">Password</label>
            <input value={password} onChange={e => setPassword(e.target.value)} type="password"
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-white font-mono focus:outline-none focus:border-indigo-500 text-sm"
              placeholder="••••••••" onKeyDown={e => e.key === "Enter" && handleSubmit()} />
          </div>
          {error && <p className="text-red-400 text-xs font-mono bg-red-950/30 p-2 rounded-lg">{error}</p>}
          <button onClick={handleSubmit} disabled={loading}
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-mono rounded-xl text-sm transition-colors disabled:opacity-60"
          >{loading ? "Signing in..." : "Sign In →"}</button>
          <div className="border-t border-gray-800 pt-3">
            <p className="text-xs text-gray-500 font-mono text-center">Demo accounts:</p>
            <p className="text-xs text-gray-400 font-mono text-center">admin@stockpulse.io / Admin@123</p>
            <p className="text-xs text-gray-400 font-mono text-center">user@stockpulse.io / User@123</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   PROTECTED ROUTE
═══════════════════════════════════════════════════ */

function Protected({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

/* ═══════════════════════════════════════════════════
   NAVBAR
═══════════════════════════════════════════════════ */

function Navbar() {
  const { user, logout } = useAuth();
  const dispatch         = useDispatch();
  const dark             = useSelector(s => s.theme.dark);
  const watchlistCount   = useSelector(s => s.watchlist.items.length);
  const location         = useLocation();

  const links = [
    { to: "/",          label: "Dashboard" },
    { to: "/watchlist", label: `Watchlist (${watchlistCount})` },
    { to: "/portfolio", label: "Portfolio" },
  ];

  return (
    <nav className="bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center justify-between">
      <div className="flex items-center gap-6">
        <Link to="/" className="flex items-center gap-2">
          <span className="text-xl">📈</span>
          <span className="font-bold text-white font-mono text-lg">StockPulse</span>
        </Link>
        <div className="hidden sm:flex gap-4">
          {links.map(l => (
            <Link key={l.to} to={l.to}
              className={`text-sm font-mono transition-colors ${location.pathname === l.to ? "text-indigo-400" : "text-gray-400 hover:text-white"}`}
            >{l.label}</Link>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button onClick={() => dispatch(toggleTheme())} className="text-gray-400 hover:text-white text-sm font-mono">
          {dark ? "☀️" : "🌙"} {dark ? "Light" : "Dark"}
        </button>
        {user && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400 font-mono hidden sm:block">{user.name}</span>
            <Badge color={user.role === "admin" ? "indigo" : "cyan"}>{user.role}</Badge>
            <button onClick={logout} className="text-xs text-gray-500 hover:text-red-400 font-mono transition-colors">logout</button>
          </div>
        )}
      </div>
    </nav>
  );
}

/* ═══════════════════════════════════════════════════
   APP SHELL  — login renders OUTSIDE this shell
═══════════════════════════════════════════════════ */

function AppShell() {
  const dark    = useSelector(s => s.theme.dark);
  const { user } = useAuth();
  const location = useLocation();

  // If user is not logged in and on /login, render just the login page
  if (!user && location.pathname === "/login") {
    return <Login />;
  }

  return (
    <div className={dark ? "dark" : ""} style={{ minHeight: "100vh", background: dark ? "#030712" : "#f9fafb" }}>
      <Navbar />
      <MarketTicker />
      <main className="max-w-7xl mx-auto px-4 py-6">
        <ErrorBoundary>
          <Suspense fallback={<div className="text-center text-gray-500 font-mono py-20">Loading...</div>}>
            <Routes>
              <Route path="/login"     element={<Login />} />
              <Route path="/"          element={<Protected><Dashboard /></Protected>} />
              <Route path="/watchlist" element={<Protected><Watchlist /></Protected>} />
              <Route path="/portfolio" element={<Protected><PortfolioForm /></Protected>} />
              <Route path="*"          element={<Navigate to="/" />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   ROOT EXPORT
═══════════════════════════════════════════════════ */

export default function App() {
  return (
    <Provider store={store}>
      <BrowserRouter>
        <AuthProvider>
          <AppShell />
        </AuthProvider>
      </BrowserRouter>
    </Provider>
  );
}
