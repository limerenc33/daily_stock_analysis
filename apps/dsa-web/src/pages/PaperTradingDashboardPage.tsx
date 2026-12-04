import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Database,
  ExternalLink,
  Eye,
  FileText,
  Github,
  Grid2X2,
  Layers,
  Moon,
  Newspaper,
  ReceiptText,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import './PaperTradingDashboardPage.css';

type Candidate = {
  code: string;
  screen_score: number;
  signal_close: number;
  scorecard_version?: string;
  score_explanation?: string;
  factor_scores?: Record<string, number | null>;
  factor_weights?: Record<string, number>;
  evidence_metrics?: Record<string, string | number | boolean | null>;
  reasons_pass?: string[];
  reasons_watch?: string[];
  risk_flags?: string[];
  selection_thesis?: string;
  invalidation_conditions?: string[];
  data_sources?: string[];
  data_gaps?: string[];
  technical_screen_score?: number;
  intelligence_adjustment?: number;
  news_intelligence?: NewsIntelligence;
};

type IntelligenceItem = {
  category: string;
  title: string;
  summary?: string;
  sentiment?: string;
  tags?: string[];
  analysis?: string;
  expected_impact?: string;
  impact_horizon?: string;
  impact_channels?: string[];
  url?: string;
  source: string;
  published_at?: string | null;
};

type NewsIntelligence = {
  code: string;
  as_of: string;
  status: string;
  summary: string;
  analysis?: string;
  expected_impact?: string;
  impact_horizon?: string;
  impact_channels?: string[];
  items: IntelligenceItem[];
  score_adjustment: number;
  risk_flags: string[];
  hard_exclusion: boolean;
};

type PortfolioNewsIntelligence = {
  as_of: string;
  requested: number;
  available: number;
  status: string;
  affects_current_cycle?: boolean;
  items: Record<string, NewsIntelligence>;
  technical_candidates?: Array<{
    code: string;
    technical_screen_score?: number;
    intelligence_adjustment?: number;
    screen_score?: number;
    hard_exclusion?: boolean;
    risk_flags?: string[];
  }>;
  excluded_candidates?: Array<{
    code: string;
    technical_screen_score?: number;
    intelligence_adjustment?: number;
    risk_flags?: string[];
  }>;
};

type Snapshot = {
  date: string;
  strategy_equity: number;
  strategy_total_return_pct: number;
  strategy_daily_return_pct: number;
  strategy_drawdown_pct: number;
  benchmark_total_return_pct: Record<string, number>;
};

type GridFill = {
  date: string;
  observed_at?: string | null;
  reason: string;
  grid_level?: number | null;
  trigger_price: number;
  fill_price: number;
  quantity: number;
  source: string;
};

type GridPosition = Candidate & {
  status: string;
  entry_date: string;
  entry_open: number;
  quantity: number;
  remaining_quantity: number;
  last_price?: number;
  fills: GridFill[];
  grid: {
    step_pct: number;
    take_profit_prices: number[];
    stop_loss_price: number;
    completed_take_profit_levels: number[];
  };
};

type GridEvent = GridFill & {
  type: string;
  code: string;
  remaining_quantity: number;
};

type TradeLogEntry = {
  trade_id: string;
  side: 'buy' | 'sell';
  reason: string;
  code: string;
  date: string;
  observed_at?: string | null;
  price: number;
  trigger_price?: number;
  quantity: number;
  gross_notional?: number;
  net_proceeds?: number;
  source: string;
};

type ActiveCycle = {
  status: string;
  signal_date?: string;
  entry_date?: string;
  exit_date?: string;
  selected?: Candidate[];
  positions?: GridPosition[];
  coverage?: {
    expected_count: number;
    covered_count: number;
    ratio: number;
  };
  strategy_version?: string;
  scorecard_version?: string;
  latest_news_intelligence?: PortfolioNewsIntelligence;
};

type Portfolio = {
  scan_error?: string;
  pricing_error?: string;
  universe: string[];
  active_cycle?: ActiveCycle | null;
  closed_cycles: unknown[];
  snapshots: Snapshot[];
  event_log?: GridEvent[];
  trade_log?: TradeLogEntry[];
  latest_news_intelligence?: PortfolioNewsIntelligence;
};

type ValidationDiagnostic = {
  completed_cycles: number;
  required_completed_cycles: number;
  positive_excess_benchmarks: number;
  required_positive_excess_benchmarks: number;
  effective: boolean;
};

type PaperTradingState = {
  strategy: string;
  strategy_version?: string;
  scorecard_version?: string;
  research_status: string;
  updated_at: string;
  latest_market_date: string;
  time_semantics?: {
    market_timezone: string;
    display_timezone: string;
    timestamp_timezone: string;
    market_date_definition: string;
    data_cutoff_definition: string;
  };
  benchmarks: string[];
  config: {
    initial_capital: number;
    holding_days: number;
    per_side_cost_bps: number;
    minimum_universe_coverage: number;
    minimum_completed_cycles: number;
    top_k: number;
    grid_step_pct?: number;
    grid_take_profit_levels?: number;
    grid_stop_loss_levels?: number;
    news_intelligence_enabled?: boolean;
  };
  portfolios: Record<string, Portfolio>;
  live_validation: {
    effective: boolean;
    status: string;
    diagnostics: Record<string, ValidationDiagnostic>;
    warning: string;
  };
  news_intelligence?: {
    status: string;
    effective_from: string;
    market_digest?: NewsIntelligence | null;
  };
};

type PaperTheme = 'dark' | 'light';

const PAPER_THEME_STORAGE_KEY = 'dsa.paper-trading.theme';
const LIVE_DATA_URL = 'https://raw.githubusercontent.com/limerenc33/daily_stock_analysis/paper-trading-state/data/us_paper_trading/state.json';
const SNAPSHOT_DATA_URL = 'https://limerenc33.github.io/daily_stock_analysis/paper-trading-state.json';
const CONFIGURED_DATA_URL = import.meta.env.VITE_PAPER_TRADING_DATA_URL?.trim();
const DATA_URLS = CONFIGURED_DATA_URL ? [CONFIGURED_DATA_URL] : [LIVE_DATA_URL, SNAPSHOT_DATA_URL];
const AUTO_REFRESH_MS = 60_000;
const ACTIONS_URL = 'https://github.com/limerenc33/daily_stock_analysis/actions/workflows/us-paper-trading.yml';
const REPOSITORY_URL = 'https://github.com/limerenc33/daily_stock_analysis';

const PORTFOLIO_LABELS: Record<string, string> = {
  large_cap_22: '大盘股 22',
  diversified_60: '跨行业 60',
  us_full_market: '全市场普通股',
};

const FACTOR_LABELS: Record<string, string> = {
  trend_confirmation: '趋势确认',
  momentum: '动量质量',
  risk_control: '风险控制',
  liquidity: '流动性容量',
  relative_strength: '相对强度',
  data_quality: '数据质量',
};

const FACTOR_ORDER = Object.keys(FACTOR_LABELS);

