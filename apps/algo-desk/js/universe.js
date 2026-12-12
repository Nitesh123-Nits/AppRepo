// Symbols the web snapshot covers (scripts/algo/snapshot.mjs) and the default watchlist.
// The Android app can load ANY NSE/BSE symbol live; the web version is limited to this list.
(function (root) {
  'use strict';
  const INDICES = [['^NSEI', 'Nifty 50'], ['^NSEBANK', 'Bank Nifty'], ['^CNXIT', 'Nifty IT'], ['^BSESN', 'Sensex']];
  const STOCKS = [
    ['RELIANCE', 'Reliance Industries'], ['HDFCBANK', 'HDFC Bank'], ['ICICIBANK', 'ICICI Bank'], ['INFY', 'Infosys'], ['TCS', 'Tata Consultancy'],
    ['BHARTIARTL', 'Bharti Airtel'], ['SBIN', 'State Bank of India'], ['ITC', 'ITC'], ['LT', 'Larsen & Toubro'], ['HINDUNILVR', 'Hindustan Unilever'],
    ['KOTAKBANK', 'Kotak Mahindra Bank'], ['AXISBANK', 'Axis Bank'], ['BAJFINANCE', 'Bajaj Finance'], ['BAJAJFINSV', 'Bajaj Finserv'], ['MARUTI', 'Maruti Suzuki'],
    ['M&M', 'Mahindra & Mahindra'], ['SUNPHARMA', 'Sun Pharma'], ['HCLTECH', 'HCL Technologies'], ['WIPRO', 'Wipro'], ['TECHM', 'Tech Mahindra'],
    ['TITAN', 'Titan'], ['ASIANPAINT', 'Asian Paints'], ['ULTRACEMCO', 'UltraTech Cement'], ['NTPC', 'NTPC'], ['POWERGRID', 'Power Grid'],
    ['ONGC', 'ONGC'], ['COALINDIA', 'Coal India'], ['TATASTEEL', 'Tata Steel'], ['JSWSTEEL', 'JSW Steel'], ['HINDALCO', 'Hindalco'],
    ['ADANIENT', 'Adani Enterprises'], ['ADANIPORTS', 'Adani Ports'], ['BEL', 'Bharat Electronics'], ['TRENT', 'Trent'], ['ETERNAL', 'Eternal (Zomato)'],
    ['NESTLEIND', 'Nestle India'], ['CIPLA', 'Cipla'], ['DRREDDY', "Dr Reddy's"], ['APOLLOHOSP', 'Apollo Hospitals'], ['EICHERMOT', 'Eicher Motors'],
    ['BAJAJ-AUTO', 'Bajaj Auto'], ['HEROMOTOCO', 'Hero MotoCorp'], ['GRASIM', 'Grasim'], ['SBILIFE', 'SBI Life'], ['HDFCLIFE', 'HDFC Life'],
    ['TATACONSUM', 'Tata Consumer'], ['SHRIRAMFIN', 'Shriram Finance'], ['INDIGO', 'InterGlobe Aviation'], ['JIOFIN', 'Jio Financial'], ['IRCTC', 'IRCTC'],
  ];
  // Yahoo ticker for an app symbol: indices start with ^, NSE stocks get .NS, an explicit .BO / .NS suffix is kept.
  const yahoo = s => s.startsWith('^') || /\.(NS|BO)$/i.test(s) || s.includes('=') ? s : s + '.NS';
  const display = s => ({ '^NSEI': 'NIFTY', '^NSEBANK': 'BANKNIFTY', '^CNXIT': 'NIFTYIT', '^BSESN': 'SENSEX' }[s] || s.replace(/\.NS$/i, ''));
  const fileKey = s => yahoo(s).replace(/[^A-Za-z0-9.-]/g, '_');
  const NAMES = Object.fromEntries([...INDICES, ...STOCKS]);
  // Timeframes: Yahoo interval, how far back Yahoo serves it, and the bar length.
  const TF = {
    '1m': { iv: '1m', range: '7d', ms: 60e3, label: '1 min' },
    '5m': { iv: '5m', range: '60d', ms: 300e3, label: '5 min' },
    '15m': { iv: '15m', range: '60d', ms: 900e3, label: '15 min' },
    '1h': { iv: '60m', range: '730d', ms: 3600e3, label: '1 hour' },
    '1d': { iv: '1d', range: '10y', ms: 86400e3, label: 'Daily' },
  };
  // What the snapshot job publishes for the web version (1m is Android-only).
  const SNAPSHOT_TF = { '5m': '60d', '15m': '60d', '1h': '730d', '1d': '10y' };
  const U = { INDICES, STOCKS, NAMES, TF, SNAPSHOT_TF, yahoo, display, fileKey };
  if (typeof module !== 'undefined' && module.exports) module.exports = U; else root.Universe = U;
})(typeof window !== 'undefined' ? window : globalThis);
