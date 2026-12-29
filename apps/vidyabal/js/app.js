{
  const C = VBCore, books = VB.books, main = document.getElementById("main"), esc = C.esc;
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  for (const b of books) {
    b.chapters.forEach((c, i) => { c.n = i + 1; c.book = b; });
    b.read = C.parseRead(get("vidyabal.read." + b.id), b.chapters.length);
  }
  const url = c => `#${c.book.key}-${c.n}`, isRead = c => c.book.read.includes(c.n);
  const count = b => b.read.length ? `${b.read.length} of ${b.chapters.length} read` : `${b.chapters.length} chapters`;
  const row = (c, showBook) => `<li><a href="${url(c)}"><span>${c.n}</span><b>${esc(c.t)}${showBook ? `<small>${esc(c.book.title)}</small>` : ""}</b><i>${isRead(c) ? "Read" : ""}</i></a></li>`;
  const rows = (cs, showBook) => `<ul class="list">${cs.map(c => row(c, showBook)).join("")}</ul>`;
  const results = (cs, q, showBook) => {
    const hits = C.search(cs, q);
    return hits.length ? `<h2 class="group">${hits.length} found</h2>${rows(hits, showBook)}` : "<p>No chapter matches. Try one simple word, such as boss, anger or money.</p>";
  };
  const board = b => `<div class="board ${b.key}">${b.chapters.map((c, i) => `<a href="${url(c)}" class="${isRead(c) ? "read" : i % 2 ? "dk" : ""}" aria-label="${c.n}. ${esc(c.t)}" title="${c.n}. ${esc(c.t)}">${C.fig(C.figOf(c))}</a>`).join("")}</div>`;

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
    main.innerHTML = `<section class="intro"><h1>Great books on power and people, one short chapter at a time</h1>
      ${last ? `<a class="btn" href="${url(last)}">Continue: ${esc(last.t)}</a>` : ""}</section>
      <a class="facing" href="#facing"><b>What are you facing?</b><span>Pick a situation and get the chapters that help.</span></a>${searchHTML}`;
    searchable(books.flatMap(b => b.chapters), "Search all books", `<div class="shelf">${books.map(b => `<a class="book ${b.key}" href="#${b.key}">
      <span class="strip">${b.chapters.slice(0, 5).map(c => C.fig(C.figOf(c))).join("")}</span>
      <h2>${esc(b.title)}</h2><p>${esc(b.author)}</p><p class="n">${count(b)}</p></a>`).join("")}</div>`, true);
    document.title = "Vidyabal: knowledge is power";
  }

  function bookPage(b) {
    const next = C.nextUnread(b.read, b.chapters.length), done = b.read.length === b.chapters.length;
    main.innerHTML = `<section class="hero ${b.key}"><div><h1>${esc(b.title)}</h1><p>${esc(b.author)}, ${b.yearShort || b.year}</p><p>${esc(b.blurb)}</p>
      <a class="btn" href="#${b.key}-${next}">${done ? "Read again" : b.read.length ? `Continue with chapter ${next}` : "Start chapter 1"}</a></div>${board(b)}</section>${searchHTML}`;
    searchable(b.chapters, "Search this book", Object.entries(b.groups).map(([id, name]) => `<h2 class="group">${name}</h2>${rows(b.chapters.filter(c => c.g === id))}`).join("")
      + `<p class="note">${b.note ? esc(b.note) + "<br><br>" : ""}${esc(b.source)}</p>`);
    document.title = `${b.title} | Vidyabal`;
  }

  function chapter(c) {
    const b = c.book, total = b.chapters.length;
    if (!isRead(c)) { b.read.push(c.n); set("vidyabal.read." + b.id, JSON.stringify(b.read)); }
    set("vidyabal.last", `${b.key}-${c.n}`);
    const link = (x, s) => x ? `<a href="${url(x)}"><small>${s}</small>${esc(x.t)}</a>` : "";
    main.innerHTML = `<div class="top ${c.v}"><div><div><p><a href="#${b.key}">${esc(b.title)}</a><br>Chapter ${c.n} of ${total}${c.o ? `: ${esc(c.o)}` : ""}</p><h1>${esc(c.t)}</h1><p class="tag">${C.verdicts[c.v]}</p></div>${C.fig(C.figOf(c), c.cap)}</div></div>
      <article><p class="lead">${esc(c.idea)}</p>
      ${c.qt ? `<blockquote>\u201c${/^[a-z]/.test(c.qt) ? "\u2026" : ""}${esc(c.qt)}\u201d</blockquote>` : ""}
      ${c.why ? `<p class="why">${esc(c.why)}</p>` : ""}
      <h2>${esc(c.ex[0])}</h2><p>${esc(c.ex[1])}</p>
      <h2>How to use it</h2><ul>${c.use.map(u => `<li>${esc(u)}</li>`).join("")}</ul>
      ${c.back ? `<h2>When it backfires</h2><p>${esc(c.back)}</p><h2>Protect yourself</h2>` : "<h2>Take care</h2>"}<p>${esc(c.guard)}</p>
      <nav aria-label="Chapters">${link(b.chapters[c.n - 2], "Previous")}${link(b.chapters[c.n], "Next") || `<a href="#${b.key}"><small>Finished</small>Back to the book</a>`}</nav></article>`;
    document.title = `${c.t} | Vidyabal`;
  }

  function facing() {
    main.innerHTML = `<section class="intro dark"><h1>What are you facing?</h1></section><div class="wrap"><ul class="list plain">${VB.situations.map((s, i) => `<li><a href="#facing-${i + 1}"><b>${esc(s.t)}</b></a></li>`).join("")}</ul></div>`;
    document.title = "What are you facing? | Vidyabal";
  }

  function situation(s) {
    main.innerHTML = `<section class="intro dark"><p><a href="#facing">All situations</a></p><h1>${esc(s.t)}</h1></section><article><p class="lead">${esc(s.tip)}</p>
      ${s.help ? `<p class="help">${esc(s.help)}</p>` : ""}<h2>Read these</h2><div class="picks">${s.picks.map(([id, why]) => {
        const c = find(id);
        return `<a class="${c.book.key}" href="${url(c)}">${C.fig(C.figOf(c))}<span><b>${esc(why)}</b>${esc(c.t)}<small>${esc(c.book.title)}, chapter ${c.n}</small></span></a>`;
      }).join("")}</div></article>`;
    document.title = `${s.t} | Vidyabal`;
  }

  function about() {
    main.innerHTML = `<article><h1>About Vidyabal</h1><br>
      <p>Vidyabal means the strength that comes from knowledge. It explains well-known books, chapter by chapter.</p>
      <h2>These are study notes, not the books</h2><p>Titles, explanations, advice and drawings are original. For the authors' own words, read the books. This site is not connected with the authors or publishers. Everyday examples are invented to illustrate a point.</p>
      ${books.map(b => `<h2>${esc(b.title)}</h2><p>${esc(b.author)}, ${b.year}. ${esc(b.source)}</p>`).join("")}
      <h2>What the colours mean</h2><ul><li>Blue, use it freely: good for you and fair to others.</li><li>Yellow, handle with care: useful, but easy to overdo.</li><li>Red, learn it to spot it: harmful when used on people, so know the signs.</li></ul>
      <p><br>These ratings are our opinion.</p><h2>Health</h2><p>${esc(books.find(b => b.note).note)}</p>
      <nav><a href="#home">All books</a></nav></article>`;
    document.title = "About | Vidyabal";
  }

  function find(h) {
    const m = /^([a-z]+)-(\d+)$/.exec(h), b = m && books.find(x => x.key === m[1]);
    return b && b.chapters[m[2] - 1];
  }
  function route(first) {
    const h = location.hash.slice(1), c = find(h), b = books.find(x => x.key === h), f = /^facing-(\d+)$/.exec(h), s = f && VB.situations[f[1] - 1];
    if (c) chapter(c); else if (b) bookPage(b); else if (s) situation(s); else if (h.startsWith("facing")) facing(); else if (h === "about") about(); else home();
    if (first !== true) { scrollTo(0, 0); main.focus({ preventScroll: true }); }
  }
  addEventListener("hashchange", route);
  route(true);
  // Offline support for the web version. The Android app already bundles its files.
  if ("serviceWorker" in navigator && location.protocol === "https:" && !/nkApp/.test(navigator.userAgent)) navigator.serviceWorker.register("sw.js").catch(() => {});
}
