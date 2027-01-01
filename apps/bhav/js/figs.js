// Every figure a lesson can show. Prices are invented examples; indicator values and payoffs are calculated from them.
var BH = globalThis.BH = globalThis.BH || {};
(() => {
  const C = BH.core, N = BH.rules.lotNifty, F = BH.figs = {};
  const c = (name, cap, spec) => F[name] = { kind: "candles", cap, ...spec };
  const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));

  // ---- technical analysis ----
  const WEEK = { path: [[0, 480], [9, 505], [14, 496], [25, 538], [31, 524], [41, 560]], n: 42, noise: 5, seed: 12 };
  c("type_line", "The same 42 days as a line chart: closing prices only.", { ...WEEK, style: "line", h: 170 });
  c("type_candle", "And as candles: you can now see the range and the fight inside each day.", { ...WEEK, h: 220 });
  c("type_bar", "As bars: the left tick is the open, the right tick is the close.", { ...WEEK, style: "bar", h: 190 });
  c("uptrend", "An uptrend: every high and every low is above the last one.", { path: [[0, 400], [10, 440], [17, 420], [28, 470], [35, 447], [47, 500], [53, 482], [59, 510]], n: 60, noise: 4, seed: 3, lines: [[0, 396, 53, 478, ""]], marks: [[10, "High 1"], [28, "High 2"], [47, "High 3"], [17, "Low 1", "dn"], [35, "Low 2", "dn"]] });
  c("trend_break", "Price falls under the last higher low, then the bounce makes a lower high. The uptrend is over.", { path: [[0, 420], [9, 460], [15, 444], [27, 496], [36, 458], [43, 480], [56, 430]], n: 57, noise: 4, seed: 8, levels: [[456, "", "dn"]], marks: [[27, "High"], [36, "Last higher low", "dn"], [43, "Lower high"], [52, "Break"]] });
  c("support", "Buyers appear in the same zone three times. Sellers appear at the top three times.", { path: [[0, 520], [6, 502], [14, 538], [21, 500], [30, 540], [38, 503], [46, 537], [55, 516]], n: 56, noise: 3.5, seed: 21, zones: [[494, 502, "", "zg"], [538, 546, "Resistance", "zr"]], marks: [[6, "Support", "dn"], [21, "Support", "dn"], [38, "Support", "dn"]] });
  c("flip", "Resistance at 500 breaks, price returns to it, and it now acts as support.", { path: [[0, 470], [8, 498], [14, 480], [22, 498], [28, 485], [35, 518], [43, 502], [57, 545]], n: 58, noise: 3.5, seed: 5, levels: [[500, ""]], marks: [[8, "Resistance"], [35, "Breakout"], [43, "Now support", "dn"]] });
  c("breakout", "Dips get smaller, then a strong close above 500 on about double volume, a retest, and the move.", { path: [[0, 478], [6, 498], [12, 482], [19, 498], [24, 488], [30, 498], [34, 493], [37, 511], [43, 502], [57, 540]], n: 58, noise: 3, seed: 9, vol: { 35: 1.7, 36: 2.2, 37: 2.3 }, volume: true, levels: [[500, "Resistance 500"]], marks: [[37, "Breakout"], [43, "Retest", "dn"]] });
  c("fakeout", "Price closes above 500 on ordinary volume, then drops back inside. Trapped buyers add to the fall.", { path: [[0, 478], [7, 498], [14, 484], [23, 498], [28, 490], [32, 507], [36, 492], [47, 462]], n: 48, noise: 3, seed: 14, volume: true, levels: [[500, "Resistance 500"]], marks: [[32, "Trap"], [39, "Back inside"]] });
  c("vol_confirm", "First rise: volume grows with price. Second rise: higher price on less volume, and it fails.", { path: [[0, 400], [18, 450], [25, 436], [41, 462], [54, 420]], n: 55, noise: 4, seed: 17, vol: Object.fromEntries([...range(18, i => [i, .7 + i * .07]), ...range(7, i => [18 + i, .7]), ...range(17, i => [25 + i, 1.05 - i * .035]), ...range(13, i => [42 + i, 1.5])]), volume: true, marks: [[18, "Backed by volume"], [41, "Not backed"]] });
  const gapData = (() => { const a = C.series({ path: [[0, 400], [12, 404], [22, 400]], n: 23, noise: 3, seed: 4 }), b = C.series({ path: [[0, 418], [14, 445]], n: 15, noise: 3.5, seed: 6 }), d = C.series({ path: [[0, 458], [10, 478]], n: 11, noise: 3.5, seed: 11 }); return [...a, ...b, ...d].map(x => [x.o, x.h, x.l, x.c, x.v]); })();
  c("gap", "A breakaway gap out of a quiet base, then a runaway gap in the middle of the trend.", { data: gapData, marks: [[9, "Base", "dn"], [23, "Breakaway gap"], [38, "Runaway gap", "dn"]] });
  const fibL = [[0, 500], [.382, 461.8], [.5, 450], [.618, 438.2], [1, 400]];
  c("fib", "A rise from 400 to 500, and a pullback that turned between the 50% and 61.8% lines.", { path: [[0, 404], [3, 401], [24, 499], [37, 443], [55, 515]], n: 56, noise: 4, seed: 2, levels: fibL.map(([r, p]) => [p, r === 0 || r === 1 ? "" : (r * 100).toFixed(1) + "%"]), marks: [[3, "Start", "dn"], [24, "End"], [37, "Turned", "dn"]] });
  c("mtf_big", "Weekly chart: the main trend is up and price is back at old resistance near 500.", { path: [[0, 400], [10, 450], [15, 432], [26, 498], [32, 470], [43, 540], [51, 503]], n: 52, noise: 5, seed: 19, levels: [[500, "500", "up"]], h: 190 });
  c("mtf_small", "Hourly chart at the same moment: a long lower wick at 499, then buyers return.", { path: [[0, 528], [10, 518], [16, 521], [26, 504], [27, 503], [40, 522]], n: 41, noise: 2, seed: 23, levels: [[500, "500", "up"]], low: { 27: 499 }, marks: [[27, "Trigger", "dn"]], h: 200 });

  // ---- chart patterns (also used in the library) ----
  const shape = (name, cap, path, extra, n = path.at(-1)[0] + 1) => c(name, cap, { path, n, noise: 2.4, seed: 31, ...extra });
  shape("hs", "The head is the highest point and the right shoulder is lower. The close below the neckline completes it.", [[0, 440], [10, 480], [16, 460], [26, 505], [36, 460], [43, 481], [49, 458], [58, 425]], { levels: [[458, ""]], marks: [[10, "Shoulder"], [26, "Head"], [43, "Shoulder"], [16, "Neckline", "dn"]] });
  shape("ihs", "The upside-down version at a bottom.", [[0, 500], [10, 460], [16, 480], [26, 435], [36, 480], [43, 459], [49, 482], [58, 515]], { levels: [[482, ""]], marks: [[10, "Shoulder", "dn"], [26, "Head", "dn"], [43, "Shoulder", "dn"]] });
  shape("dtop", "Two failures at the same price, confirmed when the valley breaks.", [[0, 440], [14, 498], [24, 470], [34, 498], [43, 468], [52, 440]], { levels: [[469, ""]], marks: [[14, "Top 1"], [34, "Top 2"], [24, "Valley", "dn"]] });
  shape("dbottom", "The mirror image: two lows at the same price, confirmed above the peak between them.", [[0, 500], [14, 442], [24, 470], [34, 442], [43, 472], [52, 502]], { levels: [[471, ""]], marks: [[14, "Bottom 1", "dn"], [34, "Bottom 2", "dn"]] });
  shape("rounding", "Selling fades, then buying builds. The breakout clears the left rim.", [[0, 500], [8, 474], [18, 456], [28, 450], [38, 456], [48, 475], [55, 499], [61, 515]], { levels: [[500, "Rim"]] });
  shape("flag", "A steep pole, a short drift against it on lower volume, then the move resumes.", [[0, 420], [6, 423], [16, 484], [27, 470], [41, 530]], { volume: true, vol: Object.fromEntries([...range(10, i => [7 + i, 1.5]), ...range(11, i => [17 + i, .55]), ...range(6, i => [28 + i, 1.6])]), lines: [[16, 490, 28, 476, ""], [17, 477, 28, 464, ""]], marks: [[12, "Pole", "dn"], [22, "Flag"]] });
  shape("bearflag", "A steep fall, a weak bounce, then the fall resumes.", [[0, 530], [6, 527], [16, 466], [27, 480], [41, 420]], { lines: [[16, 472, 28, 487, ""], [17, 459, 28, 474, ""]] });
  shape("tri_asc", "Ascending triangle: a flat top and rising lows, then a break upward.", [[0, 460], [8, 498], [16, 470], [24, 498], [31, 481], [38, 498], [43, 490], [55, 528]], { lines: [[6, 502, 46, 502, ""], [14, 464, 46, 493, ""]] });
  shape("tri_desc", "Descending triangle: a flat bottom and falling highs, then a break down.", [[0, 540], [8, 502], [16, 530], [24, 502], [31, 519], [38, 502], [43, 510], [55, 472]], { lines: [[6, 498, 46, 498, ""], [14, 536, 46, 507, ""]] });
  shape("tri_sym", "Symmetrical triangle: both sides narrow. Wait for the break to learn the direction.", [[0, 450], [8, 510], [16, 462], [24, 500], [31, 472], [38, 493], [44, 480], [56, 522]], { lines: [[7, 515, 46, 490, ""], [15, 457, 46, 480, ""]] });
  shape("cup", "A rounded cup, a small handle near the old high, then the breakout.", [[0, 480], [5, 500], [14, 468], [24, 455], [34, 467], [44, 499], [51, 485], [55, 499], [64, 530]], { levels: [[501, "Rim"]], marks: [[24, "Cup", "dn"], [51, "Handle", "dn"]] });
  shape("wedge", "Rising wedge: each push is weaker, then the lower line breaks.", [[0, 440], [8, 470], [14, 452], [23, 484], [29, 470], [38, 494], [43, 485], [48, 497], [60, 448]], { lines: [[6, 475, 50, 502, ""], [12, 446, 49, 492, ""]] });
  shape("fwedge", "Falling wedge: selling weakens, then price breaks up.", [[0, 510], [8, 480], [14, 498], [23, 466], [29, 480], [38, 456], [43, 465], [48, 453], [60, 502]], { lines: [[6, 475, 50, 448, ""], [12, 504, 49, 458, ""]] });
  shape("rect", "Rectangle: a sideways box in the middle of a trend, then it continues.", [[0, 430], [8, 482], [14, 462], [21, 482], [28, 462], [35, 482], [41, 463], [55, 520]], { lines: [[7, 487, 46, 487, ""], [13, 458, 46, 458, ""]] });
  BH.shapes = [["hs", "Head and shoulders", "Bearish"], ["ihs", "Inverse head and shoulders", "Bullish"], ["dtop", "Double top", "Bearish"], ["dbottom", "Double bottom", "Bullish"], ["rounding", "Rounding bottom", "Bullish"], ["cup", "Cup and handle", "Bullish"], ["flag", "Bull flag", "Bullish"], ["bearflag", "Bear flag", "Bearish"], ["tri_asc", "Ascending triangle", "Bullish"], ["tri_desc", "Descending triangle", "Bearish"], ["tri_sym", "Symmetrical triangle", "Either way"], ["rect", "Rectangle", "Continues"], ["wedge", "Rising wedge", "Bearish"], ["fwedge", "Falling wedge", "Bullish"]];

  // ---- candlestick patterns: [open, high, low, close]; the last `k` candles are the pattern ----
  const down = [[92, 94, 82, 84], [84, 86, 73, 75], [75, 77, 64, 66]], up = down.map(([o, h, l, x]) => [150 - o, 150 - l, 150 - h, 150 - x]), flip = a => a.map(([o, h, l, x]) => [150 - o, 150 - l, 150 - h, 150 - x]);
  const P = BH.candles = [
    ["hammer", "Hammer", "Bullish", down, [[64, 67, 44, 66]], "Sellers pushed price far down and buyers took it all back. Needs a fall before it."],
    ["inv_hammer", "Inverted hammer", "Bullish", down, [[62, 82, 60, 64]], "Buyers tried for the first time. Weak by itself; wait for a strong next candle."],
    ["star", "Shooting star", "Bearish", up, [[88, 108, 84, 86]], "Buyers pushed up and were thrown back. Needs a rise before it."],
    ["hanging", "Hanging man", "Bearish", up, [[88, 89, 66, 86]], "Shaped like a hammer, but at the top. Heavy selling appeared during the day."],
    ["doji", "Doji", "Undecided", up, [[86, 96, 76, 86.4]], "Open and close are level. The push has met equal resistance."],
    ["dragonfly", "Dragonfly doji", "Bullish", down, [[66, 66.6, 46, 66.3]], "All of the day's selling was undone by the close."],
    ["gravestone", "Gravestone doji", "Bearish", up, [[84, 104, 83.4, 83.8]], "All of the day's buying was undone by the close."],
    ["spinning", "Spinning top", "Undecided", up, [[84, 95, 75, 87]], "A small body with wicks on both sides. Nobody won."],
    ["maru", "Bullish marubozu", "Bullish", down, [[62, 90.5, 61.5, 90]], "No wicks. Buyers were in control from open to close."],
    ["bmaru", "Bearish marubozu", "Bearish", up, [[88, 88.5, 59.5, 60]], "No wicks. Sellers were in control from open to close."],
    ["bull_engulf", "Bullish engulfing", "Bullish", down, [[66, 67, 56, 58], [56, 77, 54, 75]], "The green body swallows the red one. Buyers have overrun the sellers."],
    ["bear_engulf", "Bearish engulfing", "Bearish", up, flip([[66, 67, 56, 58], [56, 77, 54, 75]]), "The red body swallows the green one. Sellers have taken over."],
    ["harami", "Bullish harami", "Bullish", down, [[66, 67, 46, 48], [54, 60, 52, 59]], "A small body inside the last big one. Selling has paused."],
    ["bear_harami", "Bearish harami", "Bearish", up, flip([[66, 67, 46, 48], [54, 60, 52, 59]]), "A small body inside the last big one. Buying has paused."],
    ["piercing", "Piercing line", "Bullish", down, [[66, 67, 46, 48], [43, 62, 42, 60]], "Opens lower, then closes above the middle of the previous body."],
    ["dark", "Dark cloud cover", "Bearish", up, flip([[66, 67, 46, 48], [43, 62, 42, 60]]), "Opens higher, then closes below the middle of the previous body."],
    ["tweezer_b", "Tweezer bottom", "Bullish", down, [[66, 67, 48, 52], [52, 66, 48, 64]], "Two lows at the same price. The level held twice."],
    ["tweezer_t", "Tweezer top", "Bearish", up, flip([[66, 67, 48, 52], [52, 66, 48, 64]]), "Two highs at the same price. The level held twice."],
    ["morning", "Morning star", "Bullish", down, [[66, 67, 46, 48], [45, 49, 40, 43], [46, 66, 45, 64]], "Big fall, hesitation, big rise. A turn in three steps."],
    ["evening", "Evening star", "Bearish", up, flip([[66, 67, 46, 48], [45, 49, 40, 43], [46, 66, 45, 64]]), "Big rise, hesitation, big fall."],
    ["soldiers", "Three white soldiers", "Bullish", down, [[62, 74, 60, 72], [69, 83, 68, 81], [78, 93, 77, 91]], "Three strong green candles, each closing near its high."],
    ["crows", "Three black crows", "Bearish", up, flip([[62, 74, 60, 72], [69, 83, 68, 81], [78, 93, 77, 91]]), "Three strong red candles, each closing near its low."],
    ["inside", "Inside bar", "Either way", up, [[84, 106, 80, 103], [94, 100, 88, 97]], "The whole second candle fits in the first. Trade the break of the larger one."],
    ["three_in", "Three inside up", "Bullish", down, [[66, 67, 46, 48], [52, 60, 50, 59], [59, 74, 58, 72]], "A harami with its confirmation candle included."]
  ].map(([id, title, bias, ctx, pat, text]) => ({ id, title, bias, text, spec: { kind: "candles", data: [...ctx, ...pat], spans: [[ctx.length, ctx.length + pat.length - 1, ""]], bare: true, h: 150, alt: title } }));
  for (const [f, id] of [["p_hammer", "hammer"], ["p_star", "star"], ["p_doji", "doji"], ["p_maru", "maru"], ["p_bull_engulf", "bull_engulf"], ["p_bear_engulf", "bear_engulf"], ["p_morning", "morning"], ["p_evening", "evening"], ["p_harami", "harami"], ["p_piercing", "piercing"]]) { const p = P.find(x => x.id === id); F[f] = { ...p.spec, cap: p.title, half: true }; }

  // ---- indicators: 130 example days, the last 80 shown so averages are already warmed up ----
  const D = { path: [[0, 400], [30, 430], [50, 412], [78, 486], [88, 466], [104, 498], [116, 462], [129, 440]], n: 130, noise: 5, seed: 40, from: 50 }, FLAT = { path: [[0, 450], [50, 452], [60, 462], [70, 444], [80, 461], [90, 443], [101, 460], [112, 445], [121, 461], [129, 450]], n: 130, noise: 3.4, seed: 77, from: 50 };
  BH.demo = D; BH.demoFlat = FLAT;
  const ind = (name, cap, x, base = D) => c(name, cap, { ...base, ...x });
  ind("over_clean", "A readable chart: one trend tool, one momentum tool and volume. Nothing says the same thing twice.", { over: { ema: [20] }, panel: { rsi: 14 }, volume: true });
  ind("ma_two", "Blue: 20-day average. Orange: 50-day average. The fast one turns first.", { over: { ema: [20, 50] } });
  ind("ma_chop", "The same tools in a sideways market. The lines tangle, and each crossover comes too late.", { over: { ema: [9, 20] } }, FLAT);
  ind("macd", "The bars shrink before price turns. The lines cross soon after.", { panel: { macd: [12, 26, 9] } });
  ind("rsi", "In the rise RSI stays in the upper half. After the top it falls below 50 and stays there.", { panel: { rsi: 14 } });
  c("rsi_div", "Price makes a lower low. RSI makes a higher low. Selling is losing force.", { path: [[0, 520], [14, 512], [22, 516], [36, 452], [46, 474], [60, 447], [75, 490]], n: 76, noise: 2.6, seed: 9, from: 16, panel: { rsi: 14 }, lines: [[36, 447, 60, 441, ""]], marks: [[36, "Low", "dn"], [60, "Lower low", "dn"]] });
  ind("stoch", "In a range it swings from edge to edge in step with price.", { panel: { stoch: [14, 3, 3] } }, FLAT);
  ind("bb", "Blue: the bands. Orange: the middle average. Price walks the upper band in the strong rise.", { over: { bb: [20, 2] } });
  c("bb_squeeze", "The bands pinch during a quiet spell, then open wide as price breaks out.", { path: [[0, 430], [20, 455], [32, 447], [66, 450], [84, 492], [92, 486]], n: 93, noise: 2.3, seed: 15, from: 22, over: { bb: [20, 2] }, marks: [[56, "Squeeze", "dn"]] });
  ind("atr", "ATR rises when candles get longer, whether price is going up or down.", { panel: { atr: 14 } });
  ind("supertrend", "Green line under price: hold. Red line above price: stay out.", { over: { st: [10, 3] } });
  const DAYX = [[0, "9:15"], [18, "10:45"], [36, "12:15"], [54, "1:45"], [74, "3:30"]], smile = Object.fromEntries(range(75, i => [i, 1 + 1.5 * ((i - 37) / 37) ** 2]));
  c("vwap", "5-minute candles. Price stays above the orange VWAP line. The first pullback touches it and turns up.", { path: [[0, 500], [10, 509], [20, 505], [36, 516], [45, 510], [60, 522], [74, 526]], n: 75, noise: 1.3, seed: 28, vol: smile, over: { vwap: 1 }, volume: true, xl: DAYX });
  ind("adx", "Blue: ADX. Green: +DI. Red: −DI. ADX climbs in the strong rise and again in the fall.", { panel: { adx: 14 } });
  c("obv", "Price goes sideways, but OBV climbs. The breakout follows.", { path: [[0, 450], [10, 456], [18, 447], [28, 457], [37, 448], [47, 456], [55, 451], [68, 482]], n: 69, noise: 2, seed: 33, vol: Object.fromEntries(range(69, i => [i, (i < 10 || (i > 18 && i <= 28) || (i > 37 && i <= 47) || i > 55) ? 1.7 : .6])), volume: true, panel: { obv: 1 } });
  ind("psar", "The dots close in as the trend ages and force an exit.", { over: { psar: 1 } });
  ind("ichimoku", "Blue: conversion line. Orange: base line. Shaded: the cloud, which holds as support in the rise.", { over: { ichi: 1 }, from: 52 + 26 - 20 });
  const pv = C.pivots(520, 500, 516);
  c("pivots", "Yesterday's high 520, low 500 and close 516 give today's levels. Price opens above P and reaches R1.", { path: [[0, 514], [9, 513], [30, 523], [40, 517], [60, 524], [74, 521]], n: 75, noise: 1.1, seed: 13, levels: [[pv.r2, "R2", "dn"], [pv.r1, "R1", "dn"], [pv.p, "P"], [pv.s1, "S1", "up"]], xl: DAYX });
  c("combo", "Rising averages give direction. The dip to the 20 EMA gives location. The next strong close is the trigger.", { path: [[0, 400], [30, 430], [50, 426], [72, 478], [82, 463], [84, 468], [100, 505]], n: 101, noise: 2.6, seed: 52, from: 42, over: { ema: [20, 50] }, panel: { rsi: 14 }, marks: [[82, "Location", "dn"], [85, "Trigger"]] });

  // ---- intraday ----
  const day = (name, cap, path, x) => c(name, cap, { path, n: 75, noise: 1, seed: 61, vol: smile, xl: DAYX, ...x });
  day("orb", "The first 15 minutes trade between 498 and 504. A candle closes above with volume and the day trends.", [[0, 501], [1, 503.3], [2, 498.8], [3, 501], [9, 499.5], [14, 503], [17, 501.5], [19, 506.5], [32, 512], [40, 510], [60, 518], [74, 516]], { zones: [[498, 504, "", "z1"]], volume: true, vol: { ...smile, 18: 2.4, 19: 2.6 }, marks: [[5, "Opening range", "dn"], [19, "Breakout"]] });
  day("vwap_pull", "The day is up. Price drifts back to VWAP on lighter volume, turns, and makes a new high.", [[0, 500], [14, 512], [26, 507.5], [44, 519], [56, 513], [74, 523]], { over: { vwap: 1 }, volume: true, marks: [[26, "Entry area", "dn"]] });
  day("range_day", "A range day. VWAP is flat and both edges hold.", [[0, 502], [6, 508], [14, 499], [23, 507.5], [33, 499.5], [43, 507], [53, 499], [64, 506.5], [74, 503]], { over: { vwap: 1 }, zones: [[497, 499.5, "", "zg"], [507.5, 510, "", "zr"]] });
  const rel = (seed, path) => C.series({ path, n: 75, noise: .08, seed }).map((d, i) => [i, d.c]);
  F.rel_strength = { kind: "plot", cap: "Change since the open. The index falls and recovers. The strong share barely dips, then leads.", min: -1.1, max: 2.4, suf: "%", h: 200, sets: [{ name: "Strong share", cls: "s1", pts: rel(5, [[0, 0], [20, .1], [32, -.1], [50, .9], [74, 1.9]]) }, { name: "Nifty", cls: "s2", pts: rel(6, [[0, 0], [20, -.5], [32, -.8], [50, -.3], [74, .2]]) }], xl: DAYX };
  F.size_bars = { kind: "bars", cap: "Risking ₹2,000 each time. The wider the stop, the fewer the shares. The loss never changes.", rows: [2, 4, 8, 16, 40].map(s => [`Stop ₹${s} away`, 2000 / s, 2000 / s + " shares"]) };
  F.loss_intra = { kind: "bars", cap: "Individual intraday traders with a net loss in 2022-23. Source: SEBI study, July 2024.", rows: [["All traders", 71, "71%"], ["Under age 30", 76, "76%"], ["Over 500 trades a year", 80, "80%"]].map(r => [...r, "cd"]) };

  // ---- costs, fundamentals ----
  const ct = [["Delivery", "delivery", 500, 505, 200], ["Intraday", "intraday", 500, 505, 200], ["Nifty futures", "futures", 25000, 25050, N], ["Nifty option", "options", 200, 220, N]].map(([n, s, b, x, q]) => { const k = C.costs(s, b, x, q); return [n, k.total / k.gross * 100, `${C.inr(k.total)} of ${C.inr(k.gross)}`]; });
  F.cost_bars = { kind: "bars", cap: `Share of a winning trade lost to charges. Trades: 200 shares from ₹500 to ₹505; one Nifty future from 25,000 to 25,050; one Nifty option from ₹200 to ₹220.`, rows: ct };
  F.volume_smile = { kind: "bars", cap: "Typical shape of a day's volume, by hour. Illustration.", rows: [["9:15 to 10:15", 30, "30%"], ["10:15 to 11:15", 15, "15%"], ["11:15 to 12:15", 11, "11%"], ["12:15 to 1:15", 9, "9%"], ["1:15 to 2:15", 12, "12%"], ["2:15 to 3:30", 23, "23%"]] };
  F.index_weights = { kind: "bars", cap: "How a weighted index works: an invented index of five companies. The largest counts nine times as much as the smallest.", rows: [["Company A", 36, "36%"], ["Company B", 28, "28%"], ["Company C", 20, "20%"], ["Company D", 12, "12%"], ["Company E", 4, "4%"]] };
  F.waterfall = { kind: "bars", cap: "Where ₹100 of sales goes in the example company.", rows: [["Sales", 100, "₹100", "b1"], ["Materials, staff, other", 78, "₹78", "b2"], ["Depreciation", 4, "₹4", "b2"], ["Interest", 2, "₹2", "b2"], ["Tax", 4, "₹4", "b2"], ["Net profit", 12, "₹12", "cu"]] };
  F.cash_bars = { kind: "bars", cap: "A healthy pattern, in ₹ crore: the business brings in cash, and that cash pays for growth and debt.", rows: [["Operating", 140, "+140", "cu"], ["Investing", 80, "−80", "cd"], ["Financing", 35, "−35", "cd"], ["Left over", 25, "+25", "cu"]] };
  F.profit_vs_cash = { kind: "plot", cap: "Profit keeps rising while cash from operations falls away. This gap is the classic warning. In ₹ crore.", min: -50, max: 190, h: 200, sets: [{ name: "Net profit", cls: "s1", pts: [[1, 60], [2, 80], [3, 105], [4, 135], [5, 170]] }, { name: "Operating cash", cls: "s2", pts: [[1, 55], [2, 62], [3, 40], [4, 8], [5, -35]] }], xl: [[1, "Year 1"], [3, "Year 3"], [5, "Year 5"]] };
  F.roe_split = { kind: "bars", cap: "Three companies, each with a 20% ROE. Bars show how many rupees of assets each rupee of equity supports.", rows: [["Software, margin 18%", 1.1, "1.1×", "b1"], ["Jeweller, margin 4%", 2, "2×", "b1"], ["Indebted, margin 5%", 5, "5×", "cd"]] };
  F.pe_growth = { kind: "plot", cap: "Earnings per share from ₹10. Pay 40 times earnings for 25% growth, and by year 6 you are paying about 10 times.", pre: "₹", h: 200, min: 0, sets: [{ name: "25% a year", cls: "s1", pts: range(8, i => [i, 10 * 1.25 ** i]) }, { name: "5% a year", cls: "s2", pts: range(8, i => [i, 10 * 1.05 ** i]) }], xl: [[0, "Now"], [4, "Year 4"], [7, "Year 7"]] };
  const dv = g => Math.round(C.dcf(100, g, 10, 12, 5, 0, 10).perShare);
  F.dcf_range = { kind: "bars", cap: "Same company, three growth guesses for the next ten years. Discount rate 12%, long-run growth 5%.", rows: [[6, "Bad, 6%"], [12, "Normal, 12%"], [18, "Good, 18%"]].map(([g, n]) => [n, dv(g), C.inr(dv(g))]) };
  F.cycle = { kind: "plot", cap: "A cyclical company. Its P/E looks lowest at the top, when profits are about to fall.", h: 200, min: 0, max: 42, sets: [{ name: "Profit per share", cls: "s1", pts: range(41, i => [i, 15 + 11 * Math.sin(i / 40 * 4 * Math.PI - 1.2)]) }, { name: "P/E", cls: "s2", pts: range(41, i => { const e = 15 + 11 * Math.sin(i / 40 * 4 * Math.PI - 1.2), p = 190 + 60 * Math.sin(i / 40 * 4 * Math.PI - .8); return [i, Math.min(38, p / e)]; }) }] };

  // ---- futures ----
  const pay = (name, cap, legs, x = {}) => F[name] = { kind: "payoff", cap, legs, lot: N, spot: 25000, ...x };
  pay("pay_fut", "Long one future at 25,000: a straight line. Shown per unit.", [["F", 25000, 0, 1]], { span: 800 });
  F.margin_bars = { kind: "bars", cap: "One Nifty lot at 25,000. The deposit is small, but your gains and losses are on the full value. Approximate.", rows: [["Contract value", 25000 * N, C.inr(25000 * N)], ["Deposit, about 12.5%", 25000 * N / 8, C.inr(25000 * N / 8), "b2"]] };
  F.mtm = { kind: "bars", cap: "Daily cash flow for that position.", rows: [["Day 1, 25,080", 80 * N, "+" + C.inr(80 * N), "cu"], ["Day 2, 24,900", 180 * N, "−" + C.inr(180 * N), "cd"], ["Day 3, 24,950", 50 * N, "+" + C.inr(50 * N), "cu"]] };
  const spot = C.series({ path: [[0, 1000], [10, 1012], [18, 1003], [30, 1018]], n: 31, noise: 2, seed: 71 }).map((d, i) => [i, d.c]);
  F.converge = { kind: "plot", cap: "The future starts about ₹6 above the share, and the gap closes by expiry.", min: 994, max: 1026, h: 210, sets: [{ name: "Future", cls: "s2", pts: spot.map(([i, p]) => [i, p * (1 + .07 * (30 - i) / 365)]) }, { name: "Share", cls: "s1", pts: spot }], xl: [[0, "30 days left"], [30, "Expiry"]] };
  F.hedge = { kind: "plot", cap: "Change in value when the market moves, in ₹ lakh. Shares and short future nearly cancel out.", h: 210, sets: [{ name: "Shares", cls: "s1", pts: range(11, i => [i - 5, .26 * 1.25 * (i - 5)]) }, { name: "Short futures", cls: "s2", pts: range(11, i => [i - 5, -.325 * (i - 5)]) }, { name: "Together", cls: "s3", pts: range(11, i => [i - 5, 0]) }], min: -1.9, max: 1.9, xl: [[-5, "−5%"], [0, "Market"], [5, "+5%"]] };

  // ---- options ----
  F.loss_fo = { kind: "bars", cap: "Individual F&O traders with a net loss, by year. 2025-26 covers the top 15 brokers, so years are not perfectly comparable. Source: SEBI studies.", rows: [["2021-22", 90.2], ["2022-23", 91.7], ["2023-24", 91.1], ["2024-25", 91], ["2025-26", 87.7]].map(([y, v]) => [y, v, v + "%", "cd"]) };
  const c25 = ["C", 25000, 200], p25 = ["P", 25000, 180], c253 = ["C", 25300, 90], p247 = ["P", 24700, 80], p245 = ["P", 24500, 40], c255 = ["C", 25500, 45], leg = (o, q) => [...o, q];
  pay("pay_call", "Buy the 25,000 call at ₹200. The circle is break-even.", [leg(c25, 1)], { span: 800 });
  pay("pay_scall", "Sell the same call: the exact mirror image.", [leg(c25, -1)], { span: 800 });
  pay("pay_put", "Buy the 25,000 put at ₹180.", [leg(p25, 1)], { span: 800 });
  pay("pay_sput", "Sell the same put.", [leg(p25, -1)], { span: 800 });
  pay("st_bullcall", "Buy 25,000 call at ₹200, sell 25,300 call at ₹90.", [leg(c25, 1), leg(c253, -1)], { span: 450 });
  pay("st_bearput", "Buy 25,000 put at ₹180, sell 24,700 put at ₹80.", [leg(p25, 1), leg(p247, -1)], { span: 450 });
  pay("st_bullput", "Sell 24,700 put at ₹80, buy 24,500 put at ₹40.", [leg(p247, -1), leg(p245, 1)], { span: 400, spot: 24700 });
  pay("st_bearcall", "Sell 25,300 call at ₹90, buy 25,500 call at ₹45.", [leg(c253, -1), leg(c255, 1)], { span: 400, spot: 25300 });
  pay("st_straddle", "Buy the 25,000 call at ₹200 and the 25,000 put at ₹180.", [leg(c25, 1), leg(p25, 1)], { span: 900 });
  pay("st_strangle", "Buy the 25,300 call at ₹90 and the 24,700 put at ₹80.", [leg(c253, 1), leg(p247, 1)], { span: 600 });
  pay("st_sstraddle", "Sell the 25,000 call at ₹200 and the 25,000 put at ₹180.", [leg(c25, -1), leg(p25, -1)], { span: 900 });
  pay("st_condor", "Sell 24,700 put and 25,300 call. Buy 24,500 put and 25,500 call.", [leg(p247, -1), leg(c253, -1), leg(p245, 1), leg(c255, 1)], { span: 300 });
  pay("st_fly", "Buy 24,800 call at ₹320, sell two 25,000 calls at ₹200, buy 25,200 call at ₹125.", [["C", 24800, 320, 1], leg(c25, -2), ["C", 25200, 125, 1]], { span: 300 });
  pay("st_protput", "Own the share at ₹1,000, buy the 960 put at ₹12. Shown per share.", [["F", 1000, 0, 1], ["P", 960, 12, 1]], { spot: 1000, span: 120, lot: 1 });
  pay("st_covered", "Own the share at ₹1,000, sell the 1,040 call at ₹15. Shown per share.", [["F", 1000, 0, 1], ["C", 1040, 15, -1]], { spot: 1000, span: 120, lot: 1 });
  const nif = range(61, i => 24000 + i * 2000 / 60), gx = [[24000, "24,000"], [25000, "25,000"], [26000, "26,000"]];
  F.g_delta = { kind: "plot", cap: "Delta of the 25,000 call. With a month left it changes gently. On the last day it is almost a switch.", min: 0, max: 1.1, h: 220, sets: [{ name: "30 days left", cls: "s1", pts: nif.map(s => [s, C.option("C", s, 25000, 30, 13).delta]) }, { name: "1 day left", cls: "s2", pts: nif.map(s => [s, C.option("C", s, 25000, 1, 13).delta]) }], xl: gx };
  F.g_gamma = { kind: "plot", cap: "Gamma × 1,000. Near expiry it explodes around the strike.", min: 0, h: 210, sets: [{ name: "30 days left", cls: "s1", pts: nif.map(s => [s, 1000 * C.option("C", s, 25000, 30, 13).gamma]) }, { name: "1 day left", cls: "s2", pts: nif.map(s => [s, 1000 * C.option("C", s, 25000, 1, 13).gamma]) }], xl: gx };
  F.g_theta = { kind: "plot", cap: "Value of an ATM Nifty call as days pass, if nothing else changes.", pre: "₹", min: 0, h: 220, sets: [{ name: "Premium", cls: "s1", pts: range(46, i => [i, C.option("C", 25000, 25000, 45 - i, 13).price]) }], dots: [[38, C.option("C", 25000, 25000, 7, 13).price, "One week left", -12]], xl: [[0, "45 days left"], [45, "Expiry"]] };
  F.g_iv = { kind: "plot", cap: "The same ATM call with 30 days left, at different levels of IV.", pre: "₹", min: 0, h: 210, sets: [{ name: "Premium", cls: "s1", pts: range(23, i => [8 + i, C.option("C", 25000, 25000, 30, 8 + i).price]) }], xl: [[8, "IV 8%"], [19, "19%"], [30, "30%"]] };
  F.iv_crush = { kind: "plot", cap: "IV of a share around its results day. Typical shape, illustration.", suf: "%", min: 20, max: 62, h: 190, sets: [{ name: "IV", cls: "s1", pts: [[0, 30], [2, 31], [4, 34], [6, 39], [8, 47], [9, 55], [10, 30], [12, 29], [14, 29]] }], dots: [[9, 55, "Results", -10]], xl: [[0, "9 days before"], [14, "5 days after"]] };
  const sell = (() => { let v = 0; return range(25, i => [i, v += i === 21 ? -62 : 3]); })();
  F.seller_curve = { kind: "plot", cap: "Total profit of a naked option seller over 24 months, in ₹ thousand. Illustration.", h: 200, min: -10, max: 75, sets: [{ name: "Total profit", cls: "s1", pts: sell }], dots: [[21, sell[21][1], "One bad day", 22]], xl: [[0, "Start"], [24, "Month 24"]] };

  // ---- risk and wealth ----
  F.recovery = { kind: "plot", cap: "Gain needed to get back to where you started.", suf: "%", min: 0, h: 220, sets: [{ name: "Gain needed", cls: "s2", pts: range(76, i => [i, 100 * i / (100 - i)]) }], dots: [[50, 100, "Lose 50%, need 100%", 26]], xl: [[0, "No loss"], [75, "75% lost"]] };
  F.streak = { kind: "plot", cap: "What is left of ₹100 after losing trades in a row, by how much you risk on each.", pre: "₹", min: 0, max: 108, h: 220, sets: [["1%", 1, "s1"], ["5%", 5, "s3"], ["10%", 10, "s2"]].map(([n, r, cls]) => ({ name: n + " a trade", cls, pts: range(16, i => [i, 100 * (1 - r / 100) ** i]) })), xl: [[0, "Start"], [15, "15 losses"]] };
  F.rr_plot = { kind: "plot", cap: "Win rate needed to break even. Above the line you make money.", suf: "%", min: 0, max: 90, h: 210, sets: [{ name: "Break-even", cls: "s1", pts: range(39, i => { const r = .25 + i * .125; return [r, 100 / (1 + r)]; }) }], dots: [[2, 100 / 3, "2 to 1", 26]], xl: [[.25, "Reward ¼ of risk"], [5, "5 times"]] };
  const sip = C.sip(10000, 0, 12, 25), lk = v => v / 1e5;
  F.sip_plot = { kind: "plot", cap: "₹10,000 a month at an assumed 12% a year, in ₹ lakh. Real markets are far bumpier.", min: 0, h: 230, sets: [{ name: "Value", cls: "s1", pts: [[0, 0], ...sip.map(r => [r.y, lk(r.v)])] }, { name: "You put in", cls: "s2", pts: [[0, 0], ...sip.map(r => [r.y, lk(r.put)])] }], xl: [[0, "Start"], [15, "15 years"], [25, "25"]] };
  F.fee_plot = { kind: "bars", cap: "The same SIP after 25 years, with returns of 12% and with 1.5% lost to fees each year.", rows: [["Low fee", 12], ["1.5% more in fees", 10.5]].map(([n, r], i) => { const v = C.sip(10000, 0, r, 25).at(-1).v; return [n, v, "₹" + (v / 1e7).toFixed(2) + " cr", i ? "b2" : "b1"]; }) };
  F.diversify = { kind: "plot", cap: "Yearly swings of a portfolio of equal, half-related shares. The benefit is mostly over by 15 to 20.", suf: "%", min: 15, h: 200, sets: [{ name: "Yearly swing", cls: "s1", pts: range(40, i => [i + 1, 35 * Math.sqrt(1 / (i + 1) + (1 - 1 / (i + 1)) * .3)]) }], xl: [[1, "1 share"], [20, "20"], [40, "40"]] };
  F.alloc = { kind: "bars", cap: "An example for a 30-year-old with a steady job, after the emergency fund. Not a recommendation.", rows: [["Index funds", 55, "55%"], ["Debt, PPF, EPF", 25, "25%"], ["Own share picks", 10, "10%"], ["Gold", 7, "7%"], ["Trading", 3, "3%", "cd"]] };
})();