const CHART_COLORS_BY_THEME: Record<PaperTheme, Record<string, string>> = {
  dark: {
    strategy: '#60a5fa',
    SPY: '#fbbf24',
    QQQ: '#a78bfa',
    IWM: '#34d399',
    DIA: '#fb7185',
    RSP: '#94a3b8',
  },
  light: {
    strategy: '#2563eb',
    SPY: '#d97706',
    QQQ: '#7c3aed',
    IWM: '#059669',
    DIA: '#e11d48',
    RSP: '#64748b',
  },
};

const NAV_SECTIONS = [
  { id: 'pt-overview', label: '概览' },
  { id: 'pt-trajectory', label: '收益轨迹' },
  { id: 'pt-grid', label: '网格风控' },
  { id: 'pt-candidates', label: '候选证据' },
  { id: 'pt-news', label: '资讯研报' },
  { id: 'pt-trades', label: '交易流水' },
] as const;

const readStoredTheme = (): PaperTheme => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return 'dark';
    }
    const stored = window.localStorage.getItem(PAPER_THEME_STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'dark';
  } catch {
    return 'dark';
  }
};

const writeStoredTheme = (theme: PaperTheme) => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PAPER_THEME_STORAGE_KEY, theme);
    }
  } catch {
    // Storage access is best-effort.
  }
};

const formatMoney = (value: number) => new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
}).format(value);

const formatPercent = (value: number, digits = 2) => `${value >= 0 ? '+' : ''}${value.toFixed(digits)}%`;

const formatUpdatedAt = (value: string) => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value || '未知';
  }
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(parsed);
};

const formatTimestamp = (value: string, timeZone: string) => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value || '未知';
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(parsed);
};

const cycleLabel = (status?: string) => ({
  active: '持仓中',
  open: '持仓中',
  awaiting_settlement: '等待收盘结算',
  closed: '已退出',
  idle: '等待信号',
  pending: '等待次日开盘',
}[status || ''] || status || '暂无周期');

const exitReasonLabel = (reason?: string) => ({
  grid_take_profit: '网格止盈',
  grid_stop_loss: '网格止损',
  time_exit: '到期退出',
}[reason || ''] || reason || '退出');

const resolveNewsItemLink = (
  code: string,
  item: IntelligenceItem,
): { href: string; isFallback: boolean } | null => {
  const rawUrl = item.url?.trim() || '';
  if (/^https?:\/\//i.test(rawUrl)) {
    return { href: rawUrl, isFallback: false };
  }
  const normalizedCode = code.trim().toUpperCase();
  if (!normalizedCode) {
    return null;
  }
  const encoded = encodeURIComponent(normalizedCode);
  if (item.category === 'analyst_research') {
    return { href: `https://finance.yahoo.com/quote/${encoded}/analysis/`, isFallback: true };
  }
  if (item.category === 'filing' || item.category === 'earnings') {
    return { href: `https://finance.yahoo.com/quote/${encoded}/sec-filings/`, isFallback: true };
  }
  return { href: `https://finance.yahoo.com/quote/${encoded}/news/`, isFallback: true };
};

const MetricCard = ({
  label,
  value,
  detail,
  tone = 'neutral',
  icon,
  liveDot = false,
}: {
  label: string;
  value: string;
  detail: string;
  tone?: 'neutral' | 'positive' | 'negative';
  icon: React.ReactNode;
  liveDot?: boolean;
}) => (
  <div className="pt-kpi-card min-w-0">
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-medium pt-text-muted">{label}</span>
      <span className="pt-section-icon !h-7 !w-7">{icon}</span>
    </div>
    <div
      className={`pt-kpi-value flex items-center gap-2 truncate ${
        tone === 'positive'
          ? 'pt-text-positive'
          : tone === 'negative'
            ? 'pt-text-negative'
            : 'pt-text-primary'
      }`}
    >
      {liveDot ? (
        <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
        </span>
      ) : null}
      <span className="truncate">{value}</span>
    </div>
    <div className="mt-1.5 truncate text-xs pt-text-muted pt-mono">{detail}</div>
  </div>
);

