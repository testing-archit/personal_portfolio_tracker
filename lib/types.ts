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
};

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

export type Goal = { id: string; name: string; target_amount: number; target_date: string };

export type Kind = "mutual_fund" | "etf";
export type PricePoint = { date: string; price: number };
export type PortfolioPoint = { date: string; value: number; invested: number };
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
  /** Oldest first; undated ones lead. */
  purchases: Purchase[];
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
