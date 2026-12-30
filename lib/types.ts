/** A row in `funds` or `etfs` is one purchase. */
export type Fund = {
  id: string;
  user_id: string;
  scheme_code: number;
  name: string;
  short_name: string;
  category: string;
  invested_amount: number;
  purchase_date: string;
  units: number | null;
  purchase_nav: number | null;
  sip_id?: string | null;
};

export type Sale = { id: string; instrument: string; sale_date: string; units: number; price: number };

export type Sip = {
  id: string; scheme_code: number; name: string; short_name: string; category: string; amount: number;
  start_date: string; end_date: string | null; step_up: number; paused: boolean; last_added: string | null;
};

/** Units of one purchase that were later sold. */
export type Sold = { saleId: string; boughtOn: string | null; soldOn: string; units: number; cost: number; proceeds: number };

/** Money in is positive, money out is negative. */
export type Flow = { date: string; amount: number };

export type Etf = {
  id: string;
  user_id: string;
  symbol: string;
  name: string;
  short_name: string;
  category: string;
  quantity: number;
  avg_price: number;
  invested_amount: number;
  purchase_date: string | null;
};

export type Goal = { id: string; name: string; target_amount: number; target_date: string; instruments: string[] };

export type Kind = "mutual_fund" | "etf";
export type PricePoint = { date: string; price: number };
/** `invested` is what the units still held cost; `net` is all money in, less all money out. */
export type PortfolioPoint = { date: string; value: number; invested: number; net: number };
export type DailyMovement = { date: string; change: number; amount: number };

export type Purchase = {
  id: string;
  date: string | null;
  amount: number;
  units: number | null;
  price: number | null;
  /** Units were worked out from the NAV on the purchase date, not entered. */
  estimated: boolean;
  value: number;
  /** Before anything was sold; what the edit form shows. */
  original: { amount: number; units: number | null };
};

export type Holding = {
  /** Also the page address: /holding/mf-120586 or /holding/etf-GOLDIETF. */
  id: string;
  instrument: string;
  instrumentType: Kind;
  /** AMFI scheme code or NSE symbol. */
  code: string;
  name: string;
  short_name: string;
  category: string;
  /** What is still held, oldest first; undated ones lead. */
  purchases: Purchase[];
  sales: Sale[];
  sold: Sold[];
  flows: Flow[];
  firstDate: string | null;
  invested_amount: number;
  units: number | null;
  averagePrice: number | null;
  price: number | null;
  priceDate: string | null;
  currentValue: number;
  gain: number;
  gainPercent: number;
  isEstimated: boolean;
  /** Yearly return counting when each purchase was made, in percent. */
  xirr: number | null;
  trend: PricePoint[];
  lastMove: { amount: number; percent: number; since: string; date: string } | null;
};

export type Settings = {
  /** Weekly figures instead of daily ones. */
  quiet?: boolean;
  large?: boolean;
  language?: "en" | "hi";
  /** Income tax slab, in percent, for gains taxed as income. */
  slab?: number;
  /** Wanted share of each category, in percent. */
  targets?: Record<string, number>;
  drift?: number;
};

export type AssetKind = "fd" | "ppf" | "epf" | "nps" | "gold" | "property" | "cash" | "loan" | "other";
export type Asset = { id: string; kind: AssetKind; name: string; amount: number | null; rate: number | null; grams: number | null; emi: number | null; as_of: string; end_date: string | null };
/** Where something is held and who inherits it. */
export type KeptRecord = { id: string; title: string; reference: string; nominee: string; note: string };
export type Share = { id: string; user_id: string; kind: "family" | "link"; owner_name: string; viewer_id: string | null; viewer_name: string | null; expires_at: string; created_at: string };
