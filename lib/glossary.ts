export const GLOSSARY = {
  xirr: ["Yearly return (XIRR)", "Your return as a yearly rate, counting when each rupee went in. ₹1,000 that grew for a year matters more than ₹1,000 that went in last week."],
  nav: ["NAV", "The price of one unit of a fund. It's worked out once each business day, after the market closes."],
  overlap: ["Overlap", "How much of two funds is the same shares. At 60%, more than half of what you hold in one is also in the other, so holding both spreads your money less than it seems."],
  rolling: ["Rolling returns", "The return for every possible start month, not just one that happens to look good. A narrow range means the fund has been steady."],
  fall: ["Worst fall", "The biggest drop from a high point to the low that followed. It shows what holding the fund has felt like at its worst."],
  ltcg: ["Long-term gain", "Profit on something held long enough for the lower tax rate: over a year for shares and equity funds."],
  stcg: ["Short-term gain", "Profit on something sold before it became long-term. It's usually taxed more."],
  exitload: ["Exit load", "A fee some funds take when you sell soon after buying, often 1% within a year."],
  expense: ["Yearly fee", "What the fund keeps each year to run itself, also called the expense ratio. It's already taken out of the NAV, so you never see it as a charge."],
  benchmark: ["Benchmark", "The index a fund sets out to beat. A small company fund should be judged against small companies, not the Nifty 50."],
  lookthrough: ["What you really own", "Funds hold shares of many companies. This opens every fund up and adds together each company you own through all of them."],
  drift: ["Drift", "How far your mix has moved from the one you chose, because some holdings grew faster than others."],
} as const;
export type Word = keyof typeof GLOSSARY;
