// Line icons, 24×24, stroke = currentColor.
const Icons = (() => {
  const P = {
    food: "M4 11h16a8 8 0 01-16 0zM8 21h8M9 3c-1 1.500-1 2.500 0 4M13 3c-1 1.500-1 2.500 0 4", retail: "M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 01-6 0 3 3 0 01-6 0 3 3 0 01-6 0zM10 20v-5h4v5",
    freelance: "M5 5h14v10H5zM2 19h20M9 9l-2 1.500L9 12M15 9l2 1.500L15 12", creator: "M3 6h12v12H3zM15 11l6-3v8l-6-3", teach: "M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6",
    tech: "M13 2L5 14h6l-1 8 9-13h-6z", beauty: "M6 6a3 3 0 106 0 3 3 0 00-6 0zM6 18a3 3 0 106 0 3 3 0 00-6 0zM11.500 7.500L21 17M11.500 16.500L21 7", repair: "M14 6a5 5 0 016-3l-3 3 1 2 2 1 3-3a5 5 0 01-7 6l-9 9-3-3 9-9z",
    craft: "M4 20L18 6M18 6a2 2 0 113-2 2 2 0 01-3 2zM4 20c4-8 0-10 4-13s6 2 4 6-1 7 7 7", make: "M3 21V10l6 4v-4l6 4V4h4l1 17zM7 17h2M12 17h2", farm: "M12 21V9M12 13c-5 0-7-3-7-7 5 0 7 3 7 7zM12 11c0-4 2-7 7-7 0 5-2 7-7 7zM5 21h14",
    transport: "M2 6h12v10H2zM14 10h4l4 3v3h-8M5.500 18.500a2 2 0 104 0 2 2 0 00-4 0zM15.500 18.500a2 2 0 104 0 2 2 0 00-4 0z", events: "M3 5h18v16H3zM3 10h18M8 2v5M16 2v5M9 15l2 2 4-4", care: "M12 21C5 16 2 12 3 8c1-4 6-5 9-1 3-4 8-3 9 1 1 4-2 8-9 13zM12 10v5M9.500 12.500h5", money: "M3 21h18M5 21V9l7-6 7 6v12M9 21v-6h6v6",
    home: "M3 11l9-8 9 8M5 10v11h14V10", ideas: "M9 18h6M10 21h4M8 15a7 7 0 118 0v1H8z", jobs: "M3 8h18v12H3zM8 8V4h8v4M3 13h18", guide: "M4 4h7a1 1 0 011 1v16a3 3 0 00-3-2H4zM20 4h-7a1 1 0 00-1 1v16a3 3 0 013-2h5z", saved: "M6 3h12v18l-6-5-6 5z",
    back: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", search: "M4 11a7 7 0 1014 0 7 7 0 00-14 0zM20 20l-4-4", share: "M12 15V3M8 7l4-4 4 4M5 12v9h14v-9", theme: "M12 3a9 9 0 100 18zM12 3a9 9 0 010 18", warn: "M12 3l10 18H2zM12 10v5M12 18v.500", out: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
    tools: "M5 2h14v20H5zM8 5h8v4H8zM8.500 13v.500M12 13v.500M15.500 13v.500M8.500 17.500v.500M12 17.500v.500M15.500 17v1", copy: "M8 8h12v13H8zM16 8V3H4v13h4", plan: "M6 2h9l4 4v16H6zM9 11h7M9 15h7M9 7h3", percent: "M5 19L19 5M6 7a2 2 0 104 0 2 2 0 00-4 0zM14 17a2 2 0 104 0 2 2 0 00-4 0z", exit: "M10 4H4v16h6M9 12h11M16 8l4 4-4 4", tag: "M3 3h9l9 9-9 9-9-9zM8 8v.500", chat: "M3 4h18v13H9l-5 4v-4H3zM7 9h10M7 13h6", book: "M4 4h7a1 1 0 011 1v16a3 3 0 00-3-2H4zM20 4h-7a1 1 0 00-1 1v16a3 3 0 013-2h5z",
    women: "M12 13a5 5 0 100-10 5 5 0 000 10zM4 21c0-5 3-8 8-8s8 3 8 8zM9 14c4 1 7 4 8 7", rupee: "M7 4h10M7 9h10M8 4h3c6 0 6 9 0 9H8l7 7",
    gov: "M3 21h18M4 10h16L12 4zM6 10v8M10 10v8M14 10v8M18 10v8", bank: "M3 6h18v12H3zM9 12a3 3 0 106 0 3 3 0 00-6 0zM6 9v.500M18 15v.500", defence: "M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z", it: "M4 5h16v11H4zM9 20h6M12 16v4", finance: "M5 20V11M12 20V4M19 20v-6", office: "M5 21V3h9v18M14 9h5v12M8 7h3M8 11h3M8 15h3M3 21h18", engg: "M9 12a3 3 0 106 0 3 3 0 00-6 0zM12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M5 19l3-3M16 8l3-3", hosp: "M3 18a9 9 0 0118 0zM2 21h20M12 9V6M10 6h4", creative: "M4 20l4-1L20 7l-3-3L5 16z",
  };
  P.edu = P.teach; P.health = P.care; P.trade = P.repair; P.agri = P.farm;
  const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;
  // A painted bazaar street for the home banner: shop, tea umbrella, auto, laptop shop, tree, solar house, tractor.
  const awn = (x, y, w, n) => Array.from({ length: n }, (_, i) => `<path d="M${x + i * w / n} ${y}h${w / n}l${(i - n / 2 + 1) * 1.500} 16a${w / n / 2} 7 0 01-${w / n} 0z" fill="${i % 2 ? "#fff" : "#16140d"}"/>`).join("");
  const wheel = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#16140d"/><circle cx="${x}" cy="${y}" r="${r / 2.800}" fill="#fff"/>`;
  icon.bazaar = `<svg class="bazaar" viewBox="0 0 980 104" fill="none" stroke="#16140d" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
    <path d="M-3000 101H4000"/>
    <g><path d="M20 101V30h118v71" fill="#fff"/><path d="M30 14h98v16H30z" fill="#16140d"/>${awn(20, 32, 118, 8)}<path d="M34 101V72h40v29M84 62h42v22H84z"/><path d="M90 84v-9h8v9M104 84V72h8v12M116 84v-6h6v6" fill="#16140d"/></g>
    <g><path d="M196 101V24M156 40a40 24 0 0180 0z" fill="#fff"/><path d="M182 40a14 24 0 0128 0z" fill="#16140d"/><path d="M160 66h72v24h-72z" fill="#fff"/><path d="M160 78h72"/><path d="M172 66V56h14v10M206 66v-7h12v7" fill="#16140d"/>${wheel(174, 93, 8)}${wheel(218, 93, 8)}</g>
    <g><path d="M262 90V62q4-24 26-24h36q8 0 8 10v42z" fill="#fff"/><path d="M262 66h70v24h-70z" fill="#16140d"/><path d="M272 62q3-16 16-16h6v16zM302 46h20v16h-20z"/>${wheel(276, 92, 9)}${wheel(320, 92, 9)}</g>
    <g><path d="M362 101V18h104v83" fill="#fff"/><path d="M362 18h104v14H362z" fill="#16140d"/><path d="M374 42h36v24h-36zM370 72h44M424 101V46h30v55"/><path d="M386 50l-5 4 5 4M398 50l5 4-5 4M447 74v2"/></g>
    <g><path d="M506 101V62" stroke-width="6"/><path d="M506 12c16 0 24 12 20 24 12 6 8 28-8 28h-24c-16 0-20-22-8-28-4-12 4-24 20-24z" fill="#16140d"/></g>
    <g><path d="M556 101V52l46-30 46 30v49" fill="#fff"/><path d="M546 58l56-37 56 37"/><path d="M610 24l34 22-6 9-34-22z" fill="#16140d"/><path d="M621 31l-6 9M632 38l-6 9" stroke="#fff" stroke-width="1.500"/><path d="M590 101V72h24v29M566 66h14v14h-14zM624 66h14v14h-14z"/></g>
    <g><path d="M694 82V56h30l6-24h32v26h30v24z" fill="#fff"/><path d="M738 40h16v18h-20zM782 58V40"/><path d="M730 32h38"/>${wheel(716, 82, 19)}${wheel(784, 90, 11)}</g>
    <g><path d="M836 101V34h118v67" fill="#fff"/>${awn(836, 34, 118, 8)}<path d="M846 14h98v18h-98z" fill="#16140d"/><path d="M850 101V66h26v35M888 68h56v22h-56z"/><path d="M898 90V76l6-4 6 4v14M922 90V74h12v16"/></g></svg>`;
  // Three women at work: tailoring, laptop, home bakery.
  const woman = (x, dark) => `<g transform="translate(${x} 0)"><circle cx="17" cy="15" r="7" fill="#16140d"/><path d="M12 82c0-26 6-38 24-38s24 12 24 38z" fill="${dark ? "#16140d" : "#fff"}"/><path d="M27 46c14 6 24 18 27 36" stroke="${dark ? "#fff" : "#16140d"}" stroke-width="5"/><path d="M31 36h10v10h-10z" fill="#fff"/><circle cx="36" cy="25" r="13.500" fill="#fff"/><path d="M22 29c-2-14 5-19 14-19s16 5 14 19c-2-7-6-10-14-11-7 1-12 4-14 11z" fill="#16140d"/><circle cx="36" cy="20.500" r="1.200" fill="#16140d"/><path d="M31 27v.500M41 27v.500M32.500 32c2 2 5 2 7 0"/></g>`;
  icon.women = `<svg class="wart" viewBox="0 0 390 124" fill="none" stroke="#16140d" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M-3000 121H4000"/>${woman(34, false)}${woman(160, true)}${woman(286, false)}
    <g fill="#fff"><path d="M12 84h116v10H12zM138 84h116v10H138zM264 84h116v10H264z"/></g><path d="M20 94v27M120 94v27M146 94v27M246 94v27M272 94v27M372 94v27"/>
    <path d="M84 84V62h34v10h-22v12z" fill="#16140d"/><circle cx="118" cy="66" r="5" fill="#fff"/><path d="M100 72v12M22 84c4-8 14-10 22-6 6 2 8 4 10 6z" fill="#fff"/>
    <path d="M206 84l5-24h34l-5 24z" fill="#fff"/><path d="M200 84h44M222 70l3 3-3 3"/>
    <path d="M338 84V68h34v16zM344 68V58h22v10z" fill="#fff"/><path d="M338 74c4 4 7-3 11 0s7 3 11 0 8 3 12 0M355 58v-7"/><circle cx="355" cy="48" r="1.500" fill="#16140d"/><path d="M272 84h18l-3-10h-12z" fill="#16140d"/></svg>`;
  return icon;
})();
