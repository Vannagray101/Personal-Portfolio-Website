/* =========================================================
   Savannah Griffiths — portfolio interactivity
   1. Pixel garden (hero canvas)
   2. Project filters
   3. Project dialog
   4. Mobile nav
   5. Copy email + footer year
   ========================================================= */

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- 1. Pixel garden ----------
   The canvas is a grid of square "pixels" (CELL css px each).
   Each plant is a list of cells {dx, dy, c} relative to where it was planted,
   revealed one cell at a time so it looks like it's growing. */
(function pixelGarden() {
  const canvas = document.getElementById("garden-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let CELL = 10;         // size of one pixel, in CSS px
  const GROUND_ROWS = 9;   // rows of grass + soil at the bottom (roots grow in here)
  const MAX_PLANTS = 40;
  const COLORS = {
    stem: "#3F7A4E", leaf: "#6FA36A", dark: "#2A5236", dirt: "#4A3C2C", dirtDark: "#33291F", root: "#EFE6CC",
    petal: ["#F2B8A8", "#BFE3EA", "#7F98E0", "#B83A78", "#D9B65E", "#9A7FE0"],
    center: ["#3A0B2E", "#D9B65E", "#EFE6CC"],
  };

  // Flower head shapes. "p" = petal colour, "c" = centre colour, "d" = darker petal
  const BLOOMS = [
    // daisy
    ["..p..", ".ppp.", "ppcpp", ".ppp.", "..p.."],
    // tulip
    ["p.p.p", "ppppp", "pdpdp", ".ppp."],
    // round bloom
    [".ppp.", "ppdpp", "pdcdp", "ppdpp", ".ppp."],
    // little bells
    ["pp.pp", "pc.cp", "....."],
    // sunflower-ish
    [".p.p.", "ppppp", "pcccp", "ppppp", ".p.p."],
    // big cosmos
    ["..p.p..", ".ppdpp.", "ppdcdpp", ".pcccp.", "ppdcdpp", ".ppdpp.", "..p.p.."],
    // big rose
    ["..ppp..", ".pdddp.", "pdpppdp", "pdpcpdp", "pddpddp", ".ppppp.", "..ppp.."],
  ];

  let cols = 0, rows = 0, dpr = 1;
  let plants = [];
  let grass = [];       // random grass tuft heights per column
  let animating = false;

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    // Pixel size follows the page's text size, so flowers keep the same proportion on every screen
    CELL = Math.round(10 * parseFloat(getComputedStyle(document.documentElement).fontSize) / 16);
    cols = Math.ceil(rect.width / CELL);
    rows = Math.ceil(rect.height / CELL);
    if (grass.length < cols) {
      for (let i = grass.length; i < cols; i++) grass.push(Math.random() < 0.3 ? (Math.random() < 0.4 ? 2 : 1) : 0);
    }
    drawAll();
  }

  function px(x, y, color) {
    ctx.fillStyle = color;
    const s = CELL * dpr;
    ctx.fillRect(Math.round(x * s), Math.round(y * s), Math.ceil(s), Math.ceil(s));
  }

  function groundTop() { return rows - GROUND_ROWS; }

  function drawGround() {
    const g = groundTop();
    for (let x = 0; x < cols; x++) {
      px(x, g, COLORS.stem);
      px(x, g + 1, (x % 3 === 0) ? COLORS.dark : COLORS.stem);
      for (let y = g + 2; y < rows; y++) px(x, y, ((x * 7 + y * 13) % 11 === 0) ? COLORS.dirtDark : COLORS.dirt);
      for (let t = 1; t <= grass[x]; t++) px(x, g - t, COLORS.leaf);
    }
  }

  // Build every cell of a plant, in the order it should grow
  function makePlant(fx) {
    const cells = [];
    // roots first: a taproot that wanders down through the soil, with a few side roots
    const depth = Math.max(3, GROUND_ROWS - 3);
    let rx = 0;
    for (let y = 2; y < 2 + depth; y++) {
      if (y > 3 && Math.random() < 0.3) rx += Math.random() < 0.5 ? -1 : 1;
      cells.push({ dx: rx, dy: y, c: COLORS.root });
      if (y > 2 && y < depth && Math.random() < 0.35) {
        const side = Math.random() < 0.5 ? -1 : 1;
        cells.push({ dx: rx + side, dy: y, c: COLORS.root });
        cells.push({ dx: rx + side * 2, dy: y + 1, c: COLORS.root });
      }
    }
    const maxH = Math.max(8, groundTop() - 6);
    const height = Math.round(rand(0.3, 0.75) * maxH);
    let x = 0;
    for (let y = 1; y <= height; y++) {
      if (y > 2 && Math.random() < 0.18) x += Math.random() < 0.5 ? -1 : 1;
      cells.push({ dx: x, dy: -y, c: COLORS.stem });
      // leaves sprout off the stem now and then
      if (y > 2 && y < height - 3 && Math.random() < 0.16) {
        const side = Math.random() < 0.5 ? -1 : 1;
        cells.push({ dx: x + side, dy: -y, c: COLORS.leaf });
        cells.push({ dx: x + side * 2, dy: -y - 1, c: COLORS.leaf });
      }
    }
    // flower head, centred on the top of the stem
    const shape = pick(BLOOMS);
    const petal = pick(COLORS.petal);
    let center = pick(COLORS.center);
    if (center === petal) center = "#3A0B2E";
    const w = shape[0].length, h = shape.length;
    shape.forEach((row, r) => {
      [...row].forEach((ch, i) => {
        if (ch === ".") return;
        const color = ch === "c" ? center : ch === "d" ? shade(petal) : petal;
        cells.push({ dx: x + i - Math.floor(w / 2), dy: -height - (h - r), c: color });
      });
    });
    return { fx, cells, shown: reduceMotion ? cells.length : 0 };
  }

  // slightly darker version of a hex colour, for petal shading
  function shade(hex) {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.round(v * 0.82));
    return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
  }

  function drawPlant(p, from = 0) {
    const baseX = Math.round(p.fx * (cols - 1));
    const baseY = groundTop();
    for (let i = from; i < p.shown; i++) {
      const cell = p.cells[i];
      px(baseX + cell.dx, baseY + cell.dy, cell.c);
    }
  }

  function drawAll() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawGround();
    plants.forEach((p) => drawPlant(p));
  }

  // Grow each unfinished plant by a couple of cells per frame
  function tick() {
    let growing = false;
    plants.forEach((p) => {
      if (p.shown < p.cells.length) {
        const before = p.shown;
        p.shown = Math.min(p.cells.length, p.shown + 1);
        drawPlant(p, before);
        growing = true;
      }
    });
    if (growing) requestAnimationFrame(tick);
    else animating = false;
  }

  function plant(fx) {
    plants.push(makePlant(fx));
    if (plants.length > MAX_PLANTS) { plants.shift(); drawAll(); }
    if (reduceMotion) { drawAll(); return; }
    if (!animating) { animating = true; requestAnimationFrame(tick); }
  }

  canvas.addEventListener("click", (e) => {
    const rect = canvas.getBoundingClientRect();
    plant((e.clientX - rect.left) / rect.width);
  });

  document.getElementById("garden-plant")?.addEventListener("click", () => plant(rand(0.05, 0.95)));
  document.getElementById("garden-clear")?.addEventListener("click", () => { plants = []; drawAll(); });

  // Redraw on resize (debounced)
  let resizeTimer;
  window.addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 120); });

  resize();
  // A few flowers to start: the page's one opening moment
  [0.16, 0.42, 0.63, 0.86].forEach((fx, i) => setTimeout(() => plant(fx + rand(-0.04, 0.04)), reduceMotion ? 0 : 250 + i * 380));
})();

