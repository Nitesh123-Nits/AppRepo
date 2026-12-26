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
    gov: "M3 21h18M4 10h16L12 4zM6 10v8M10 10v8M14 10v8M18 10v8", bank: "M3 6h18v12H3zM9 12a3 3 0 106 0 3 3 0 00-6 0zM6 9v.500M18 15v.500", defence: "M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z", it: "M4 5h16v11H4zM9 20h6M12 16v4", finance: "M5 20V11M12 20V4M19 20v-6", office: "M5 21V3h9v18M14 9h5v12M8 7h3M8 11h3M8 15h3M3 21h18", engg: "M9 12a3 3 0 106 0 3 3 0 00-6 0zM12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M5 19l3-3M16 8l3-3", hosp: "M3 18a9 9 0 0118 0zM2 21h20M12 9V6M10 6h4", creative: "M4 20l4-1L20 7l-3-3L5 16z",
  };
  P.edu = P.teach; P.health = P.care; P.trade = P.repair; P.agri = P.farm;
  return n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;
})();
