// Every number that a regulator, exchange or budget can change lives here, so an update is one edit.
var BH = globalThis.BH = globalThis.BH || {};
BH.rules = {
  asOf: "1 January 2027",
  lotNifty: 65, lotBank: 30, lotSensex: 25,
  stt: { delivery: 0.1, intraday: 0.025, futures: 0.05, options: 0.15 },          // % (delivery: both sides, others: sell side)
  txn: { delivery: 0.00307, intraday: 0.00307, futures: 0.00183, options: 0.03553 }, // NSE, % of turnover (options: of premium)
  stamp: { delivery: 0.015, intraday: 0.003, futures: 0.002, options: 0.003 },     // % buy side
  sebiPerCrore: 10, gst: 18, dp: 15.34, brokerCap: 20, brokerPct: 0.03,
  stcg: 20, ltcg: 12.5, ltcgFree: "₹1.25 lakh"
};
BH.sources = [
  ["Loss data for F&O traders, FY26 (SEBI study, reported by Open)", "https://openthemagazine.com/business/sebi-fo-loss-study-explained-why-9-in-10-retail-traders-lost-91685-crore-in-fy26"],
  ["Loss data for intraday traders, FY23 (SEBI)", "https://www.sebi.gov.in/media-and-notifications/press-releases/jul-2024/sebi-study-finds-that-7-out-of-10-individual-intraday-traders-in-equity-cash-segment-make-losses_84948.html"],
  ["Market closing times and expiry settlement from 7 December 2026", "https://www.bajajbroking.in/share-market-news/closing-auction-session-cas-revised-timings-trading-rules-and-what-investors-need-to-know"],
  ["Securities transaction tax", "https://www.nseindia.com/static/products-services/equity-derivatives-securities-transaction-tax"],
  ["Brokerage and exchange charges (one discount broker, as an example)", "https://zerodha.com/charges/"],
  ["Index lot sizes", "https://www.axisdirect.in/blogs/fando-lot-size-change-jan-2027-35-stocks-sensex-25-and-rollover-math"],
  ["Market-wide circuit breakers", "https://www.nseindia.com/products-services/equity-market-circuit-breakers"],
  ["Capital gains tax, 2026-27", "https://www.bajajfinserv.in/what-is-capital-gains-tax"]
];
