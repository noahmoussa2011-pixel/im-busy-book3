/* I'm Busy — Unified Reader & Theme Engine */
(function () {
  const PREFS_KEY = "im_busy_prefs_v2";
  const PROG_KEY = "im_busy_progress_v2";
  const THEMES = ["paper", "sepia", "slate", "ink"];

  const defaultPrefs = {
    theme: "paper",
    font: "serif",
    size: 19,
    lh: "1.76",
    width: "66ch"
  };

  function loadPrefs() {
    try {
      return Object.assign({}, defaultPrefs, JSON.parse(localStorage.getItem(PREFS_KEY) || "{}"));
    } catch (_) {
      return Object.assign({}, defaultPrefs);
    }
  }

  function savePrefs(p) {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch (_) {}
  }

  function applyPrefs(p) {
    document.documentElement.setAttribute("data-theme", p.theme);
    const root = document.documentElement.style;
    root.setProperty("--reader-font", p.font === "sans" ? "var(--font-sans)" : "var(--font-serif)");
    root.setProperty("--reader-size", p.size + "px");
    root.setProperty("--reader-lh", p.lh);
    root.setProperty("--reader-width", p.width);

    document.querySelectorAll(".swatch[data-t]").forEach(el => {
      el.classList.toggle("active", el.dataset.t === p.theme);
    });
    document.querySelectorAll("[data-font]").forEach(el => {
      el.classList.toggle("active", el.dataset.font === p.font);
    });
    document.querySelectorAll("[data-lh]").forEach(el => {
      el.classList.toggle("active", el.dataset.lh === p.lh);
    });
    document.querySelectorAll("[data-width]").forEach(el => {
      el.classList.toggle("active", el.dataset.width === p.width);
    });
    const sizeOut = document.getElementById("size-val");
    if (sizeOut) sizeOut.textContent = p.size + "px";
  }

  function loadProgress() {
    try { return JSON.parse(localStorage.getItem(PROG_KEY) || "{}"); }
    catch (_) { return {}; }
  }

  function saveProgress(prog) {
    try { localStorage.setItem(PROG_KEY, JSON.stringify(prog)); } catch (_) {}
  }

  let prefs = loadPrefs();
  applyPrefs(prefs);

  // Privacy-friendly live visitor counter (Abacus JSON API)
  const COUNTER_BASE = "https://abacus.jasoncameron.dev";
  const COUNTER_NS = "im-busy-saga-2026";
  const isStatsPage = window.location.pathname.endsWith("/stats.html") || window.STATS_PAGE === true;

  function fetchCount(action, key) {
    return fetch(`${COUNTER_BASE}/${action}/${COUNTER_NS}/${key}`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => (d && typeof d.value === "number" ? d.value : null))
      .catch(() => null);
  }

  function showVisitorBadge(val) {
    if (typeof val !== "number") return;
    const text = `${val.toLocaleString()} ${val === 1 ? "visitor" : "visitors"}`;
    document.querySelectorAll(".live-visitor-count").forEach(el => {
      el.textContent = text;
    });
  }

  if (!isStatsPage) {
    const UNIQUE_FLAG = "im_busy_u_v1";
    const SITE_SESS = "im_busy_s_v1";
    let alreadyUnique = false;
    let alreadySession = false;
    try {
      alreadyUnique = localStorage.getItem(UNIQUE_FLAG) === "1";
      alreadySession = sessionStorage.getItem(SITE_SESS) === "1";
    } catch (_) {}

    if (!alreadyUnique) {
      fetchCount("hit", "unique_visitors").then(v => {
        if (v !== null) {
          try { localStorage.setItem(UNIQUE_FLAG, "1"); } catch (_) {}
          showVisitorBadge(v);
        }
      });
    } else {
      fetchCount("get", "unique_visitors").then(showVisitorBadge);
    }

    if (!alreadySession) {
      fetchCount("hit", "site_views").then(v => {
        if (v !== null) {
          try { sessionStorage.setItem(SITE_SESS, "1"); } catch (_) {}
        }
      });
    }

    if (window.BOOK_DATA && window.BOOK_DATA.id) {
      const bKey = `${window.BOOK_DATA.id}_views`;
      const bFlag = `im_busy_b_${window.BOOK_DATA.id}_v1`;
      let bDone = false;
      try { bDone = sessionStorage.getItem(bFlag) === "1"; } catch (_) {}
      if (!bDone) {
        fetchCount("hit", bKey).then(v => {
          if (v !== null) {
            try { sessionStorage.setItem(bFlag, "1"); } catch (_) {}
          }
        });
      }
    }
  }

  // Quick theme cycle button (used on Home & Reader)
  document.querySelectorAll("[data-cycle-theme]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = (THEMES.indexOf(prefs.theme) + 1) % THEMES.length;
      prefs.theme = THEMES[idx];
      savePrefs(prefs);
      applyPrefs(prefs);
    });
  });

  // Home page Continue Reading bar
  const resumeBar = document.getElementById("resume-bar");
  if (resumeBar) {
    const prog = loadProgress();
    if (prog.lastBook && prog.books && prog.books[prog.lastBook]) {
      const b = prog.books[prog.lastBook];
      const titleEl = document.getElementById("resume-title");
      const linkEl = document.getElementById("resume-link");
      if (titleEl && linkEl) {
        titleEl.textContent = `${b.bookTitle} — ${b.chLabel}: ${b.chName}`;
        linkEl.href = `${b.page}#ch-${b.chIndex}`;
        resumeBar.classList.add("visible");
      }
    }
    return;
  }

  // Reader mode
  const DATA = window.BOOK_DATA;
  if (!DATA) return;

  const chs = DATA.chapters;
  let current = 0;

  const header = document.getElementById("site-header");
  const progressBar = document.getElementById("read-progress");
  const topChLabel = document.getElementById("header-ch-label");
  const kickerEl = document.getElementById("ch-kicker");
  const titleEl = document.getElementById("ch-title");
  const metaEl = document.getElementById("ch-meta");
  const proseEl = document.getElementById("prose");
  const prevBtn = document.getElementById("prev-ch");
  const nextBtn = document.getElementById("next-ch");
  const prevName = document.getElementById("prev-name");
  const nextName = document.getElementById("next-name");
  const nextBookBox = document.getElementById("next-book-banner");
  const drawer = document.getElementById("drawer");
  const backdrop = document.getElementById("drawer-backdrop");
  const tocList = document.getElementById("toc-list");
  const tocSearch = document.getElementById("toc-search");
  const settingsPop = document.getElementById("settings-popover");

  function openDrawer(show) {
    drawer.classList.toggle("open", show);
    backdrop.classList.toggle("open", show);
    if (show && settingsPop) settingsPop.classList.remove("open");
  }

  function renderToc(filter) {
    const q = (filter || "").trim().toLowerCase();
    const prog = loadProgress();
    const doneSet = new Set((prog.books && prog.books[DATA.id] && prog.books[DATA.id].done) || []);
    tocList.innerHTML = "";
    chs.forEach((c, idx) => {
      const hay = `${c.label} ${c.name}`.toLowerCase();
      if (q && !hay.includes(q)) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "toc-btn" + (idx === current ? " active" : "");
      btn.innerHTML =
        `<span class="toc-left"><span class="toc-num">${c.label}${doneSet.has(idx) ? " · ✓" : ""}</span>` +
        `<span class="toc-title">${c.name}</span></span>` +
        `<span class="toc-right">${c.mins}m</span>`;
      btn.addEventListener("click", () => {
        loadChapter(idx, true);
        openDrawer(false);
      });
      tocList.appendChild(btn);
    });
  }

  function recordProgress(idx, markDone) {
    const prog = loadProgress();
    prog.books = prog.books || {};
    const prev = prog.books[DATA.id] || { done: [] };
    const done = new Set(prev.done || []);
    if (markDone) done.add(idx);
    prog.lastBook = DATA.id;
    prog.books[DATA.id] = {
      bookTitle: `Book ${DATA.num}: ${DATA.title}`,
      page: DATA.page,
      chIndex: idx,
      chLabel: chs[idx].label,
      chName: chs[idx].name,
      done: Array.from(done)
    };
    saveProgress(prog);
  }

  function loadChapter(idx, scrollTop) {
    current = Math.max(0, Math.min(chs.length - 1, idx));
    const c = chs[current];
    topChLabel.textContent = `${c.label}: ${c.name}`;
    kickerEl.textContent = `${DATA.roman} · ${c.label}`;
    titleEl.textContent = c.name;
    metaEl.textContent = `${c.words.toLocaleString()} words · ~${c.mins} min read`;
    proseEl.innerHTML = c.html;

    prevBtn.disabled = current === 0;
    prevName.textContent = current > 0 ? `${chs[current - 1].label}: ${chs[current - 1].name}` : "Beginning of book";

    nextBtn.disabled = current === chs.length - 1;
    nextName.textContent = current < chs.length - 1 ? `${chs[current + 1].label}: ${chs[current + 1].name}` : "End of book";

    if (nextBookBox) {
      nextBookBox.style.display = current === chs.length - 1 ? "flex" : "none";
    }

    if (history.replaceState) {
      history.replaceState(null, "", `#ch-${current}`);
    }
    recordProgress(current, false);
    renderToc(tocSearch ? tocSearch.value : "");
    if (scrollTop) window.scrollTo({ top: 0, behavior: "instant" });
    updateScrollBar();
  }

  function updateScrollBar() {
    const doc = document.documentElement;
    const total = doc.scrollHeight - window.innerHeight;
    const pct = total > 0 ? Math.min(100, Math.max(0, (window.scrollY / total) * 100)) : 0;
    progressBar.style.width = pct.toFixed(1) + "%";
    if (pct > 88) recordProgress(current, true);
  }

  // Auto-hide header on scroll down
  let lastY = window.scrollY;
  window.addEventListener("scroll", () => {
    updateScrollBar();
    const y = window.scrollY;
    if (y > 120 && y > lastY + 8 && !settingsPop.classList.contains("open")) {
      header.classList.add("is-hidden");
    } else if (y < lastY - 6 || y < 80) {
      header.classList.remove("is-hidden");
    }
    lastY = y;
  }, { passive: true });

  // Controls
  document.getElementById("open-drawer").addEventListener("click", () => openDrawer(true));
  document.getElementById("close-drawer").addEventListener("click", () => openDrawer(false));
  backdrop.addEventListener("click", () => openDrawer(false));

  if (tocSearch) {
    tocSearch.addEventListener("input", () => renderToc(tocSearch.value));
  }

  const toggleSettings = document.getElementById("open-settings");
  toggleSettings.addEventListener("click", (e) => {
    e.stopPropagation();
    settingsPop.classList.toggle("open");
  });
  document.addEventListener("click", (e) => {
    if (settingsPop.classList.contains("open") && !settingsPop.contains(e.target) && e.target !== toggleSettings) {
      settingsPop.classList.remove("open");
    }
  });

  document.querySelectorAll(".swatch[data-t]").forEach(el => {
    el.addEventListener("click", () => { prefs.theme = el.dataset.t; savePrefs(prefs); applyPrefs(prefs); });
  });
  document.querySelectorAll("[data-font]").forEach(el => {
    el.addEventListener("click", () => { prefs.font = el.dataset.font; savePrefs(prefs); applyPrefs(prefs); });
  });
  document.querySelectorAll("[data-lh]").forEach(el => {
    el.addEventListener("click", () => { prefs.lh = el.dataset.lh; savePrefs(prefs); applyPrefs(prefs); });
  });
  document.querySelectorAll("[data-width]").forEach(el => {
    el.addEventListener("click", () => { prefs.width = el.dataset.width; savePrefs(prefs); applyPrefs(prefs); });
  });
  document.getElementById("size-dec").addEventListener("click", () => {
    prefs.size = Math.max(15, prefs.size - 1); savePrefs(prefs); applyPrefs(prefs);
  });
  document.getElementById("size-inc").addEventListener("click", () => {
    prefs.size = Math.min(25, prefs.size + 1); savePrefs(prefs); applyPrefs(prefs);
  });

  prevBtn.addEventListener("click", () => { if (current > 0) loadChapter(current - 1, true); });
  nextBtn.addEventListener("click", () => { if (current < chs.length - 1) loadChapter(current + 1, true); });

  document.addEventListener("keydown", (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    if (e.key === "ArrowLeft" && current > 0) loadChapter(current - 1, true);
    else if (e.key === "ArrowRight" && current < chs.length - 1) loadChapter(current + 1, true);
    else if (e.key === "m" || e.key === "M") openDrawer(!drawer.classList.contains("open"));
    else if (e.key === "t" || e.key === "T") {
      const idx = (THEMES.indexOf(prefs.theme) + 1) % THEMES.length;
      prefs.theme = THEMES[idx]; savePrefs(prefs); applyPrefs(prefs);
    } else if (e.key === "Escape") {
      openDrawer(false);
      settingsPop.classList.remove("open");
    }
  });

  // Initial chapter from hash or saved progress
  let startIdx = 0;
  const hashMatch = location.hash.match(/^#ch-(\d+)$/);
  if (hashMatch) {
    startIdx = parseInt(hashMatch[1], 10);
  } else {
    const prog = loadProgress();
    if (prog.books && prog.books[DATA.id] && typeof prog.books[DATA.id].chIndex === "number") {
      startIdx = prog.books[DATA.id].chIndex;
    }
  }
  loadChapter(startIdx, false);
})();
