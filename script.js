/* =========================================================
   THE UNCHARTED ARCHIVE — JESS-33
   script.js  —  3D book engine + crew dossiers
   ========================================================= */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isTouch = window.matchMedia("(hover: none)").matches;

  /* ---------------------------------------------------------
     CREW DATA  (edit text here)
     --------------------------------------------------------- */
  const CREW = {
    navigator: {
      name: "Navigator 001",
      role: "Primary Explorer",
      portrait: "img/navigator.webp",
      alt: "Holographic portrait of Navigator 001: a bearded explorer with a visor and headphones in a white expedition jacket.",
      sections: [
        {
          title: "Personal Identification",
          sub: "Designation · Role · Location · Preferred Colour",
          kv: [
            ["Designation", "Navigator 001"],
            ["Role", "Primary Explorer"],
            ["Location", "Yeehantropolis"],
            ["Preferred colour", { swatch: "#f6f2ea", label: "White" }],
          ],
        },
        {
          title: "Known Interests",
          sub: "Personal interests and preferences",
          tags: [
            "Audiobooks", "Sci-fi settings", "Anime", "Video games",
            "Sweets — especially white chocolate & Kinder eggs",
            "Cars & bikes", "Hard metal", "Design",
          ],
        },
        {
          title: "Personality Assessment",
          sub: "Recorded characteristics and indicators",
          meters: [
            ["Patience", "High", 82, "Subject insists otherwise. Records disagree."],
            ["Supportiveness", "Very high", 92],
            ["Tolerance for foolish people", "Critically low", 8],
            ["Respect", "Reciprocal", 70, "Given in full to those who return it."],
            ["Music volume", "Always maximum", 100, "Anywhere. Any time. Loud."],
          ],
        },
        {
          title: "Known Fears",
          sub: "Documented fears",
          fears: ["Dentists", "Spiders", "Pineapple pizza"],
        },
        {
          title: "Behavioural Observations",
          sub: "Full archival observations",
          text: [
            "Calm under pressure and quietly dependable. Claims to have no patience, yet consistently demonstrates the opposite.",
            "Rarely observed without music playing — in any place, at any hour, and at full volume.",
            "Former military service. Recalls that chapter of his life with notable warmth.",
            "Extends unwavering respect to those who show it in return. Displays zero tolerance for foolishness.",
          ],
        },
      ],
    },

    archivist: {
      name: "The Archivist",
      role: "Co-Explorer / Chronicler",
      portrait: "img/archivist.webp",
      alt: "Holographic portrait of The Archivist: a dark-haired woman in a violet hooded cloak with a golden compass brooch.",
      sections: [
        {
          title: "Personal Identification",
          sub: "Designation · Role · Location · Preferred Colour",
          kv: [
            ["Designation", "The Archivist"],
            ["Role", "Co-Explorer / Chronicler"],
            ["Location", "Sadburg"],
            ["Preferred colour", { swatch: "#8f5cf0", label: "Purple" }],
          ],
        },
        {
          title: "Known Interests",
          sub: "Personal interests and preferences",
          tags: ["Anime", "Fantasy settings", "Books", "Animals", "Handmade"],
        },
        {
          title: "Personality Assessment",
          sub: "Recorded characteristics and indicators",
          meters: [
            ["Patience", "Low", 22],
            ["Trust", "Guarded", 25, "Earned slowly, kept carefully."],
            ["Anxiety", "Elevated", 78],
            ["Focus", "All or nothing", 95, "Dives in headfirst — until the next thing appears."],
            ["Style changes", "Frequent", 88, "Especially when unsupervised."],
          ],
        },
        {
          title: "Known Fears",
          sub: "Documented fears",
          fears: ["Water"],
        },
        {
          title: "Behavioural Observations",
          sub: "Full archival observations",
          text: [
            "Impatient and distrustful by nature, with a restless, anxious edge.",
            "When something captures her interest she disappears into it completely — then loses interest in an instant and moves on to something new.",
            "Prone to constantly changing her style and appearance, especially when left unsupervised.",
            "Prefers purple in all things.",
          ],
        },
      ],
    },
  };

  /* ---------------------------------------------------------
     BOOK DEFINITION
     Each leaf = one physical sheet (front = right page, back = left page).
     Add more leaves here to add more pages.
     --------------------------------------------------------- */
  const LEAVES = [
    { kind: "cover", front: { img: "cover.webp", cover: true }, back: { img: "title-left.webp" } },
    { kind: "paper", front: { img: "title-right.webp" }, back: { img: "crew-left.webp" } },
    { kind: "paper", front: { img: "crew-right.webp" }, back: { tpl: "tpl-departure-left" } },
    { kind: "paper", front: { tpl: "tpl-departure-right" }, back: { tpl: "tpl-end-left" } },
  ];

  const SPREAD_NAMES = [
    "The Cover",
    "Title & Contents",
    "Crew Roster",
    "The Departure",
    "End of Records",
  ];
  const CREW_SPREAD = 2;

  /* physical tuning (px / degrees) */
  const BLOCK = 16;          // thickness of the static page block on the right
  const COVER_BUNDLE = 14;   // pages that travel with the cover (left-side thickness)
  const SHEET = 1.6;         // thickness of one turnable sheet
  const PAPER_STRIPS = 12;   // more strips = smoother curl
  const PAPER_BEND = reduceMotion ? 0 : 62;
  const HOVER_PEEL = { cover: 0.035, paper: 0.055 };

  /* ---------------------------------------------------------
     DOM
     --------------------------------------------------------- */
  const stage = $("#stage");
  const book = $("#book");
  const parallax = $("#parallax");
  const leavesRoot = $("#leaves");
  const shadowR = $("#shadowRight");
  const shadowL = $("#shadowLeft");
  const crewLayer = $("#crewLayer");
  const prevBtn = $("#prevBtn");
  const nextBtn = $("#nextBtn");
  const openBtn = $("#openBtn");
  const spreadName = $("#spreadName");
  const hint = $("#hint");
  const live = $("#live");
  const dossier = $("#dossier");
  const root = document.documentElement;

  let P = 420;

  /* ---------------------------------------------------------
     Layout
     --------------------------------------------------------- */
  function measure() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const maxW = Math.min(vw * 0.94, 1240);
    const maxH = vh * (vw < 720 ? 0.6 : 0.72);
    P = Math.max(140, Math.floor(Math.min(maxW / 2, maxH / 1.25)));
    root.style.setProperty("--P", P + "px");
    root.style.setProperty("--H", Math.round(P * 1.25) + "px");
    root.style.setProperty("--blockZ", BLOCK + "px");
  }

  /* ---------------------------------------------------------
     Build pages
     --------------------------------------------------------- */
  function makePage(spec, side) {
    const page = document.createElement("div");
    page.className = "page is-" + side + (spec.cover ? " is-cover" : "");
    if (spec.img) page.style.backgroundImage = `url(img/${spec.img})`;
    if (spec.tpl) {
      page.style.backgroundImage = `url(img/parchment-${side}.webp)`;
      page.appendChild(document.getElementById(spec.tpl).content.cloneNode(true));
    }
    return page;
  }

  function edge(cls, css) {
    const el = document.createElement("div");
    el.className = "edge " + cls;
    Object.assign(el.style, css);
    return el;
  }

  const leaves = LEAVES.map((spec, j) => {
    const S = spec.kind === "cover" ? 1 : PAPER_STRIPS;
    const el = document.createElement("div");
    el.className = "leaf";
    el.setAttribute("aria-hidden", "true");

    const strips = [];
    const faces = [];
    let parent = el;

    for (let i = 0; i < S; i++) {
      const strip = document.createElement("div");
      strip.className = "strip";
      strip.style.width = S === 1 ? "var(--P)" : `calc(var(--P) / ${S} + ${i < S - 1 ? 1 : 0}px)`;

      const front = document.createElement("div");
      front.className = "face face-front";
      const fp = makePage(spec.front, "right");
      fp.style.left = `calc(var(--P) * ${-i / S})`;
      front.appendChild(fp);

      const back = document.createElement("div");
      back.className = "face face-back";
      const bp = makePage(spec.back, "left");
      // back face is mirrored, so it must also absorb the 1px strip overlap
      bp.style.left = `calc(var(--P) * ${(i + 1 - S) / S} + ${i < S - 1 ? 1 : 0}px)`;
      back.appendChild(bp);

      if (spec.kind === "cover") {
        // the cover carries a bundle of pages: its back face sits COVER_BUNDLE px below
        back.style.transform = `translateZ(${-COVER_BUNDLE}px) rotateY(180deg)`;
        const g = COVER_BUNDLE + "px";
        strip.append(
          edge("edge-x", { left: "98.5%", top: "1.5%", width: g, height: "97%", transformOrigin: "0 50%", transform: "rotateY(90deg)" }),
          edge("edge-y", { left: "0", top: "1.5%", width: "98.5%", height: g, transformOrigin: "50% 0", transform: "rotateX(-90deg)" }),
          edge("edge-y", { left: "0", top: "98.5%", width: "98.5%", height: g, transformOrigin: "50% 0", transform: "rotateX(-90deg)" }),
        );
      }

      strip.append(front, back);
      parent.appendChild(strip);
      parent = strip;
      strips.push(strip);
      faces.push({ front, back });
    }

    // seamless single-piece faces used while the sheet lies flat
    let flat = null;
    if (S > 1) {
      flat = document.createElement("div");
      flat.className = "flat";
      const ff = document.createElement("div");
      ff.className = "face face-front";
      ff.appendChild(makePage(spec.front, "right"));
      const fb = document.createElement("div");
      fb.className = "face face-back";
      fb.appendChild(makePage(spec.back, "left"));
      flat.append(ff, fb);
      el.appendChild(flat);
    }

    leavesRoot.appendChild(el);

    return {
      j, el, strips, faces, S, flat,
      kind: spec.kind,
      k: spec.kind === "cover" ? COVER_BUNDLE : SHEET,
      B: spec.kind === "cover" ? 0 : PAPER_BEND,
      t: 0, target: 0,
      anim: null,
      drag: false,
      dir: 1,
      bend: 0,
      bendScale: 1,
      hover: 0, hoverTarget: 0,
      restKey: "",
    };
  });

  /* static block edges (right side thickness) */
  (function buildBlock() {
    const block = $("#block");
    const b = BLOCK + "px";
    block.prepend(
      edge("edge-x", { left: "100%", top: "0", width: b, height: "100%", transformOrigin: "0 50%", transform: "rotateY(-90deg)" }),
      edge("edge-y", { left: "0", top: "0", width: "100%", height: b, transformOrigin: "50% 0", transform: "rotateX(90deg)" }),
      edge("edge-y", { left: "0", top: "100%", width: "100%", height: b, transformOrigin: "50% 0", transform: "rotateX(90deg)" }),
    );
    const base = $("#basePage");
    base.appendChild(makePage({ tpl: "tpl-end-right" }, "right"));
  })();

  /* ---------------------------------------------------------
     Math helpers
     --------------------------------------------------------- */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (x) => x * x * (3 - 2 * x);
  const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
  const RAD = Math.PI / 180;

  // light comes from the viewer's upper-left; returns [darken, highlight]
  const FLAT = 0.894;
  function light(dot) {
    return [clamp((FLAT - dot) / FLAT, 0, 1) * 0.72, clamp((dot - FLAT) / (1 - FLAT), 0, 1) * 0.55];
  }
  const frontDot = (phi) => (0.5 * Math.sin(phi * RAD) + Math.cos(phi * RAD)) / 1.118;
  const backDot = (phi) => (-0.5 * Math.sin(phi * RAD) - Math.cos(phi * RAD)) / 1.118;

  function effectiveT(L) {
    if (L.anim || L.drag || L.hover < 0.001) return L.t;
    const amp = HOVER_PEEL[L.kind] * L.hover;
    return L.t >= 1 ? 1 - amp : L.t + amp;
  }

  // freeze any hover peel into the real t so a turn starts without a jump
  function absorbHover(L) {
    const t = effectiveT(L);
    L.dir = L.t >= 1 ? -1 : 1;
    L.t = t;
    L.hover = 0;
    L.hoverTarget = 0;
  }

  /* ---------------------------------------------------------
     Render one leaf
     --------------------------------------------------------- */
  const phis = new Float32Array(PAPER_STRIPS);

  function renderLeaf(L, tEff) {
    let zRight = BLOCK + L.k;
    let zLeft = 0;
    for (const M of leaves) {
      if (M.j > L.j) zRight += M.k * (1 - M.t);
      if (M.j < L.j) zLeft += M.k * M.t;
    }
    const pivot = zRight + (zLeft - zRight) * smooth(clamp(tEff, 0, 1));

    const atRest = (tEff === 0 || tEff === 1) && Math.abs(L.bend) < 0.05;
    const key = atRest ? `${tEff}|${pivot.toFixed(2)}` : "";
    if (atRest && key === L.restKey) return null;
    L.restKey = key;

    L.el.style.transform = `translate3d(0,0,${pivot.toFixed(2)}px)`;

    if (L.flat) {
      L.el.classList.toggle("is-flat", atRest);
      if (atRest) {
        L.flat.style.transform = `rotateY(${tEff === 1 ? -180 : 0}deg)`;
        return null;
      }
    }

    const S = L.S;
    const b = L.bend;
    const rootAngle = 180 * tEff - b * 0.35;
    for (let i = 0; i < S; i++) {
      const w = S === 1 ? 0 : smooth((i + 1) / S);
      phis[i] = clamp(rootAngle + b * w, 0, 180);
    }

    let prev = 0;
    let edgeX = 0;
    const sw = P / S;
    for (let i = 0; i < S; i++) {
      const phi = phis[i];
      L.strips[i].style.transform = `rotateY(${(-(phi - prev)).toFixed(3)}deg)`;
      prev = phi;
      edgeX += sw * Math.cos(phi * RAD);

      const left = i === 0 ? phi : (phis[i - 1] + phi) / 2;
      const right = i === S - 1 ? phi : (phi + phis[i + 1]) / 2;
      const f0 = light(frontDot(left)), f1 = light(frontDot(right));
      const b0 = light(backDot(right)), b1 = light(backDot(left));
      const fs = L.faces[i].front.style, bs = L.faces[i].back.style;
      fs.setProperty("--d0", f0[0].toFixed(3)); fs.setProperty("--d1", f1[0].toFixed(3));
      fs.setProperty("--h0", f0[1].toFixed(3)); fs.setProperty("--h1", f1[1].toFixed(3));
      bs.setProperty("--d0", b0[0].toFixed(3)); bs.setProperty("--d1", b1[0].toFixed(3));
      bs.setProperty("--h0", b0[1].toFixed(3)); bs.setProperty("--h1", b1[1].toFixed(3));
    }

    return { edgeX, edgePhi: phis[S - 1], zRight: zRight - L.k, zLeft, lift: Math.sin(Math.PI * clamp(tEff, 0, 1)) };
  }

  function renderShadows(info) {
    if (!info || info.lift < 0.01) {
      shadowR.style.opacity = "0";
      shadowL.style.opacity = "0";
      return;
    }
    const a = (0.5 * info.lift).toFixed(3);
    const spread = P * 0.24 * Math.abs(Math.sin(info.edgePhi * RAD)) + 8;
    const x = Math.abs(info.edgeX);
    const grad = (dir) =>
      `linear-gradient(${dir}, rgba(12,6,18,${a}) 0px, rgba(12,6,18,${a}) ${x.toFixed(1)}px, rgba(12,6,18,0) ${(x + spread).toFixed(1)}px)`;
    if (info.edgeX >= 0) {
      shadowR.style.background = grad("90deg");
      shadowR.style.transform = `translateZ(${(info.zRight + 0.4).toFixed(2)}px)`;
      shadowR.style.opacity = "1";
      shadowL.style.opacity = "0";
    } else {
      shadowL.style.background = grad("270deg");
      shadowL.style.transform = `translateZ(${(info.zLeft + 0.4).toFixed(2)}px)`;
      shadowL.style.opacity = "1";
      shadowR.style.opacity = "0";
    }
  }

  /* ---------------------------------------------------------
     Animation loop
     --------------------------------------------------------- */
  let raf = 0;
  let dragState = null;

  function kick() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    raf = 0;
    let moving = !!dragState;
    let focus = null;
    let focusLift = -1;

    for (const L of leaves) {
      if (L.anim) {
        const p = clamp((now - L.anim.start) / L.anim.dur, 0, 1);
        L.t = L.anim.from + (L.anim.to - L.anim.from) * L.anim.ease(p);
        if (p >= 1) { L.t = L.anim.to; L.anim = null; }
        else moving = true;
      }

      const dh = L.hoverTarget - L.hover;
      if (Math.abs(dh) > 0.002) { L.hover += dh * 0.16; moving = true; }
      else L.hover = L.hoverTarget;

      const tEff = effectiveT(L);
      const hovering = !L.anim && !L.drag && L.hover > 0.001;
      const dir = hovering ? (L.t >= 1 ? -1 : 1) : L.dir;
      const scale = hovering ? 1 : L.bendScale;
      const bendTarget = L.B * scale * Math.sin(Math.PI * clamp(tEff, 0, 1)) * dir;
      const db = bendTarget - L.bend;
      // slight lag on the bend = paper flex / inertia
      if (Math.abs(db) > 0.05) { L.bend += db * 0.22; moving = true; }
      else L.bend = bendTarget;

      const info = renderLeaf(L, tEff);
      if (info && info.lift > focusLift) { focusLift = info.lift; focus = info; }
    }

    renderShadows(focus);

    const cover = leaves[0];
    const coverT = effectiveT(cover);
    root.style.setProperty("--shift", (-P / 2 * (1 - coverT)).toFixed(2) + "px");
    root.style.setProperty("--open", coverT.toFixed(3));

    if (moving) kick();
    else settle();
  }

  function animate(L, to, fromDrag = false) {
    absorbHoverIfNeeded(L);
    const from = L.t;
    if (from === to) { L.target = to; kick(); return; }
    const dist = Math.abs(to - from);
    const base = L.kind === "cover" ? 1700 : 1150;
    L.anim = {
      from, to,
      start: performance.now(),
      dur: base * (reduceMotion ? 0.35 : 1) * (0.35 + 0.65 * dist),
      ease: fromDrag ? easeOutCubic : easeInOutCubic,
    };
    L.target = to;
    L.dir = to > from ? 1 : -1;
    if (!fromDrag) L.bendScale = 1;
    unsettle();
    kick();
  }

  function absorbHoverIfNeeded(L) {
    if (L.hover > 0.001 && !L.anim && !L.drag) absorbHover(L);
    L.hover = 0;
    L.hoverTarget = 0;
  }

  /* ---------------------------------------------------------
     Navigation state
     --------------------------------------------------------- */
  const spreadIndex = () => leaves.filter((L) => L.target === 1).length;
  let settled = false;

  function unsettle() {
    settled = false;
    crewLayer.classList.remove("is-active");
    updateControls();
  }

  function settle() {
    if (settled) return;
    settled = true;
    const s = spreadIndex();
    stage.classList.toggle("is-closed", s === 0);

    if (s === CREW_SPREAD) {
      let zLeft = 0, zRight = BLOCK;
      for (const L of leaves) {
        if (L.t >= 1) zLeft += L.k; else zRight += L.k;
      }
      crewLayer.querySelector('[data-crew="navigator"]').style.transform = `translateZ(${zLeft + 0.6}px)`;
      crewLayer.querySelector('[data-crew="archivist"]').style.transform = `translateZ(${zRight + 0.6}px)`;
      crewLayer.classList.add("is-active");
    }
    updateControls();
    live.textContent = `Spread: ${SPREAD_NAMES[s]}`;
  }

  function updateControls() {
    const s = spreadIndex();
    prevBtn.disabled = s === 0;
    nextBtn.disabled = s === leaves.length;
    spreadName.textContent = SPREAD_NAMES[s];
    const tap = isTouch ? "Tap" : "Click";
    if (s === 0) hint.textContent = `${tap} the cover or drag its edge to open`;
    else if (s === CREW_SPREAD) hint.textContent = `${tap} a crew member to open their dossier`;
    else hint.textContent = isTouch ? "Swipe a page to turn it" : "Drag a page corner, click a page, or use ← →";
  }

  function next() {
    const L = leaves.find((x) => x.target === 0);
    if (L) animate(L, 1);
  }
  function prev() {
    const L = [...leaves].reverse().find((x) => x.target === 1);
    if (L) animate(L, 0);
  }
  function closeBook() {
    // closes from the top-most turned page down, slightly staggered
    const turned = leaves.filter((x) => x.target === 1).reverse();
    turned.forEach((L, i) => setTimeout(() => animate(L, 0), i * 140));
  }

  /* ---------------------------------------------------------
     Pointer: drag to turn, click to turn, hover to peel
     --------------------------------------------------------- */
  function bookGeometry() {
    const r = book.getBoundingClientRect();
    return { spineX: r.left + r.width / 2, scale: r.width / (2 * P) };
  }

  book.addEventListener("pointerdown", (e) => {
    if (stage.classList.contains("is-table") || e.button > 0) return;
    if (e.target.closest("button")) return;

    const { spineX, scale } = bookGeometry();
    const forward = e.clientX >= spineX;
    const L = forward
      ? leaves.find((x) => x.target === 0)
      : [...leaves].reverse().find((x) => x.target === 1);
    if (!L) return;

    // grab the page right where it is, even mid-animation
    if (L.anim) L.anim = null;
    absorbHoverIfNeeded(L);
    leaves.forEach((x) => (x.hoverTarget = 0));

    L.drag = true;
    L.dir = forward ? 1 : -1;
    L.bendScale = 1.15;
    dragState = {
      L, forward, scale,
      startX: e.clientX,
      t0: L.t,
      lastX: e.clientX,
      lastTime: performance.now(),
      vx: 0,
      moved: 0,
    };
    book.setPointerCapture(e.pointerId);
    book.classList.add("is-dragging");
    unsettle();
    kick();
  });

  book.addEventListener("pointermove", (e) => {
    if (dragState) {
      const d = dragState;
      const dx = e.clientX - d.startX;
      d.moved = Math.max(d.moved, Math.abs(dx));
      const now = performance.now();
      const dt = Math.max(1, now - d.lastTime);
      d.vx = d.vx * 0.6 + ((e.clientX - d.lastX) / dt) * 0.4;
      d.lastX = e.clientX;
      d.lastTime = now;

      const t = clamp(d.t0 - dx / (1.7 * P * d.scale), 0, 1);
      // direction of the curl follows the drag direction
      if (Math.abs(t - d.L.t) > 0.0005) d.L.dir = t > d.L.t ? 1 : -1;
      d.L.t = t;
      kick();
      return;
    }

    if (e.pointerType !== "mouse" || stage.classList.contains("is-table")) return;
    const { spineX, scale } = bookGeometry();
    const local = (e.clientX - spineX) / (P * scale);
    const nextLeaf = leaves.find((x) => x.target === 0 && !x.anim);
    const prevLeaf = [...leaves].reverse().find((x) => x.target === 1 && !x.anim);
    let changed = false;
    for (const L of leaves) {
      const want = (L === nextLeaf && local > 0.7) || (L === prevLeaf && local < -0.7 && L.t === 1) ? 1 : 0;
      if (L.hoverTarget !== want) { L.hoverTarget = want; changed = true; }
    }
    if (changed) kick();
  });

  function endDrag(e) {
    if (!dragState) return;
    const d = dragState;
    dragState = null;
    book.classList.remove("is-dragging");
    try { book.releasePointerCapture(e.pointerId); } catch (_) { /* already released */ }
    const L = d.L;
    L.drag = false;

    if (d.moved < 6) {
      animate(L, d.forward ? 1 : 0);
      return;
    }
    // velocity in "t per ms": moving left completes a turn
    let to;
    if (Math.abs(d.vx) > 0.35) to = d.vx < 0 ? 1 : 0;
    else to = L.t > 0.5 ? 1 : 0;
    animate(L, to, true);
  }
  book.addEventListener("pointerup", endDrag);
  book.addEventListener("pointercancel", endDrag);
  book.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "mouse" || dragState) return;
    leaves.forEach((x) => (x.hoverTarget = 0));
    kick();
  });

  /* gentle parallax so the book feels like an object */
  stage.addEventListener("pointermove", (e) => {
    if (reduceMotion || e.pointerType !== "mouse" || dragState || stage.classList.contains("is-table")) return;
    const x = e.clientX / window.innerWidth - 0.5;
    const y = e.clientY / window.innerHeight - 0.5;
    parallax.style.setProperty("--tiltY", (x * 7).toFixed(2) + "deg");
    parallax.style.setProperty("--tiltX", (-y * 5).toFixed(2) + "deg");
  });

  prevBtn.addEventListener("click", prev);
  nextBtn.addEventListener("click", next);
  openBtn.addEventListener("click", next);

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action='close-book']");
    if (btn) closeBook();
  });

  /* ---------------------------------------------------------
     Dossier
     --------------------------------------------------------- */
  const els = {
    tag: $("#dossierTag"),
    name: $("#dossierName"),
    img: $("#dossierImg"),
    sections: $("#dossierSections"),
    close: $("#dossierClose"),
    back: $("#dossierBack"),
    swap: $("#dossierSwap"),
    content: $("#dossierContent"),
  };
  let currentCrew = null;
  let lastTrigger = null;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const plus = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

  function sectionBody(s) {
    if (s.kv) {
      return `<dl class="kv">${s.kv.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${
        typeof v === "object" ? `<span class="swatch" style="background:${v.swatch}"></span>${esc(v.label)}` : esc(v)
      }</dd>`).join("")}</dl>`;
    }
    if (s.tags) return `<ul class="tags">${s.tags.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;
    if (s.fears) return `<ul class="tags is-fears">${s.fears.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;
    if (s.meters) {
      return `<ul class="meters">${s.meters.map(([label, value, pct, note]) => `
        <li>
          <div class="meter-head"><span>${esc(label)}</span><strong>${esc(value.toUpperCase())}</strong></div>
          <div class="meter-bar" role="meter" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-valuetext="${esc(value)}"><span style="--v:${pct}%"></span></div>
          ${note ? `<div class="meter-note">${esc(note)}</div>` : ""}
        </li>`).join("")}</ul>`;
    }
    if (s.text) return s.text.map((p) => `<p>${esc(p)}</p>`).join("");
    return "";
  }

  function renderDossier(key) {
    const c = CREW[key];
    currentCrew = key;
    els.tag.textContent = "JESS-33 · EXPEDITION ARCHIVE";
    els.name.textContent = c.name;
    els.img.src = c.portrait;
    els.img.alt = c.alt;
    els.swap.textContent = key === "navigator" ? "View The Archivist ›" : "‹ View Navigator 001";
    els.sections.innerHTML = c.sections.map((s, i) => `
      <li class="section${i === 0 ? " is-open" : ""}">
        <button type="button" class="section-toggle" aria-expanded="${i === 0}" aria-controls="sec-${i}" id="sec-btn-${i}">
          <span><span class="section-title">${esc(s.title.toUpperCase())}</span><span class="section-sub">${esc(s.sub)}</span></span>
          ${plus}
        </button>
        <div class="section-panel" id="sec-${i}" role="region" aria-labelledby="sec-btn-${i}">
          <div><div class="section-content">${sectionBody(s)}</div></div>
        </div>
      </li>`).join("");

    els.content.classList.remove("is-swapping");
    void els.content.offsetWidth;
    els.content.classList.add("is-swapping");
  }

  els.sections.addEventListener("click", (e) => {
    const btn = e.target.closest(".section-toggle");
    if (!btn) return;
    const li = btn.parentElement;
    const open = !li.classList.contains("is-open");
    li.classList.toggle("is-open", open);
    btn.setAttribute("aria-expanded", String(open));
  });

  function openDossier(key, trigger) {
    lastTrigger = trigger;
    trigger.classList.add("is-glowing");
    leaves.forEach((x) => (x.hoverTarget = 0));
    parallax.style.setProperty("--tiltX", "0deg");
    parallax.style.setProperty("--tiltY", "0deg");

    setTimeout(() => {
      renderDossier(key);
      stage.classList.add("is-table");
      crewLayer.classList.remove("is-active");
      dossier.classList.add("is-open");
      dossier.removeAttribute("aria-hidden");
      dossier.inert = false;
      setTimeout(() => els.close.focus({ preventScroll: true }), reduceMotion ? 50 : 1200);
    }, reduceMotion ? 0 : 420);
  }

  function closeDossier() {
    if (!dossier.classList.contains("is-open")) return;
    dossier.classList.remove("is-open");
    dossier.setAttribute("aria-hidden", "true");
    dossier.inert = true;
    setTimeout(() => {
      stage.classList.remove("is-table");
      setTimeout(() => {
        if (spreadIndex() === CREW_SPREAD) crewLayer.classList.add("is-active");
        if (lastTrigger) {
          lastTrigger.classList.remove("is-glowing");
          lastTrigger.focus({ preventScroll: true });
        }
      }, reduceMotion ? 0 : 1300);
    }, reduceMotion ? 0 : 450);
  }

  crewLayer.addEventListener("click", (e) => {
    const btn = e.target.closest(".crew-link");
    if (btn && !stage.classList.contains("is-table")) openDossier(btn.dataset.crew, btn);
  });
  els.close.addEventListener("click", closeDossier);
  els.back.addEventListener("click", closeDossier);
  els.swap.addEventListener("click", () => renderDossier(currentCrew === "navigator" ? "archivist" : "navigator"));

  document.addEventListener("keydown", (e) => {
    const inTable = stage.classList.contains("is-table");
    if (inTable) {
      if (e.key === "Escape") closeDossier();
      if (e.key === "Tab") {
        const focusables = [...dossier.querySelectorAll("button")];
        const first = focusables[0], last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      return;
    }
    if (e.key === "ArrowRight") next();
    if (e.key === "ArrowLeft") prev();
  });

  /* ---------------------------------------------------------
     Init
     --------------------------------------------------------- */
  measure();
  window.addEventListener("resize", () => {
    measure();
    leaves.forEach((L) => (L.restKey = ""));
    settled = false;
    kick();
  });
  dossier.inert = true;
  updateControls();
  kick();
})();