/* ---------- 2. Project filters ---------- */
(function projectFilters() {
  const buttons = document.querySelectorAll(".filter");
  const projects = document.querySelectorAll(".project");
  const status = document.getElementById("filter-status");

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const filter = btn.dataset.filter;
      buttons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });

      let count = 0;
      projects.forEach((p) => {
        const match = filter === "all" || p.dataset.tags.split(" ").includes(filter);
        p.hidden = !match;
        if (match) count++;
      });

      status.textContent = filter === "all" ? "" :
        `Showing ${count} ${count === 1 ? "project" : "projects"} in ${btn.textContent}.`;
    });
  });
})();

/* ---------- 3. Project dialog ----------
   Copies the title, meta and the <template class="project-more"> content
   from the clicked article into one shared <dialog>.
   - If the template has a .dialog-media block (videos), that replaces the card image.
   - [data-youtube] frames become a muted, autoplaying YouTube embed.
   - [data-itch-id] blocks become the itch.io game card.
   - <video> clips autoplay silently; missing files leave the placeholder text showing.
   Closing the dialog empties it, which stops every video. */
(function projectDialog() {
  const dialog = document.getElementById("project-dialog");
  if (!dialog || typeof dialog.showModal !== "function") return;

  const title = document.getElementById("dialog-title");
  const meta = document.getElementById("dialog-meta");
  const thumb = document.getElementById("dialog-thumb");
  const content = document.getElementById("dialog-content");
  let opener = null;

  function fillThumb(article) {
    const src = article.querySelector(".thumb");
    thumb.innerHTML = "";
    thumb.className = "dialog-thumb";
    if (src.tagName === "IMG") {
      const img = src.cloneNode();
      img.className = "";
      thumb.appendChild(img);
    } else {
      src.classList.forEach((c) => c !== "thumb" && thumb.classList.add(c));
    }
  }

  function buildYouTube(frame) {
    const id = frame.dataset.youtube.trim();
    if (!id) return;
    const iframe = document.createElement("iframe");
    iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&mute=1&playsinline=1&rel=0`;
    iframe.title = "Playthrough video";
    iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    iframe.allowFullscreen = true;
    frame.appendChild(iframe);
    frame.classList.add("is-loaded");
  }

  function buildItch(box) {
    const id = box.dataset.itchId.trim();
    if (!id) {
      // No embed ID yet: show a plain link to the game page instead
      const url = box.dataset.itchUrl;
      if (url) box.innerHTML = `<a class="btn btn-primary" href="${url}" target="_blank" rel="noopener">Play on itch.io</a>`;
      box.classList.add("is-link");
      return;
    }
    box.innerHTML = "";
    const iframe = document.createElement("iframe");
    iframe.src = `https://itch.io/embed/${encodeURIComponent(id)}?linkback=true`;
    iframe.title = "Play on itch.io";
    box.appendChild(iframe);
  }

  function startClip(video) {
    const frame = video.closest(".media-frame");
    video.muted = true;                       // required for autoplay
    video.addEventListener("loadeddata", () => frame?.classList.add("is-loaded"), { once: true });
    video.addEventListener("error", () => video.remove(), { once: true }); // file not added yet
    if (reduceMotion) { video.removeAttribute("autoplay"); video.pause(); return; }
    video.play().catch(() => {});
  }

  document.querySelectorAll(".open-project").forEach((btn) => {
    btn.addEventListener("click", () => {
      const article = btn.closest(".project");
      const more = article.querySelector(".project-more");
      opener = btn;
      title.textContent = article.querySelector("h3").textContent;
      meta.textContent = article.querySelector(".project-meta").textContent;

      content.innerHTML = more.innerHTML;
      const hasMedia = !!content.querySelector(".dialog-media");
      thumb.hidden = hasMedia;
      if (!hasMedia) fillThumb(article);

      content.querySelectorAll("[data-youtube]").forEach(buildYouTube);
      content.querySelectorAll("[data-itch-id]").forEach(buildItch);
      content.querySelectorAll("video").forEach(startClip);

      dialog.showModal();
      dialog.scrollTop = 0;
    });
  });

  // Clicking a project's image opens the same pop-up as its button
  document.querySelectorAll(".project .thumb").forEach((img) => {
    img.addEventListener("click", () => img.closest(".project").querySelector(".open-project").click());
  });

  document.getElementById("dialog-close").addEventListener("click", () => dialog.close());
  // click on the dark backdrop closes it
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener("close", () => {
    content.innerHTML = "";   // stops YouTube and every clip
    opener?.focus();          // return keyboard focus to the button that opened it
  });
})();

