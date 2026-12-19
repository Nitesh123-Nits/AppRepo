// Offer Ready preferences. The app is a content reader: the only thing kept on the device is the theme.
(function () {
  "use strict";
  const KEY = "offer-ready:prefs";
  const blank = () => ({ theme: "dark" });
  let prefs;
  try { prefs = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || "{}")); }
  catch { prefs = blank(); }
  if (prefs.theme !== "light" && prefs.theme !== "dark") prefs.theme = "dark";
  // The old progress-tracking store is no longer used; drop it so it does not take space.
  try { localStorage.removeItem("offer-ready:v1"); localStorage.removeItem("or:view"); } catch { /* storage unavailable */ }

  function save() { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* private mode: keep in memory */ } }
  window.ORStore = {
    get theme() { return prefs.theme; },
    setTheme(t) { prefs.theme = t === "light" ? "light" : "dark"; save(); },
    toggleTheme() { this.setTheme(prefs.theme === "light" ? "dark" : "light"); },
  };
})();
