{
  const C = VBCore, books = VB.books, main = document.getElementById("main"), header = document.querySelector("header"), esc = C.esc;
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const EN = {
    verdicts: C.verdicts, headline: "Great books on power and people, one short chapter at a time", about: "About",
    facing: "What are you facing?", facingSub: "Pick a situation and get the chapters that help.", allSituations: "All situations", readThese: "Read these",
    searchAll: "Search all books", searchBook: "Search this book", noMatch: "No chapter matches. Try one simple word, such as boss, anger or money.",
    found: n => `${n} found`, chapters: n => `${n} chapters`, readOf: (a, b) => `${a} of ${b} read`, chapterOf: (n, t) => `Chapter ${n} of ${t}`, bookChapter: (b, n) => `${b}, chapter ${n}`,
    read: "Read", resume: t => `Continue: ${t}`, start: "Start chapter 1", again: "Read again", goOn: n => `Continue with chapter ${n}`,
    use: "How to use it", back: "When it backfires", guard: "Protect yourself", care: "Take care",
    prev: "Previous", next: "Next", finished: "Finished", toBook: "Back to the book", allBooks: "All books",
    aboutTitle: "About Vidyabal", aboutLead: "Vidyabal means the strength that comes from knowledge. It explains well-known books, chapter by chapter.",
    notesTitle: "These are study notes, not the books", notes: "Titles, explanations, advice and drawings are original. For the authors' own words, read the books. This site is not connected with the authors or publishers. Everyday examples are invented to illustrate a point.",
    coloursTitle: "What the colours mean", colours: ["Blue, use it freely: good for you and fair to others.", "Yellow, handle with care: useful, but easy to overdo.", "Red, learn it to spot it: harmful when used on people, so know the signs."],
    opinion: "These ratings are our opinion.", health: "Health"
  };

  for (const b of books) {
    b.chapters.forEach((c, i) => { c.n = i + 1; c.book = b; });
    b.read = C.parseRead(get("vidyabal.read." + b.id), b.chapters.length);
  }

  // Language. The Hindi files are only loaded when someone asks for Hindi.
  const HI_FILES = ["law", "war-niti", "charm", "carnegie", "prince", "ui"];
  let lang = "en", T = EN, hindi = null;
  const loadScript = src => new Promise((ok, fail) => {
    const s = Object.assign(document.createElement("script"), { src, onload: ok, onerror: () => { s.remove(); fail(new Error(src)); } });
    document.head.append(s);
  });
  async function useLang(next) {
    if (next === "hi" && !hindi) {
      for (const f of HI_FILES) await loadScript(`js/hi/${f}.js`);
      hindi = C.buildHindi(books, VB.hi);
    }
    lang = next;
    T = lang === "hi" ? VB.hi.ui : EN;
    document.documentElement.lang = lang;
    set("vidyabal.lang", lang);
  }
  /** Text of a chapter, book or situation in the current language. */
  const L = c => lang === "hi" ? hindi.get(c) : c;
  const B = b => lang === "hi" ? { ...VB.hi.books[b.key], yearShort: "" } : b;
  const S = i => {
    const s = VB.situations[i], h = lang === "hi" && VB.hi.situations[i];
    return h ? { t: h[0], tip: h[1], picks: s.picks.map((p, j) => [p[0], h[2][j]]), help: h[3] } : s;
  };

  function head(error) {
    const other = lang === "hi" ? "English" : "हिन्दी";
    header.innerHTML = `<a class="brand" href="#home">${lang === "hi" ? "विद्याबल" : "Vidyabal"}</a><a href="#about">${T.about}</a><button id="lang" type="button" lang="${lang === "hi" ? "en" : "hi"}">${other}</button>`;
    const btn = document.getElementById("lang");
    if (error) btn.insertAdjacentHTML("beforebegin", '<span role="status">Hindi did not load. Check your connection and try again.</span>');
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      const y = scrollY;
      try { await useLang(lang === "hi" ? "en" : "hi"); } catch { return head(true); }
      head(); show(); scrollTo(0, y);
      document.getElementById("lang").focus({ preventScroll: true });
    });
  }

  const url = c => `#${c.book.key}-${c.n}`, isRead = c => c.book.read.includes(c.n);
  const count = b => b.read.length ? T.readOf(b.read.length, b.chapters.length) : T.chapters(b.chapters.length);
  const row = (c, showBook) => `<li><a href="${url(c)}"><span>${c.n}</span><b>${esc(L(c).t)}${showBook ? `<small>${esc(B(c.book).title)}</small>` : ""}</b><i>${isRead(c) ? T.read : ""}</i></a></li>`;
  const rows = (cs, showBook) => `<ul class="list">${cs.map(c => row(c, showBook)).join("")}</ul>`;
  const results = (cs, q, showBook) => {
    const hits = C.search(cs, q, L);
    return hits.length ? `<h2 class="group">${T.found(hits.length)}</h2>${rows(hits, showBook)}` : `<p>${T.noMatch}</p>`;
  };
  const board = b => `<div class="board ${b.key}">${b.chapters.map((c, i) => {
    const name = `${c.n}. ${esc(L(c).t)}`;
    return `<a href="${url(c)}" class="${isRead(c) ? "read" : i % 2 ? "dk" : ""}" aria-label="${name}" title="${name}">${C.fig(C.figOf(c))}</a>`;
  }).join("")}</div>`;
  const title = t => { document.title = t ? `${t} | Vidyabal` : "Vidyabal: knowledge is power"; };

  /** Search box that swaps `rest` for results while there is text in it. */
  function searchable(cs, label, rest, showBook) {
    const q = document.getElementById("q"), out = document.getElementById("list");
    q.placeholder = label; q.setAttribute("aria-label", label);
    out.innerHTML = rest;
    q.addEventListener("input", () => { out.innerHTML = q.value.trim() ? results(cs, q.value, showBook) : rest; });
  }
  const searchHTML = '<div class="wrap"><input id="q" type="search"><div id="list"></div></div>';

  function home() {
    const last = find(get("vidyabal.last") || "");
    main.innerHTML = `<section class="intro"><h1>${T.headline}</h1>
      ${last ? `<a class="btn" href="${url(last)}">${esc(T.resume(L(last).t))}</a>` : ""}</section>
      <a class="facing" href="#facing"><b>${T.facing}</b><span>${T.facingSub}</span></a>${searchHTML}`;
    searchable(books.flatMap(b => b.chapters), T.searchAll, `<div class="shelf">${books.map(b => `<a class="book ${b.key}" href="#${b.key}">
      <span class="strip">${b.chapters.slice(0, 5).map(c => C.fig(C.figOf(c))).join("")}</span>
      <h2>${esc(B(b).title)}</h2><p>${esc(B(b).author)}</p><p class="n">${count(b)}</p></a>`).join("")}</div>`, true);
    title();
  }

  function bookPage(b) {
    const x = B(b), next = C.nextUnread(b.read, b.chapters.length), done = b.read.length === b.chapters.length;
    main.innerHTML = `<section class="hero ${b.key}"><div><h1>${esc(x.title)}</h1><p>${esc(x.author)}, ${x.yearShort || x.year}</p><p>${esc(x.blurb)}</p>
      <a class="btn" href="#${b.key}-${next}">${done ? T.again : b.read.length ? T.goOn(next) : T.start}</a></div>${board(b)}</section>${searchHTML}`;
    searchable(b.chapters, T.searchBook, Object.entries(x.groups).map(([id, name]) => `<h2 class="group">${name}</h2>${rows(b.chapters.filter(c => c.g === id))}`).join("")
      + `<p class="note">${x.note ? esc(x.note) + "<br><br>" : ""}${esc(x.source)}</p>`);
    title(x.title);
  }

  function chapter(c) {
    const b = c.book, x = L(c);
    if (!isRead(c)) { b.read.push(c.n); set("vidyabal.read." + b.id, JSON.stringify(b.read)); }
    set("vidyabal.last", `${b.key}-${c.n}`);
    const link = (o, s) => o ? `<a href="${url(o)}"><small>${s}</small>${esc(L(o).t)}</a>` : "";
    main.innerHTML = `<div class="top ${c.v}"><div><div><p><a href="#${b.key}">${esc(B(b).title)}</a><br>${T.chapterOf(c.n, b.chapters.length)}${x.o ? `: ${esc(x.o)}` : ""}</p><h1>${esc(x.t)}</h1><p class="tag">${T.verdicts[c.v]}</p></div>${C.fig(C.figOf(c), x.cap)}</div></div>
      <article><p class="lead">${esc(x.idea)}</p>
      ${x.qt ? `<blockquote>\u201c${/^[a-z]/.test(x.qt) ? "\u2026" : ""}${esc(x.qt)}\u201d</blockquote>` : ""}
      ${x.why ? `<p class="why">${esc(x.why)}</p>` : ""}
      <h2>${esc(x.ex[0])}</h2><p>${esc(x.ex[1])}</p>
      <h2>${T.use}</h2><ul>${x.use.map(u => `<li>${esc(u)}</li>`).join("")}</ul>
      ${x.back ? `<h2>${T.back}</h2><p>${esc(x.back)}</p><h2>${T.guard}</h2>` : `<h2>${T.care}</h2>`}<p>${esc(x.guard)}</p>
      <nav>${link(b.chapters[c.n - 2], T.prev)}${link(b.chapters[c.n], T.next) || `<a href="#${b.key}"><small>${T.finished}</small>${T.toBook}</a>`}</nav></article>`;
    title(x.t);
  }

  function facing() {
    main.innerHTML = `<section class="intro dark"><h1>${T.facing}</h1></section><div class="wrap"><ul class="list plain">${VB.situations.map((_, i) => `<li><a href="#facing-${i + 1}"><b>${esc(S(i).t)}</b></a></li>`).join("")}</ul></div>`;
    title(T.facing);
  }

  function situation(s) {
    main.innerHTML = `<section class="intro dark"><p><a href="#facing">${T.allSituations}</a></p><h1>${esc(s.t)}</h1></section><article><p class="lead">${esc(s.tip)}</p>
      ${s.help ? `<p class="help">${esc(s.help)}</p>` : ""}<h2>${T.readThese}</h2><div class="picks">${s.picks.map(([id, why]) => {
        const c = find(id);
        return `<a class="${c.book.key}" href="${url(c)}">${C.fig(C.figOf(c))}<span><b>${esc(why)}</b>${esc(L(c).t)}<small>${esc(T.bookChapter(B(c.book).title, c.n))}</small></span></a>`;
      }).join("")}</div></article>`;
    title(s.t);
  }

  function about() {
    main.innerHTML = `<article><h1>${T.aboutTitle}</h1><br><p>${T.aboutLead}</p>
      <h2>${T.notesTitle}</h2><p>${T.notes}</p>
      ${books.map(b => `<h2>${esc(B(b).title)}</h2><p>${esc(B(b).author)}, ${B(b).year}. ${esc(B(b).source)}</p>`).join("")}
      <h2>${T.coloursTitle}</h2><ul>${T.colours.map(x => `<li>${x}</li>`).join("")}</ul>
      <p><br>${T.opinion}</p><h2>${T.health}</h2><p>${esc(B(books.find(b => b.note)).note)}</p>
      <nav><a href="#home">${T.allBooks}</a></nav></article>`;
    title(T.about);
  }

  function find(h) {
    const m = /^([a-z]+)-(\d+)$/.exec(h), b = m && books.find(x => x.key === m[1]);
    return b && b.chapters[m[2] - 1];
  }
  function show() {
    const h = location.hash.slice(1), c = find(h), b = books.find(x => x.key === h), f = /^facing-(\d+)$/.exec(h);
    if (c) chapter(c); else if (b) bookPage(b); else if (f && VB.situations[f[1] - 1]) situation(S(f[1] - 1)); else if (h.startsWith("facing")) facing(); else if (h === "about") about(); else home();
  }
  addEventListener("hashchange", () => { show(); scrollTo(0, 0); main.focus({ preventScroll: true }); });

  if (get("vidyabal.lang") === "hi") useLang("hi").then(() => head(), () => head(true)).then(show);
  else { head(); show(); }
  // Offline support for the web version. The Android app already bundles its files.
  if ("serviceWorker" in navigator && location.protocol === "https:" && !/nkApp/.test(navigator.userAgent)) navigator.serviceWorker.register("sw.js").catch(() => {});
}
