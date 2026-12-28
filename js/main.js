(() => {
  const $ = id => document.getElementById(id);
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  const pages = [...document.querySelectorAll(".page")], book = $("book");
  history.scrollRestoration = "manual"; scrollTo(0, 0);

  /* ---------- the journey ----------
     Every page is held still while the next painting soaks in over it.
     from[i]: scroll position where page i starts to arrive; it has arrived SOAK later. */
  const holds = [...document.querySelectorAll(".hold")];
  const paintings = calm ? [] : pages.map(p => new Painting(p));
  paintings.reduce((q, p) => q.then(() => p.init().catch(() => {})), Promise.resolve());
  const ruler = document.createElement("div"); ruler.className = "ruler"; document.body.append(ruler);
  let V = 0, soak = 0, from = [], tall = [], opened = false;
  const arrive = i => i ? soak : 0;
  const measure = () => {
    V = ruler.offsetHeight; soak = Math.round(V * .85);          // the ruler ignores the browser bar and keyboard
    let y = 0;
    pages.forEach((p, i) => {
      const h = tall[i] = p.offsetHeight, lead = arrive(i);
      from[i] = y; y += lead + h - V + Math.round(V * .1);
      Object.assign(holds[i].style, { height: lead + h + "px", top: V - lead - h + "px", marginTop: i ? Math.round(V * .1) - V + "px" : "" });
    });
    paintings.forEach(p => p.resize());
  };
  const sizes = new ResizeObserver(measure); [...pages, ruler].forEach(e => sizes.observe(e)); measure();

  // Slow, even glides instead of the browser's quick jump
  let glide = 0;
  const glideTo = (to, ms) => {
    cancelAnimationFrame(glide); if (calm) return scrollTo(0, to);
    const a = scrollY, t0 = performance.now(), ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const step = now => { const k = Math.min(Math.max((now - t0) / ms, 0), 1); scrollTo(0, a + (to - a) * ease(k)); glide = k < 1 ? requestAnimationFrame(step) : 0; };
    glide = requestAnimationFrame(step);
  };
  const home = i => Math.ceil(from[i] + arrive(i));
  const goTo = id => glideTo(home(pages.findIndex(p => p.id === id)), 1300);
  // Gold prompt: shown while a page is at rest and the prompt would not cover its words
  const next = $("next"); let showing = -1;
  next.addEventListener("click", () => { if (showing >= 0) goTo(pages[showing + 1].id); });
  const prompt = () => {
    const i = pages.findIndex(p => p.classList.contains("on")), text = i >= 0 && pages[i].dataset.next;
    const low = text ? Math.max(...[...pages[i].querySelectorAll("[data-clear]")].map(e => e.getBoundingClientRect().bottom)) : Infinity;
    const show = low < innerHeight - 72 && !/^INPUT$/.test(document.activeElement.tagName + (document.activeElement.type === "radio" ? "r" : ""));
    if (show && showing !== i) { next.firstElementChild.textContent = text; showing = i; }
    next.classList.toggle("show", show);
  };

  // A swipe that ends between two pages finishes the change by itself
  let touching = false, resting = 0, prevY = 0, way = 1;
  const settle = () => {
    if (!opened || touching || glide) return;
    const i = pages.findIndex((_, i) => i && scrollY > from[i] + 1 && scrollY < home(i) - 1); if (i < 0) return;
    const p = (scrollY - from[i]) / soak, on = way > 0 ? p > .1 : p > .9;
    glideTo(on ? home(i) : from[i], 400 + 700 * (on ? 1 - p : p));
  };
  const rest = () => { clearTimeout(resting); resting = setTimeout(settle, 130); };
  addEventListener("scroll", () => { if (scrollY !== prevY) way = scrollY > prevY ? 1 : -1; prevY = scrollY; rest(); }, { passive: true });
  const grab = () => { cancelAnimationFrame(glide); glide = 0; };
  addEventListener("touchstart", () => { touching = true; grab(); }, { passive: true });
  for (const e of ["touchend", "touchcancel"]) addEventListener(e, ev => { touching = ev.touches.length > 0; rest(); }, { passive: true });
  addEventListener("wheel", grab, { passive: true }); addEventListener("keydown", grab);
  // Keyboard focus can land on a page that is not showing: travel to it
  book.addEventListener("focusin", e => { const p = e.target.closest(".page"); if (p && opened && !p.classList.contains("on")) glideTo(home(pages.indexOf(p)), 900); });

  const soaked = pages.map((_, i) => i ? 0 : 1);
  let last = 0, odd = 0, lastY = 0;
  const frame = ms => {
    const t = ms / 1000, dt = Math.min(Math.max(t - last, 0), .05), y = scrollY; last = t; odd ^= 1;
    for (let i = 1; i < pages.length; i++) {
      const want = Math.min(Math.max((y - from[i]) / soak, 0), 1), gap = want - soaked[i];
      soaked[i] = calm || Math.abs(gap) < .002 ? want : soaked[i] + gap * (1 - Math.exp(-dt * 6));
    }
    pages.forEach((p, i) => {
      const next = soaked[i + 1] || 0, wet = Math.min(Math.max((soaked[i] - .12) / .88, 0), 1), art = paintings[i];
      // Words leave before the next painting comes, and arrive as their own settles
      p.classList.toggle("on", opened && soaked[i] > .6 && next < .07);
      const top = Math.min(0, Math.max(V - tall[i], from[i] + arrive(i) - y));
      const live = art?.ready;
      const fade = live || i === 0 ? "" : String(wet); if (p.fade !== fade) p.firstElementChild.style.opacity = p.fade = fade;
      if (!live || wet <= 0 || next >= .999 || (!opened && i)) { if (live && wet <= 0 && art.shown) { art.shown = 0; art.draw(t); } return; }
      const moving = wet !== art.shown || next !== art.leaving;
      art.shown = wet; art.leaving = next; art.view = [.5, (V * .5 - top) / p.offsetWidth];
      if (!art.kolamAt && opened && soaked[i] > .9 && (!i || top + tall[i] - innerHeight < 70)) art.kolamAt = t + (i ? .1 : .6);
      if (moving || odd) art.draw(t);
    });
    if (opened && !calm) { Petals.push((y - lastY) * .7); Petals.tick(dt); }
    if (opened) prompt();
    lastY = y; requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  /* ---------- music: starts with the seal and loops, with no controls ---------- */
  const music = $("music");
  const sing = () => { if (music.paused && !document.hidden) music.play().catch(() => {}); };
  const startMusic = () => {
    sing();
    // Quiet while the guest is in another app, back again when they return.
    // Some phones need a touch before sound may resume.
    document.addEventListener("visibilitychange", () => document.hidden ? music.pause() : sing());
    for (const e of ["touchend", "click", "keydown"]) addEventListener(e, sing, { passive: true });
  };

  /* ---------- opening ---------- */
  const cover = $("cover"), film = $("film");
  // Resolves when every flap is fully open (the film itself plays on), or if it cannot play.
  const playFilm = () => new Promise(done => {
    const watch = () => {
      if (film.currentTime > .02) cover.classList.add("playing");
      film.currentTime > 2.4 || film.ended ? done() : requestAnimationFrame(watch);
    };
    film.addEventListener("error", done); film.play().then(watch, done);
    setTimeout(done, 7000);
  });
  const open = async () => {
    if (cover.classList.contains("opening")) return;
    cover.classList.add("opening"); startMusic();
    if (!calm) await playFilm();
    scrollTo(0, 0);
    if (cover.classList.contains("playing")) {
      // The painting lies at 45,112 and is 631 wide in the 720 x 1280 film: move it onto the page exactly
      const w = cover.clientWidth, h = cover.clientHeight, s = Math.max(w / 720, h / 1280), k = w / (631 * s);
      const x = (w - 720 * s) / 2 + 45 * s, y = (h - 1280 * s) / 2 + 112 * s;
      cover.classList.add("diving");
      document.querySelector(".cover-stage").style.transform = `translate(${-x * k}px,${-y * k}px) scale(${k})`;
      await wait(1350);
    }
    cover.classList.add("gone");
    opened = true; document.body.classList.remove("sealed"); book.inert = false;
    if (!calm) Petals.drift(innerWidth > 700 ? 18 : 11);
    await wait(calm ? 50 : 700);
    cover.remove();
  };
  cover.addEventListener("click", open);

  /* ---------- days to go (Malaysian time) ---------- */
  const today = Math.floor((Date.now() + 8 * 36e5) / 864e5), left = Date.UTC(2027, 2, 21) / 864e5 - today;
  $("days").textContent = left > 1 ? `${left} days to go` : left === 1 ? "Tomorrow is the day" : left === 0 ? "Today is the day" : "";

  /* ---------- RSVP ---------- */
  const cfg = window.INVITE, form = $("form"), n = { pax: 1, veg: 0, nonveg: 0 }, ui = {};
  const names = { pax: "pax", veg: "vegetarian", nonveg: "non-vegetarian" };
  document.querySelectorAll(".count").forEach(row => {
    const k = row.dataset.count, box = document.createElement("div"); box.className = "step";
    box.innerHTML = `<button type="button" aria-label="Fewer ${names[k]}">−</button><output aria-labelledby="l-${k}"></output><button type="button" aria-label="More ${names[k]}">+</button>`;
    const [less, out, more] = box.children; ui[k] = { less, out, more };
    less.addEventListener("click", () => change(k, -1)); more.addEventListener("click", () => change(k, 1));
    row.append(box);
  });
  const change = (k, by) => {
    n[k] += by;
    if (k === "pax") { while (n.veg + n.nonveg > n.pax) n[n.nonveg ? "nonveg" : "veg"]--; }
    else { const other = k === "veg" ? "nonveg" : "veg"; if (n.veg + n.nonveg > n.pax) n[other]--; }
    ui[k].out.classList.remove("pop"); void ui[k].out.offsetWidth; ui[k].out.classList.add("pop");
    paint(); draft();
  };
  const paint = () => {
    for (const k in ui) {
      ui[k].out.textContent = n[k];
      ui[k].less.disabled = n[k] <= (k === "pax" ? 1 : 0);
      ui[k].more.disabled = n[k] >= (k === "pax" ? cfg.maxPax : n.pax);
    }
    const rest = n.pax - n.veg - n.nonveg;
    $("tally").classList.remove("bad");
    $("tally").textContent = rest ? `Please choose a meal for ${rest === n.pax ? (rest === 1 ? "1 person" : `${rest} people`) : `${rest} more`}` : "All meals chosen";
  };
  const coming = () => form.attending.value;
  const values = () => ({ attending: coming(), name: $("name").value.trim(), phone: $("phone").value.trim(), ...(coming() === "yes" ? n : { pax: 0, veg: 0, nonveg: 0 }) });
  const fill = v => {
    if (!v) return;
    if (v.attending) $(v.attending === "no" ? "a-no" : "a-yes").checked = true;
    $("name").value = v.name || ""; $("phone").value = v.phone || "";
    if (v.pax) Object.assign(n, { pax: v.pax, veg: v.veg, nonveg: v.nonveg });
    fold(); paint();
  };
  const fold = () => $("party").classList.toggle("shut", coming() !== "yes");
  const draft = () => store.set("rsvp-draft", values());
  const say = (id, text) => { $("e-" + id).textContent = text; const f = $(id); if (f) f.setAttribute("aria-invalid", !!text); return !text; };
  form.addEventListener("input", e => { fold(); draft(); const f = e.target.name; if ($("e-" + f)) say(f, ""); });

  const check = v => {
    const digits = v.phone.replace(/\D/g, "");
    const ok = [
      [say("attending", v.attending ? "" : "Please let us know if you can attend."), $("a-yes")],
      [say("name", v.name ? "" : "Please enter your name."), $("name")],
      [say("phone", digits.length >= 8 && digits.length <= 15 && /^[\d\s+()-]+$/.test(v.phone) ? "" : "Please enter a phone number we can reach you on."), $("phone")]
    ];
    if (v.attending === "yes") {
      const meals = v.veg + v.nonveg === v.pax; if (!meals) $("tally").classList.add("bad");
      ok.push([meals, ui.veg.more]);
    }
    const bad = ok.find(o => !o[0]); if (bad) bad[1].focus();
    return !bad;
  };
  const send = async v => {
    if (!cfg.rsvpEndpoint) return;                       // not connected yet: preview only
    // text/plain avoids a preflight request, which Apps Script cannot answer
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 25000);
    try {
      const r = await fetch(cfg.rsvpEndpoint, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(v), signal: stop.signal });
      if (!(await r.json()).ok) throw Error("refused");
    } finally { clearTimeout(timer); }
  };
  const thank = v => {
    const yes = v.attending === "yes";
    $("t-title").textContent = yes ? `See you there, ${v.name}` : `Thank you, ${v.name}`;
    $("t-body").textContent = yes
      ? `${v.pax} pax: ${[v.veg && `${v.veg} vegetarian`, v.nonveg && `${v.nonveg} non\u2011vegetarian`].filter(Boolean).join(" and ")}.`
      : "We will miss you, and we will feel your blessings from afar.";
    $("t-note").hidden = !!cfg.rsvpEndpoint;
    form.hidden = true; document.querySelector(".lead").hidden = true; $("thanks").hidden = false;
  };
  form.addEventListener("submit", async e => {
    e.preventDefault(); const v = values(); if (!check(v)) return;
    const old = store.get("rsvp"); v.id = old?.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    // Keep the id before sending, so that a retry updates the same row instead of adding another
    store.set("rsvp", { ...old, id: v.id });
    const b = $("send"); b.disabled = true; b.textContent = "Sending"; say("send", "");
    try {
      await send(v); store.set("rsvp", { ...v, sent: !!cfg.rsvpEndpoint }); thank(v);
      goTo("rsvp"); $("thanks").focus({ preventScroll: true });
      if (v.attending === "yes" && !calm) Petals.shower();
    } catch { say("send", "Your reply did not go through. Please check your connection and try again."); }
    b.disabled = false; b.textContent = "Send RSVP";
  });
  $("again").addEventListener("click", () => {
    $("thanks").hidden = true; form.hidden = false; document.querySelector(".lead").hidden = false; $("name").focus({ preventScroll: true });
  });
  paint(); const saved = store.get("rsvp"); fill(store.get("rsvp-draft") || saved); if (saved?.sent) thank(saved);
})();