/* ---------- 3b. Signature write-on ----------
   Paste your SVG inside <span id="signature">. Each stroke is drawn in order,
   start to finish, like a pen. Longer strokes take proportionally longer. */
(function signature() {
  const holder = document.getElementById("signature");
  const svg = holder?.querySelector("svg");
  if (!svg) return;
  holder.closest(".hero-name")?.classList.add("has-signature");

  // Pen strokes live inside the mask; they reveal the traced ink as they draw
  const strokes = [...svg.querySelectorAll(".sig-mask path")];
  if (reduceMotion || !strokes.length) return;

  const TOTAL = 3200;  // ms for the whole signature; raise to write slower
  const lens = strokes.map((el) => el.getTotalLength());
  const sum = lens.reduce((a, b) => a + b, 0);
  let delay = 300;     // ms before the first stroke starts
  strokes.forEach((el, i) => {
    const len = lens[i];
    const dur = Math.max(30, (len / sum) * TOTAL);
    el.style.strokeDasharray = len;
    el.style.strokeDashoffset = len;
    el.getBoundingClientRect(); // lock in the starting state
    el.style.transition = `stroke-dashoffset ${dur}ms ease-in-out ${delay}ms`;
    el.style.strokeDashoffset = 0;
    delay += dur * 0.9; // slight overlap keeps the writing flowing
  });
  // Safety net: once writing is done, drop the mask so the full signature always shows
  setTimeout(() => svg.querySelector(".sig-ink")?.removeAttribute("mask"), delay + 600);
})();

/* ---------- 4. Mobile nav ---------- */
(function mobileNav() {
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("site-nav");
  if (!toggle || !nav) return;

  const setOpen = (open) => {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? "Close" : "Menu";
  };
  toggle.addEventListener("click", () => setOpen(!nav.classList.contains("is-open")));
  nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setOpen(false)));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
})();

/* ---------- 5. Copy email + year ---------- */
(function copyEmail() {
  const btn = document.getElementById("copy-email");
  const status = document.getElementById("copy-status");
  if (!btn) return;
  btn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(btn.dataset.email);
      status.textContent = "Email copied.";
    } catch {
      status.textContent = "Couldn't copy. Select the address and copy it instead.";
    }
    setTimeout(() => (status.textContent = ""), 2500);
  });
})();

document.getElementById("year").textContent = new Date().getFullYear();