const EvidenceList = ({
  title,
  items,
  emptyText,
  tone,
}: {
  title: string;
  items?: string[];
  emptyText: string;
  tone: 'pass' | 'watch' | 'risk';
}) => {
  const Icon = tone === 'pass' ? CheckCircle2 : tone === 'watch' ? Eye : ShieldAlert;
  const colorClass = tone === 'pass'
    ? 'pt-text-positive'
    : tone === 'watch'
      ? 'pt-text-warning'
      : 'pt-text-negative';
  const visibleItems = items?.length ? items : [emptyText];

  return (
    <div className="pt-evidence-box min-w-0" data-tone={tone}>
      <div className={`flex items-center gap-1.5 text-xs font-semibold ${colorClass}`}>
        <Icon className="h-3.5 w-3.5 shrink-0" />
        {title}
      </div>
      <ul className="mt-2 space-y-1.5 text-xs leading-5 pt-text-secondary">
        {visibleItems.map((item) => (
          <li key={item} className="flex items-start gap-1.5">
            <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-current opacity-45" aria-hidden="true" />
            <span className="min-w-0">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const GridPriceBar = ({
  stopLoss,
  entry,
  latest,
  target,
}: {
  stopLoss: number;
  entry: number;
  latest: number;
  target?: number;
}) => {
  const high = target ?? Math.max(entry * 1.06, latest * 1.02);
  const low = Math.min(stopLoss, entry * 0.94, latest * 0.98);
  const span = Math.max(high - low, 0.01);
  const clampPct = (price: number) => Math.max(0, Math.min(100, ((price - low) / span) * 100));
  const entryPct = clampPct(entry);
  const latestPct = clampPct(latest);
  const isGain = latest >= entry;

  return (
    <div className="mt-1.5 flex items-center gap-1.5" aria-hidden="true">
      <div className="relative h-1.5 w-20 rounded-full" style={{ background: 'var(--pt-track)' }}>
        <div
          className="absolute top-0 h-full rounded-full"
          style={{
            left: `${Math.min(entryPct, latestPct)}%`,
            width: `${Math.max(4, Math.abs(latestPct - entryPct))}%`,
            background: isGain ? 'var(--pt-positive)' : 'var(--pt-negative)',
          }}
        />
        <span
          className="absolute top-1/2 h-2.5 w-0.5 -translate-y-1/2 rounded-full"
          style={{ left: `${entryPct}%`, background: 'var(--pt-text-muted)' }}
        />
        <span
          className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/80"
          style={{
            left: `${latestPct}%`,
            background: isGain ? 'var(--pt-positive)' : 'var(--pt-negative)',
          }}
        />
      </div>
    </div>
  );
};

const PaperTradingDashboardPage = () => {
  const [state, setState] = useState<PaperTradingState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activePortfolio, setActivePortfolio] = useState('large_cap_22');
  const [theme, setTheme] = useState<PaperTheme>(readStoredTheme);
  const [hiddenSeries, setHiddenSeries] = useState<Set<string>>(() => new Set());
  const [expandedNewsCodes, setExpandedNewsCodes] = useState<Set<string>>(() => new Set());

  const toggleNewsExpanded = useCallback((code: string) => {
    setExpandedNewsCodes((prev) => {
      const next = new Set(prev);
      if (next.has(code)) {
        next.delete(code);
      } else {
        next.add(code);
      }
      return next;
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: PaperTheme = prev === 'dark' ? 'light' : 'dark';
      writeStoredTheme(next);
      return next;
    });
  }, []);

  const toggleSeries = useCallback((seriesKey: string) => {
    if (seriesKey === 'strategy') {
      return;
    }
    setHiddenSeries((prev) => {
      const next = new Set(prev);
      if (next.has(seriesKey)) {
        next.delete(seriesKey);
      } else {
        next.add(seriesKey);
      }
      return next;
    });
  }, []);

  const loadState = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const failures: string[] = [];
      for (const dataUrl of DATA_URLS) {
        try {
          const response = await fetch(`${dataUrl}?t=${Date.now()}`, { cache: 'no-store' });
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
          setState(await response.json() as PaperTradingState);
          return;
        } catch (loadError) {
          failures.push(loadError instanceof Error ? loadError.message : '未知错误');
        }
      }
      throw new Error(failures.join('；'));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : '未知错误');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = '美股模拟交易看板 - DSA';
    void loadState();
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') {
        void loadState();
      }
    };
    const intervalId = window.setInterval(refreshWhenVisible, AUTO_REFRESH_MS);
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', refreshWhenVisible);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [loadState]);

  const portfolioEntries = useMemo(() => Object.entries(state?.portfolios || {}), [state]);
  const portfolio = state?.portfolios[activePortfolio] || portfolioEntries[0]?.[1];
  const portfolioName = state?.portfolios[activePortfolio] ? activePortfolio : portfolioEntries[0]?.[0] || '';
  const latest = portfolio?.snapshots.at(-1);
  const cycle = portfolio?.active_cycle || null;
  const candidates = cycle?.selected || [];
  const positions = cycle?.positions || [];
  const latestNews = portfolio?.latest_news_intelligence || cycle?.latest_news_intelligence;
  const newsItems = Object.entries(latestNews?.items || {});
  const recentGridEvents = (portfolio?.event_log || []).slice(-6).reverse();
  const recentTrades = (portfolio?.trade_log || []).slice(-12).reverse();
  const diagnostic = state?.live_validation.diagnostics[portfolioName];
  const positiveExcessBenchmarks = latest && state
    ? state.benchmarks.filter((benchmark) => (
      latest.strategy_total_return_pct > (latest.benchmark_total_return_pct[benchmark] ?? 0)
    )).length
    : diagnostic?.positive_excess_benchmarks ?? 0;
  const requiredPositiveExcessBenchmarks = diagnostic?.required_positive_excess_benchmarks ?? 3;
  const chartData = useMemo(() => (portfolio?.snapshots || []).map((snapshot) => ({
    date: snapshot.date.slice(5),
    strategy: snapshot.strategy_total_return_pct,
    ...snapshot.benchmark_total_return_pct,
  })), [portfolio]);
  const completionRatio = diagnostic
    ? Math.min((diagnostic.completed_cycles / diagnostic.required_completed_cycles) * 100, 100)
    : 0;
  const chartColors = CHART_COLORS_BY_THEME[theme];

  if (loading && !state) {
    return (
      <div className="paper-dashboard flex min-h-screen items-center justify-center px-4" data-paper-theme={theme}>
        <div className="pt-card flex items-center gap-3 px-5 py-3.5 text-sm pt-text-secondary">
          <RefreshCw className="h-4 w-4 animate-spin pt-text-accent" />
          正在读取模拟交易账本
        </div>
      </div>
    );
  }

  if (!state || !portfolio || !latest) {
    return (
      <div className="paper-dashboard flex min-h-screen items-center justify-center px-4" data-paper-theme={theme}>
        <div className="pt-card w-full max-w-md p-7 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-rose-400/25 bg-rose-400/10 pt-text-negative">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-lg font-semibold pt-text-primary">模拟交易数据暂不可用</h1>
          <p className="mt-2 text-sm leading-6 pt-text-muted">{error || '账本中还没有可展示的收益快照。'}</p>
          <button
            type="button"
            className="pt-icon-btn mx-auto mt-5"
            onClick={() => void loadState()}
            aria-label="重新加载"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  const fullMarket = state.portfolios.us_full_market;
  const comparisonStart = fullMarket?.snapshots[0]?.date;
  const returnTone = latest.strategy_total_return_pct > 0
    ? 'positive'
    : latest.strategy_total_return_pct < 0
      ? 'negative'
      : 'neutral';
  const maxAbsExcess = Math.max(
    1,
    ...state.benchmarks.map((b) => Math.abs(latest.strategy_total_return_pct - (latest.benchmark_total_return_pct[b] || 0))),
  );
  const isCycleActive = cycle?.status === 'active' || cycle?.status === 'open';

  return (
    <div className="paper-dashboard" data-paper-theme={theme}>
      {/* Sticky Frosted Header */}
      <header className="pt-topbar">
        <div className="pt-main mx-auto flex h-16 items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="pt-brand-mark shrink-0">
              <Activity className="h-[18px] w-[18px]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold tracking-tight pt-text-primary">
                  DSA 美股模拟验证
                </span>
                <span className="pt-pill pt-mono hidden sm:inline-flex !py-0.5 text-[11px]">
                  {state.strategy}
                </span>
              </div>
              <div className="truncate text-[11px] pt-text-muted sm:hidden">{state.strategy}</div>
            </div>
          </div>

          <nav className="hidden items-center gap-1 xl:flex" aria-label="页面导航">
            {NAV_SECTIONS.map((item) => (
              <a key={item.id} href={`#${item.id}`} className="pt-nav-pill">
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              className="pt-icon-btn"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? '切换浅色主题' : '切换深色主题'}
              title={theme === 'dark' ? '切换浅色主题' : '切换深色主题'}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <a
              href={REPOSITORY_URL}
              target="_blank"
              rel="noreferrer"
              className="pt-icon-btn"
              aria-label="打开 GitHub 仓库"
              title="GitHub 仓库"
            >
              <Github className="h-4 w-4" />
            </a>
            <button
              type="button"
              className="pt-icon-btn"
              onClick={() => void loadState()}
              disabled={loading}
              aria-label="刷新账本"
              title="刷新账本"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <a
              href={ACTIONS_URL}
              target="_blank"
              rel="noreferrer"
              className="pt-action-btn"
            >
              <span className="hidden sm:inline">查看每日运行</span>
              <span className="sm:hidden">运行记录</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </header>

      <main className="pt-main mx-auto space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Hero & Command Band */}
        <section id="pt-overview" className="space-y-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`pt-pill ${
                  state.live_validation.effective ? 'pt-pill-positive' : 'pt-pill-warning'
                }`}
              >
                {state.live_validation.effective
                  ? <ShieldCheck className="h-3.5 w-3.5" />
                  : <AlertTriangle className="h-3.5 w-3.5" />}
                {state.live_validation.effective ? '验证通过' : '证据不足或未通过'}
              </span>
              <span className="pt-pill pt-mono">
                <CalendarDays className="h-3.5 w-3.5 opacity-70" />
                美股交易日 {state.latest_market_date}（纽约）
              </span>
              <span className="pt-pill pt-mono">
                <Clock3 className="h-3.5 w-3.5 opacity-70" />
                更新时间 {formatTimestamp(state.updated_at, 'UTC')} UTC / {formatUpdatedAt(state.updated_at)} 北京
              </span>
            </div>

            <h1 className="pt-hero-title mt-4">模拟组合收益与候选追踪</h1>
            <p className="mt-2.5 max-w-4xl text-sm leading-6 pt-text-secondary">
              仅记录规则驱动的虚拟成交与基准对比，不连接券商，不构成投资建议。策略分用于候选相对排序，不代表上涨概率或预期收益。
            </p>
          </div>

          {/* Portfolio Switcher + Synchronized Return Strip */}
          <div className="pt-card p-4 sm:p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-col gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] pt-text-muted">
                  股票池视图
                </span>
                <div className="pt-segmented self-start" role="tablist" aria-label="股票池">
                  {portfolioEntries.map(([name]) => (
                    <button
                      key={name}
                      type="button"
                      role="tab"
                      aria-selected={portfolioName === name}
                      onClick={() => setActivePortfolio(name)}
                    >
                      {PORTFOLIO_LABELS[name] || name}
                    </button>
                  ))}
                </div>
              </div>

              <div
                aria-label="组合同期收益"
                className="min-w-0 flex-1 lg:max-w-xl lg:border-l lg:border-[var(--pt-border)] lg:pl-6"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.06em] pt-text-secondary">
                    组合同期收益
                  </h2>
                  {comparisonStart ? (
                    <span className="pt-mono text-[11px] pt-text-muted">
                      收盘净值比较 · {comparisonStart} 至 {state.latest_market_date}
                    </span>
                  ) : null}
                </div>

                {comparisonStart ? (
                  <>
                    <dl className="mt-2.5 grid grid-cols-3 gap-2.5">
                      {portfolioEntries.map(([name, account]) => {
                        const start = account.snapshots.find((s) => s.date === comparisonStart);
                        const end = account.snapshots.at(-1);
                        const value = start && start.strategy_equity > 0 && end?.date === state.latest_market_date
                          ? (end.strategy_equity / start.strategy_equity - 1) * 100
                          : null;
                        const isSelected = name === portfolioName;
                        return (
                          <div
                            key={name}
                            className="pt-subcard px-3 py-2"
                            style={isSelected ? { borderColor: 'var(--pt-accent-border)' } : undefined}
                          >
                            <dt className="truncate text-[11px] pt-text-muted">
                              {PORTFOLIO_LABELS[name] || name}
                            </dt>
                            <dd
                              className={`pt-mono mt-0.5 truncate text-sm font-semibold ${
                                value === null
                                  ? 'pt-text-muted'
                                  : value > 0
                                    ? 'pt-text-positive'
                                    : value < 0
                                      ? 'pt-text-negative'
                                      : 'pt-text-primary'
                              }`}
                            >
                              {value === null ? '缺少同期净值' : formatPercent(value)}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                    {fullMarket.pricing_error ? (
                      <p className="mt-2 text-xs pt-text-warning">
                        全市场净值截至 {fullMarket.snapshots.at(-1)?.date}，等待补齐持仓行情。
                      </p>
                    ) : null}
                    {fullMarket.scan_error ? (
                      <p className="mt-1.5 text-xs pt-text-warning">
                        全市场暂缓选股 · {fullMarket.scan_error}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <p className="mt-2 text-xs leading-5 pt-text-muted">
                    全市场组合等待大盘股 22 的下一轮选股信号。
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* 4-Column Executive KPI Strip */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              label="组合净值"
              value={formatMoney(latest.strategy_equity)}
              detail={`初始 ${formatMoney(state.config.initial_capital)}`}
              icon={<Wallet className="h-3.5 w-3.5" />}
            />
            <MetricCard
              label="累计收益"
              value={formatPercent(latest.strategy_total_return_pct)}
              detail={`当日 ${formatPercent(latest.strategy_daily_return_pct)}`}
              tone={returnTone}
              icon={latest.strategy_total_return_pct >= 0
                ? <TrendingUp className="h-3.5 w-3.5" />
                : <TrendingDown className="h-3.5 w-3.5" />}
            />
            <MetricCard
              label="最大回撤"
              value={formatPercent(latest.strategy_drawdown_pct)}
              detail="按每日组合净值计算"
              tone={latest.strategy_drawdown_pct < 0 ? 'negative' : 'neutral'}
              icon={<ShieldAlert className="h-3.5 w-3.5" />}
            />
            <MetricCard
              label="当前周期"
              value={cycleLabel(cycle?.status)}
              detail={`${portfolio.closed_cycles.length} 个周期已完成`}
              liveDot={isCycleActive}
              icon={<Layers className="h-3.5 w-3.5" />}
            />
          </div>
        </section>

        {/* Primary Visual Anchor: Trajectory Chart + Multi-Benchmark Comparison */}
        <section id="pt-trajectory" className="grid grid-cols-1 gap-5 lg:grid-cols-[1.65fr_1fr]">
          <div className="pt-card min-w-0 p-5 sm:p-6">
            <div className="mb-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="pt-section-icon">
                    <TrendingUp className="h-4 w-4" />
                  </span>
                  <h2 className="pt-section-title">累计收益轨迹</h2>
                </div>
                <p className="text-xs pt-text-muted">策略与五个基准累计收益率（%）· 点击图例可筛选基准</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {['strategy', ...state.benchmarks].map((key) => {
                  const isHidden = hiddenSeries.has(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleSeries(key)}
                      data-hidden={isHidden}
                      className="pt-legend-pill pt-mono"
                      title={key === 'strategy' ? '策略主曲线' : '点击显示或隐藏该基准'}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: chartColors[key] }}
                      />
                      {key === 'strategy' ? '策略' : key}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="h-64 w-full sm:h-[19rem]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: -14, bottom: 0 }}>
                  <defs>
                    <linearGradient id="ptStrategyFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={chartColors.strategy} stopOpacity={theme === 'dark' ? 0.24 : 0.18} />
                      <stop offset="100%" stopColor={chartColors.strategy} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--pt-grid-stroke)" vertical={false} />
                  <ReferenceLine y={0} stroke="var(--pt-border-strong)" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="date"
                    stroke="var(--pt-axis-stroke)"
                    tick={{ fontSize: 11, fill: 'var(--pt-axis-stroke)' }}
                    tickLine={false}
                    axisLine={false}
                    dy={6}
                  />
                  <YAxis
                    domain={chartData.length < 2 ? [-1, 1] : ['auto', 'auto']}
                    stroke="var(--pt-axis-stroke)"
                    tick={{ fontSize: 11, fill: 'var(--pt-axis-stroke)' }}
                    tickFormatter={(value) => `${value}%`}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--pt-tooltip-bg)',
                      border: '1px solid var(--pt-border-strong)',
                      borderRadius: 12,
                      boxShadow: 'var(--pt-shadow-card)',
                      padding: '10px 12px',
                      fontSize: 12,
                    }}
                    labelStyle={{ color: 'var(--pt-text)', fontWeight: 600, marginBottom: 6 }}
                    itemStyle={{ padding: '2px 0' }}
                    formatter={(value) => [`${Number(value).toFixed(2)}%`]}
                  />
                  <Area
                    type="monotone"
                    dataKey="strategy"
                    name="策略"
                    stroke={chartColors.strategy}
                    strokeWidth={2.5}
                    fill="url(#ptStrategyFill)"
                    dot={chartData.length < 3 ? { r: 3.5, fill: chartColors.strategy, strokeWidth: 0 } : false}
                    activeDot={{ r: 4.5, strokeWidth: 2, stroke: 'var(--pt-surface)' }}
                    connectNulls
                  />
                  {state.benchmarks
                    .filter((key) => !hiddenSeries.has(key))
                    .map((key) => (
                      <Line
                        key={key}
                        type="monotone"
                        dataKey={key}
                        name={key}
                        stroke={chartColors[key]}
                        strokeWidth={1.5}
                        strokeOpacity={0.85}
                        dot={chartData.length < 3 ? { r: 2.5 } : false}
                        activeDot={{ r: 3.5 }}
                        connectNulls
                      />
                    ))}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Multi-Benchmark Excess Card */}
          <div className="pt-card flex min-w-0 flex-col p-5 sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="pt-section-title">多基准比较</h2>
                <p className="mt-1 text-xs pt-text-muted">策略累计收益相对同周期基准</p>
              </div>
              <span className="pt-pill pt-pill-accent pt-mono">
                {positiveExcessBenchmarks} / {state.benchmarks.length} 领先
              </span>
            </div>

            <div className="pt-scroll-x flex-1">
              <table className="pt-table min-w-[20rem]">
                <thead>
                  <tr>
                    <th>基准</th>
                    <th className="text-right">基准收益</th>
                    <th className="text-right">策略超额</th>
                  </tr>
                </thead>
                <tbody>
                  {state.benchmarks.map((benchmark) => {
                    const benchmarkReturn = latest.benchmark_total_return_pct[benchmark] || 0;
                    const excess = latest.strategy_total_return_pct - benchmarkReturn;
                    const barWidth = Math.max(8, Math.min(100, (Math.abs(excess) / maxAbsExcess) * 100));
                    return (
                      <tr key={benchmark}>
                        <td>
                          <div className="flex items-center gap-2 font-medium pt-mono">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: chartColors[benchmark] }}
                            />
                            {benchmark}
                          </div>
                        </td>
                        <td className="text-right pt-mono pt-text-secondary">
                          {formatPercent(benchmarkReturn)}
                        </td>
                        <td className="text-right">
                          <div className="flex flex-col items-end">
                            <span
                              className={`pt-mono font-semibold ${
                                excess > 0
                                  ? 'pt-text-positive'
                                  : excess < 0
                                    ? 'pt-text-negative'
                                    : 'pt-text-secondary'
                              }`}
                            >
                              {`${excess >= 0 ? '+' : ''}${excess.toFixed(2)}pp`}
                            </span>
                            <div
                              className="mt-1 h-1 w-16 overflow-hidden rounded-full"
                              style={{ background: 'var(--pt-track)' }}
                              aria-hidden="true"
                            >
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${barWidth}%`,
                                  marginLeft: excess >= 0 ? 'auto' : undefined,
                                  background: excess > 0
                                    ? 'var(--pt-positive)'
                                    : excess < 0
                                      ? 'var(--pt-negative)'
                                      : 'var(--pt-text-muted)',
                                }}
                              />
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Grid Stop-Loss/Take-Profit + Recent Grid Fills */}
        <section id="pt-grid" className="grid grid-cols-1 gap-5 lg:grid-cols-[1.7fr_1fr]">
          <div className="pt-card min-w-0 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="pt-section-icon">
                    <Grid2X2 className="h-4 w-4" />
                  </span>
                  <h2 className="pt-section-title">网格止损止盈</h2>
                </div>
                <p className="mt-1.5 text-xs pt-text-muted">
                  每格 {(state.config.grid_step_pct || 3).toFixed(1)}% · 上涨 {state.config.grid_take_profit_levels || 2} 格分批止盈 · 下跌 {state.config.grid_stop_loss_levels || 2} 格止损
                </p>
              </div>
              <span className="pt-pill pt-mono">最长持有 {state.config.holding_days} 个交易日</span>
            </div>

            <div className="pt-scroll-x mt-4">
              <table className="pt-table min-w-[38rem]">
                <thead>
                  <tr>
                    <th>代码</th>
                    <th className="text-right">入场价</th>
                    <th className="text-right">止损线</th>
                    <th className="text-right">下一止盈格</th>
                    <th className="text-right">剩余仓位</th>
                    <th className="text-right">最新记录价</th>
                    <th className="text-right">状态</th>
                  </tr>
                </thead>
                <tbody>
                  {positions.map((position) => {
                    const completed = new Set(position.grid.completed_take_profit_levels || []);
                    const nextTarget = position.grid.take_profit_prices.find((_, index) => !completed.has(index + 1));
                    const remainingRatio = position.quantity > 0 ? (position.remaining_quantity / position.quantity) * 100 : 0;
                    const lastPrice = position.last_price || position.entry_open;
                    const priceDeltaPct = position.entry_open > 0
                      ? ((lastPrice / position.entry_open) - 1) * 100
                      : 0;

                    return (
                      <tr key={position.code}>
                        <td className="pt-mono font-semibold">{position.code}</td>
                        <td className="text-right pt-mono pt-text-secondary">
                          {formatMoney(position.entry_open)}
                        </td>
                        <td className="text-right pt-mono pt-text-negative">
                          {formatMoney(position.grid.stop_loss_price)}
                        </td>
                        <td className="text-right pt-mono pt-text-positive">
                          {nextTarget == null ? '已完成' : formatMoney(nextTarget)}
                        </td>
                        <td className="text-right">
                          <div className="inline-flex flex-col items-end">
                            <span className="pt-mono font-medium">{remainingRatio.toFixed(0)}%</span>
                            <div className="pt-progress-track mt-1 w-14" aria-hidden="true">
                              <div
                                className="pt-progress-fill"
                                style={{ width: `${Math.max(0, Math.min(100, remainingRatio))}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="text-right">
                          <div className="inline-flex flex-col items-end">
                            <div className="flex items-baseline gap-1.5">
                              <span className="pt-mono font-semibold">{formatMoney(lastPrice)}</span>
                              <span
                                className={`pt-mono text-[11px] ${
                                  priceDeltaPct > 0
                                    ? 'pt-text-positive'
                                    : priceDeltaPct < 0
                                      ? 'pt-text-negative'
                                      : 'pt-text-muted'
                                }`}
                              >
                                {formatPercent(priceDeltaPct, 1)}
                              </span>
                            </div>
                            <GridPriceBar
                              stopLoss={position.grid.stop_loss_price}
                              entry={position.entry_open}
                              latest={lastPrice}
                              target={nextTarget}
                            />
                          </div>
                        </td>
                        <td className="text-right">
                          <span className={`pt-pill ${position.status === 'closed' ? '' : 'pt-pill-positive'}`}>
                            {position.status === 'closed' ? '已退出' : '监控中'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {!positions.length ? (
                    <tr>
                      <td className="py-6 text-center text-sm pt-text-muted" colSpan={7}>
                        下一交易日开盘后生成持仓网格价格
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-card flex min-w-0 flex-col p-5 sm:p-6">
            <div>
              <h2 className="pt-section-title">最近网格成交</h2>
              <p className="mt-1 text-xs pt-text-muted">触发价与模拟成交价分开记录</p>
            </div>

            <div className="mt-4 flex-1 space-y-2.5">
              {recentGridEvents.map((event) => {
                const isStopLoss = (event.type || event.reason) === 'grid_stop_loss';
                return (
                  <div
                    key={`${event.code}-${event.date}-${event.reason}-${event.grid_level || 0}`}
                    className="pt-subcard p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className={`font-semibold ${isStopLoss ? 'pt-text-negative' : 'pt-text-positive'}`}>
                        {event.code} · {exitReasonLabel(event.type || event.reason)}
                      </span>
                      <span className="pt-mono text-xs pt-text-muted">{event.date}</span>
                    </div>
                    <div className="pt-mono mt-1.5 text-xs leading-5 pt-text-secondary">
                      触发 {formatMoney(event.trigger_price)} · 成交 {formatMoney(event.fill_price)} · {event.quantity.toFixed(4)} 股
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="pt-pill !py-0.5 text-[11px]">{event.source}</span>
                    </div>
                  </div>
                );
              })}
              {!recentGridEvents.length ? (
                <div className="pt-subcard flex h-32 items-center justify-center p-4 text-sm pt-text-muted">
                  当前还没有网格成交记录
                </div>
              ) : null}
            </div>
          </div>
        </section>

        {/* Current Cycle Candidates Table */}
        <section id="pt-candidates" className="pt-card p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="pt-section-icon">
                  <Sparkles className="h-4 w-4" />
                </span>
                <h2 className="pt-section-title">本周期候选</h2>
              </div>
              <p className="mt-1.5 text-xs pt-text-muted">
                信号日 {cycle?.signal_date || 'N/A'} · {cycleLabel(cycle?.status)}
              </p>
            </div>
            <span className="pt-pill pt-mono">Top {state.config.top_k}</span>
          </div>

          <div className="pt-scroll-x">
            <table className="pt-table min-w-[46rem]">
              <thead>
                <tr>
                  <th className="w-12">#</th>
                  <th>代码</th>
                  <th>策略分</th>
                  <th>核心理由</th>
                  <th className="text-right">信号收盘价</th>
                </tr>
              </thead>
              <tbody>
                {candidates.map((candidate, index) => (
                  <tr key={candidate.code}>
                    <td className="pt-mono text-xs pt-text-muted">{index + 1}</td>
                    <td className="pt-mono font-semibold">{candidate.code}</td>
                    <td>
                      <div className="flex items-center gap-3">
                        <span className="pt-mono w-10 font-semibold pt-text-accent">
                          {candidate.screen_score.toFixed(1)}
                        </span>
                        <span className="pt-progress-track inline-block w-24">
                          <span
                            className="pt-progress-fill block"
                            style={{ width: `${Math.min(candidate.screen_score, 100)}%` }}
                          />
                        </span>
                      </div>
                      {candidate.technical_screen_score != null ? (
                        <div className="pt-mono mt-1 text-[11px] pt-text-muted">
                          技术 {candidate.technical_screen_score.toFixed(1)} · 资讯 {(candidate.intelligence_adjustment || 0) >= 0 ? '+' : ''}{(candidate.intelligence_adjustment || 0).toFixed(1)}
                        </div>
                      ) : null}
                    </td>
                    <td className="max-w-[24rem] pr-4 text-xs leading-5 pt-text-secondary">
                      {candidate.selection_thesis || '旧周期暂无结构化理由'}
                    </td>
                    <td className="text-right pt-mono font-medium">
                      {formatMoney(candidate.signal_close)}
                    </td>
                  </tr>
                ))}
                {!candidates.length ? (
                  <tr>
                    <td className="py-6 text-center text-sm pt-text-muted" colSpan={5}>
                      本周期保持现金
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>

        {/* Candidate Evidence Dossier Cards */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3 px-1">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="pt-section-icon">
                  <FileText className="h-4 w-4" />
                </span>
                <h2 className="pt-section-title">候选证据卡</h2>
              </div>
              <p className="mt-1 text-xs pt-text-muted">规则证据、六维因子、风险与数据缺口随交易账本保存</p>
            </div>
            <span className="pt-pill pt-mono">
              {cycle?.scorecard_version || candidates[0]?.scorecard_version || state.scorecard_version || '旧版账本'}
            </span>
          </div>

          <div className="space-y-4">
            {candidates.map((candidate, index) => {
              const factors = FACTOR_ORDER
                .filter((key) => candidate.factor_scores?.[key] != null)
                .map((key) => ({
                  key,
                  score: Number(candidate.factor_scores?.[key]),
                  weight: Number(candidate.factor_weights?.[key] || 0),
                }));

              return (
                <article key={candidate.code} className="pt-dossier">
                  {/* Dossier Header Strip */}
                  <div className="flex flex-col justify-between gap-3 border-b border-[var(--pt-border-subtle)] px-5 py-4 sm:flex-row sm:items-center sm:px-6">
                    <div className="flex items-center gap-3">
                      <span className="pt-pill pt-mono !px-2 text-[11px]">#{index + 1}</span>
                      <h3 className="pt-mono text-lg font-semibold tracking-tight pt-text-primary">
                        {candidate.code}
                      </h3>
                      <span className="pt-pill pt-pill-accent pt-mono font-semibold">
                        {candidate.screen_score.toFixed(1)}
                      </span>
                    </div>
                    <p className="text-xs pt-text-muted">
                      {candidate.score_explanation || '规则排序分，不代表上涨概率或预期收益。'}
                    </p>
                  </div>

                  {/* Dossier Analytical Body */}
                  <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[1.05fr_1.35fr]">
                    {/* Left: Thesis + Six-Factor Matrix + Sources */}
                    <div className="min-w-0 space-y-5">
                      <p className="text-sm leading-6 pt-text-secondary">
                        {candidate.selection_thesis || '该候选来自旧版账本，尚无结构化证据。'}
                      </p>

                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-[0.06em] pt-text-muted">
                          六维因子
                        </div>
                        <div className="mt-3 grid gap-x-5 gap-y-3 sm:grid-cols-2">
                          {factors.map(({ key, score, weight }) => (
                            <div key={key} className="min-w-0">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="truncate pt-text-secondary">{FACTOR_LABELS[key] || key}</span>
                                <span className="pt-mono shrink-0 pt-text-primary">
                                  {score.toFixed(1)} · {(weight * 100).toFixed(0)}%
                                </span>
                              </div>
                              <div className="pt-progress-track mt-1.5">
                                <div
                                  className="pt-progress-fill"
                                  style={{ width: `${Math.max(0, Math.min(score, 100))}%` }}
                                />
                              </div>
                            </div>
                          ))}
                          {!factors.length ? (
                            <p className="text-xs pt-text-muted">旧周期未保存因子明细</p>
                          ) : null}
                        </div>
                      </div>

                      <div className="pt-subcard space-y-1 px-3.5 py-2.5 text-xs leading-5 pt-text-muted">
                        <div>数据：{candidate.data_sources?.join('；') || '未记录'}</div>
                        {candidate.data_gaps?.length ? (
                          <div className="pt-text-warning">缺口：{candidate.data_gaps.join('；')}</div>
                        ) : null}
                      </div>
                    </div>

                    {/* Right: 3 Evidence Panels + Invalidation */}
                    <div className="flex min-w-0 flex-col justify-between gap-3.5">
                      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <EvidenceList title="入选证据" items={candidate.reasons_pass} emptyText="未记录" tone="pass" />
                        </div>
                        <EvidenceList title="观察项" items={candidate.reasons_watch} emptyText="暂无额外观察项" tone="watch" />
                        <EvidenceList title="风险提示" items={candidate.risk_flags} emptyText="未触发额外技术风险标记" tone="risk" />
                      </div>

                      <div className="pt-subcard px-3.5 py-2.5">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.06em] pt-text-muted">
                          失效条件
                        </div>
                        <p className="mt-1 text-xs leading-5 pt-text-secondary">
                          {candidate.invalidation_conditions?.join('；') || '按统一硬风控执行'}
                        </p>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}

            {!candidates.length ? (
              <div className="pt-card p-6 text-center text-sm pt-text-muted">
                本周期没有候选证据，组合保持现金。
              </div>
            ) : null}
          </div>
        </section>

        {/* Daily News, Earnings & Research Intelligence */}
        <section id="pt-news" className="pt-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="pt-section-icon">
                  <Newspaper className="h-4 w-4" />
                </span>
                <h2 className="pt-section-title">每日重点资讯、财报与研报</h2>
              </div>
              <p className="mt-1.5 text-xs pt-text-muted">
                {latestNews?.as_of ? `数据日 ${latestNews.as_of}` : '尚未生成资讯快照'}
                {latestNews ? ` · 可用 ${latestNews.available}/${latestNews.requested}` : ''}
              </p>
            </div>
            <span className="pt-pill">
              {latestNews?.affects_current_cycle === false
                ? '当前周期仅观察，下一周期生效'
                : `周期策略 ${cycle?.strategy_version || '2.0'}`}
            </span>
          </div>

          {state.news_intelligence?.market_digest?.summary ? (
            <div className="pt-callout mt-4 text-sm leading-6 pt-text-secondary">
              {state.news_intelligence.market_digest.summary}
            </div>
          ) : null}

          {!latestNews ? (
            <div className="pt-callout pt-callout-warning mt-4 text-sm leading-6 pt-text-secondary">
              当前账本尚未包含资讯快照。下一次每日任务会写入新闻、财报和评级资料；来源不可用时会明确显示不可用原因，不会静默留空。
            </div>
          ) : null}

          <div className="mt-4 space-y-3">
            {newsItems.map(([code, intel]) => (
              <article key={code} className="pt-news-card grid gap-5 lg:grid-cols-[15rem_1fr]">
                <div className="min-w-0 lg:border-r lg:border-[var(--pt-border-subtle)] lg:pr-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="pt-mono text-base font-semibold pt-text-primary">{code}</h3>
                    <span
                      className={`pt-pill pt-mono !py-0.5 text-[11px] ${
                        intel.status === 'unavailable'
                          ? ''
                          : intel.score_adjustment > 0
                            ? 'pt-pill-positive'
                            : intel.score_adjustment < 0
                              ? 'pt-pill-negative'
                              : ''
                      }`}
                    >
                      {intel.status === 'unavailable'
                        ? '未评分'
                        : `资讯 ${intel.score_adjustment >= 0 ? '+' : ''}${intel.score_adjustment.toFixed(1)}`}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-5 pt-text-muted">{intel.summary}</p>
                  {intel.analysis ? (
                    <p className="mt-2 text-xs leading-5 pt-text-secondary">分析：{intel.analysis}</p>
                  ) : null}
                  {intel.expected_impact ? (
                    <p className="mt-1.5 text-xs leading-5 pt-text-secondary">预期影响：{intel.expected_impact}</p>
                  ) : null}
                  {intel.impact_channels?.length ? (
                    <p className="mt-2 text-[11px] pt-text-muted">
                      影响面：{intel.impact_channels.join('、')} · {intel.impact_horizon === 'short_term' ? '短期' : '中期'}
                    </p>
                  ) : null}
                </div>

                <div className="min-w-0 divide-y divide-[var(--pt-border-subtle)]">
                  {(() => {
                    const allItems = intel.items || [];
                    const isExpanded = expandedNewsCodes.has(code);
                    const visibleItems = isExpanded ? allItems : allItems.slice(0, 3);
                    return (
                      <>
                        {visibleItems.map((item, index) => {
                          const link = resolveNewsItemLink(code, item);
                          return (
                            <div key={`${code}-${item.title}-${index}`} className="py-2.5 first:pt-0 last:pb-0">
                              {link ? (
                                <a
                                  href={link.href}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="pt-news-link inline-flex max-w-full items-center gap-1.5 text-sm font-medium"
                                >
                                  <span className="truncate">{item.title}</span>
                                  {link.isFallback ? (
                                    <span className="pt-pill shrink-0 !px-1.5 !py-0 text-[10px]">来源页</span>
                                  ) : null}
                                  <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-65" />
                                </a>
                              ) : (
                                <p className="text-sm font-medium pt-text-primary">{item.title}</p>
                              )}
                              <p className="mt-1 text-xs pt-text-muted">
                                {item.source} · {item.category} · {item.published_at || '日期未知'} · {item.sentiment || '待核验'}
                              </p>
                              {item.summary ? (
                                <p className="mt-1.5 text-xs leading-5 pt-text-secondary">原文摘要：{item.summary}</p>
                              ) : null}
                              {item.analysis ? (
                                <p className="mt-1 text-xs leading-5 pt-text-secondary">条目分析：{item.analysis}</p>
                              ) : null}
                              {item.expected_impact ? (
                                <p className="mt-1 text-xs leading-5 pt-text-secondary">预期影响：{item.expected_impact}</p>
                              ) : null}
                            </div>
                          );
                        })}
                        {allItems.length > 3 ? (
                          <div className="pt-2.5">
                            <button
                              type="button"
                              onClick={() => toggleNewsExpanded(code)}
                              className="pt-pill cursor-pointer transition-colors hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-text)]"
                            >
                              {isExpanded ? '收起更多资讯' : `展开全部 ${allItems.length} 条`}
                            </button>
                          </div>
                        ) : null}
                        {!allItems.length ? (
                          <p className="py-2 text-sm pt-text-muted">没有可核验的近期资料，不做资讯加减分</p>
                        ) : null}
                      </>
                    );
                  })()}
                </div>
              </article>
            ))}

            {!newsItems.length ? (
              <div className="pt-subcard py-6 text-center text-sm pt-text-muted">
                资讯任务尚未生成结果
              </div>
            ) : null}
          </div>

          {latestNews?.excluded_candidates?.length ? (
            <div className="pt-callout pt-callout-danger mt-4 text-xs leading-5 pt-text-secondary">
              资讯风险排除：{latestNews.excluded_candidates.map((item) => item.code).join('、')}。
              这些标的保留在审计记录中，但不会进入下一周期持仓。
            </div>
          ) : null}
        </section>

        {/* Complete Simulated Trade Log */}
        <section id="pt-trades" className="pt-card p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="pt-section-icon">
                  <ReceiptText className="h-4 w-4" />
                </span>
                <h2 className="pt-section-title">完整模拟交易流水</h2>
              </div>
              <p className="mt-1.5 text-xs pt-text-muted">
                包含开仓买入、网格卖出、止损和到期退出；价格均为规则模拟成交价
              </p>
            </div>
            <span className="pt-pill pt-mono">已记录 {portfolio?.trade_log?.length || 0} 笔</span>
          </div>

          <div className="pt-scroll-x">
            <table className="pt-table min-w-[52rem]">
              <thead>
                <tr>
                  <th>日期</th>
                  <th>方向</th>
                  <th>代码</th>
                  <th className="text-right">价格</th>
                  <th className="pr-5 text-right">数量</th>
                  <th className="pl-5">原因</th>
                  <th>来源</th>
                </tr>
              </thead>
              <tbody>
                {recentTrades.map((trade) => (
                  <tr key={trade.trade_id}>
                    <td className="pt-mono text-xs pt-text-secondary">{trade.date}</td>
                    <td>
                      <span className={`pt-pill !py-0.5 text-[11px] ${trade.side === 'buy' ? 'pt-pill-accent' : 'pt-pill-warning'}`}>
                        {trade.side === 'buy' ? '买入' : '卖出'}
                      </span>
                    </td>
                    <td className="pt-mono font-semibold">{trade.code}</td>
                    <td className="text-right pt-mono">{formatMoney(trade.price)}</td>
                    <td className="pr-5 text-right pt-mono pt-text-secondary">{trade.quantity.toFixed(4)}</td>
                    <td className="pl-5 text-xs pt-text-secondary">{trade.reason}</td>
                    <td className="text-xs pt-text-muted">{trade.source}</td>
                  </tr>
                ))}
                {!recentTrades.length ? (
                  <tr>
                    <td className="py-6 text-center text-sm pt-text-muted" colSpan={7}>
                      尚无交易流水
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>

        {/* Validation Evidence Progress + Strategy Parameters */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-[1.35fr_1fr]">
          <div className="pt-card p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="pt-section-icon">
                {diagnostic?.effective
                  ? <ShieldCheck className="h-4 w-4 pt-text-positive" />
                  : <Database className="h-4 w-4 pt-text-warning" />}
              </span>
              <h2 className="pt-section-title">有效性证据进度</h2>
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div className="pt-subcard p-4">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="pt-text-muted">完成周期</span>
                  <span className="pt-mono font-semibold pt-text-primary">
                    {diagnostic?.completed_cycles || 0} / {diagnostic?.required_completed_cycles || state.config.minimum_completed_cycles}
                  </span>
                </div>
                <div className="pt-progress-track mt-2.5 !h-2">
                  <div
                    className="pt-progress-fill pt-progress-fill-warning"
                    style={{ width: `${completionRatio}%` }}
                  />
                </div>
              </div>

              <div className="pt-subcard p-4">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="pt-text-muted">跑赢基准</span>
                  <span className="pt-mono font-semibold pt-text-primary">
                    {positiveExcessBenchmarks} / {requiredPositiveExcessBenchmarks}
                  </span>
                </div>
                <div className="pt-progress-track mt-2.5 !h-2">
                  <div
                    className="pt-progress-fill pt-progress-fill-positive"
                    style={{ width: `${Math.min((positiveExcessBenchmarks / requiredPositiveExcessBenchmarks) * 100, 100)}%` }}
                  />
                </div>
              </div>
            </div>

            <p className="mt-4 text-xs leading-6 pt-text-secondary">
              每个正式股票池需要至少 {state.config.minimum_completed_cycles} 个周期、组合盈利且跑赢至少 3/5 基准。历史综合验证仍独立生效。
            </p>
          </div>

          <div className="pt-card p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="pt-section-icon">
                <SlidersHorizontal className="h-4 w-4" />
              </span>
              <h2 className="pt-section-title">策略运行参数</h2>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                ['初始资金', formatMoney(state.config.initial_capital)],
                ['持有周期', `${state.config.holding_days} 个交易日`],
                ['网格步长', `${(state.config.grid_step_pct || 3).toFixed(1)}%`],
                ['单边成本', `${state.config.per_side_cost_bps} bps`],
                ['本轮候选范围', cycle?.coverage ? `${portfolio.universe.length.toLocaleString()} 只` : '待选股'],
                ['行情覆盖', cycle?.coverage ? `${(cycle.coverage.ratio * 100).toFixed(1)}%` : '待选股'],
              ].map(([label, value]) => (
                <div key={label} className="pt-spec-tile">
                  <div className="text-[11px] pt-text-muted">{label}</div>
                  <div className="pt-mono mt-1 text-sm font-semibold pt-text-primary">{value}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Institutional Footer */}
        <footer className="flex flex-col gap-2 border-t border-[var(--pt-border)] py-5 text-xs pt-text-muted sm:flex-row sm:items-center sm:justify-between">
          <span className="inline-flex items-center gap-1.5">
            {latest.strategy_total_return_pct >= 0
              ? <TrendingUp className="h-3.5 w-3.5 pt-text-positive" />
              : <TrendingDown className="h-3.5 w-3.5 pt-text-negative" />}
            数据来自可审计的 paper-trading-state 分支
          </span>
          <span>虚拟成交 · 无真实订单 · 非投资建议</span>
        </footer>
      </main>
    </div>
  );
};

export default PaperTradingDashboardPage;
