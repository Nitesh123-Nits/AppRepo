{
  const C = VBCore, book = VB.books[0], laws = book.chapters, KEY = "vidyabal.read." + book.id;
  const main = document.getElementById("main");
  let read = [];
  try { read = C.parseRead(localStorage.getItem(KEY), laws.length); } catch {}
  const markRead = n => {
    if (read.includes(n)) return;
    read.push(n);
    try { localStorage.setItem(KEY, JSON.stringify(read)); } catch {}
  };

  const row = c => `<li><a href="#law-${c.n}"><span>${c.n}</span><b>${C.esc(c.t)}</b><i>${read.includes(c.n) ? "Read" : ""}</i></a></li>`;
  const listHTML = q => {
    if (q.trim()) {
      const hits = C.search(laws, q);
      return hits.length ? `<h2 class="group">${hits.length} found</h2><ul class="list">${hits.map(row).join("")}</ul>` : "<p>No chapter matches. Try one simple word, such as boss, anger or money.</p>";
    }
    return Object.entries(book.groups).map(([id, name]) =>
      `<h2 class="group">${name}</h2><ul class="list">${laws.filter(c => c.g === id).map(row).join("")}</ul>`).join("");
  };

  function home() {
    const next = C.nextUnread(read, laws.length);
    main.innerHTML = `<section class="hero"><div><h1>${book.title}</h1>
      <p>The book by ${book.author}, explained in 48 short chapters. Each has one example, how to use the idea, and how to protect yourself from it.</p>
      <a class="btn" href="#law-${next}">${read.length ? `Continue with chapter ${next}` : "Start chapter 1"}</a></div>
      <div class="board">${laws.map((c, i) => `<a href="#law-${c.n}" class="${read.includes(c.n) ? "read" : (i + (i >> 3)) % 2 ? "dk" : ""}" aria-label="${c.n}. ${C.esc(c.t)}" title="${c.n}. ${C.esc(c.t)}">${C.fig(c.fig)}</a>`).join("")}</div></section>
      <div class="wrap"><input id="q" type="search" placeholder="Search the chapters" aria-label="Search the chapters"><div id="list">${listHTML("")}</div></div>`;
    document.getElementById("q").addEventListener("input", e => { document.getElementById("list").innerHTML = listHTML(e.target.value); });
    document.title = "Vidyabal: knowledge is power";
  }

  function chapter(c) {
    markRead(c.n);
    const prev = laws[c.n - 2], next = laws[c.n], link = (x, s) => x ? `<a href="#law-${x.n}"><small>${s}</small>${C.esc(x.t)}</a>` : "";
    main.innerHTML = `<div class="top ${c.v}"><div><div><p>Chapter ${c.n} of ${laws.length}</p><h1>${C.esc(c.t)}</h1><p class="tag">${C.verdicts[c.v]}</p></div>${C.fig(c.fig, c.cap)}</div></div>
      <article><p class="lead">${C.esc(c.idea)}</p>
      <p class="why">${C.esc(c.why)}</p>
      <h2>${C.esc(c.ex[0])}</h2><p>${C.esc(c.ex[1])}</p>
      <h2>How to use it</h2><ul>${c.use.map(u => `<li>${C.esc(u)}</li>`).join("")}</ul>
      <h2>When it backfires</h2><p>${C.esc(c.back)}</p>
      <h2>Protect yourself</h2><p>${C.esc(c.guard)}</p>
      <nav aria-label="Chapters">${link(prev, "Previous")}${link(next, "Next") || '<a href="#home"><small>Finished</small>All chapters</a>'}</nav></article>`;
    document.title = `${c.n}. ${c.t} | Vidyabal`;
  }

  function about() {
    main.innerHTML = `<article><h1>About Vidyabal</h1><br>
      <p>Vidyabal means the strength that comes from knowledge. It explains well-known books on power, chapter by chapter.</p>
      <h2>These are study notes, not the book</h2><p>Chapter numbers follow the laws in ${book.author}'s ${book.title} (${book.year}). The titles, stories, advice and drawings here are original. For his own words and examples, read the book. This site is not connected with the author or publisher.</p>
      <h2>What the colours mean</h2><ul><li>Blue, use it freely: good for you and fair to others.</li><li>Yellow, handle with care: useful, but easy to overdo.</li><li>Red, learn it to spot it: harmful when used on people, so know the signs.</li></ul>
      <p><br>These ratings are our opinion. In the drawings, the filled circle is usually you.</p>
      <nav><a href="#home">All chapters</a></nav></article>`;
    document.title = "About | Vidyabal";
  }

  function route(first) {
    const h = location.hash.slice(1), m = /^law-(\d+)$/.exec(h), c = m && laws[m[1] - 1];
    if (c) chapter(c); else if (h === "about") about(); else home();
    if (first !== true) { scrollTo(0, 0); main.focus({ preventScroll: true }); }
  }
  addEventListener("hashchange", route);
  route(true);
  // Offline support for the web version. The Android app already bundles its files.
  if ("serviceWorker" in navigator && location.protocol === "https:" && !/nkApp/.test(navigator.userAgent)) navigator.serviceWorker.register("sw.js").catch(() => {});
}
