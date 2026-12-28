(() => {
  const $ = id => document.getElementById(id);
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  const pages = [...document.querySelectorAll(".page")], book = $("book");
  history.scrollRestoration = "manual"; scrollTo(0, 0);

  /* ---------- paintings, pinning and page washes ---------- */
  const paintings = calm ? [] : pages.map(p => new Painting(p));
  paintings.reduce((q, p) => q.then(() => p.init().catch(() => {})), Promise.resolve());
  let starts = [], vh = innerHeight, opened = false;
  const measure = () => {
    vh = innerHeight; let y = 0;
    starts = pages.map(p => { const h = p.getBoundingClientRect().height, s = y; y += h; p.style.setProperty("--top", Math.min(0, vh - h) + "px"); return s; });
    paintings.forEach(p => p.resize());
  };
  const sizes = new ResizeObserver(measure); pages.forEach(p => sizes.observe(p));
  addEventListener("resize", measure); measure();

  const goTo = id => scrollTo({ top: Math.ceil(starts[pages.findIndex(p => p.id === id)]), behavior: calm ? "auto" : "smooth" });
  document.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => goTo(b.dataset.go)));
  // Keyboard focus can land on a page that is pinned under later ones: bring it back into view.
  book.addEventListener("focusin", e => {
    const i = pages.indexOf(e.target.closest(".page")), next = pages[i + 1];
    if (next && next.getBoundingClientRect().top < e.target.getBoundingClientRect().bottom) scrollTo({ top: Math.max(0, starts[i + 1] - vh) });
  });

  let last = 0, odd = 0, lastY = 0;
  const frame = ms => {
    const t = ms / 1000, dt = Math.min(t - last, .05); last = t; odd ^= 1;
    const tops = starts.map((s, i) => Math.max(s - scrollY, Math.min(0, vh - pages[i].offsetHeight)));
    pages.forEach((p, i) => {
      const f = i ? Math.round(Math.min(tops[i] * .45, 110)) : 0, wash = f > 1 && tops[i] < vh;
      p.classList.toggle("wash", wash); if (wash) p.style.setProperty("--f", f + "px");
      // Text slips away just ahead of the next page, so two pages' words never overlap
      const c = p.lastElementChild, edge = tops[i + 1] - tops[i], cut = i < pages.length - 1 && tops[i + 1] < vh && tops[i + 1] > 0
        ? `linear-gradient(#000 ${Math.round(edge - 50)}px,transparent ${Math.round(edge)}px)` : "";
      if (p.cut !== cut) { p.cut = cut; c.style.webkitMaskImage = c.style.maskImage = cut; }
    });
    paintings.forEach((p, i) => {
      const covered = i < pages.length - 1 && tops[i + 1] <= 0;
      if (!p.ready || covered || tops[i] > vh || (!opened && i)) return;
      if (opened && !p.started && tops[i] < vh * .8) p.started = t;
      if (opened && !p.kolamAt && (i === 0 || tops[i] + pages[i].offsetHeight - vh < 60)) p.kolamAt = t + (i ? .1 : 1);
      if (odd || t - p.started < 3.4) p.draw(t);
    });
    if (opened) { Petals.push((scrollY - lastY) * 1.2); Petals.tick(dt); }
    lastY = scrollY;
    requestAnimationFrame(frame);
  };
  if (!calm) requestAnimationFrame(frame);

  /* ---------- opening ---------- */
  const cover = $("cover"), film = $("film");
  const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); } }), { rootMargin: "0px 0px -7% 0px" });
  // Resolves once the card is fully out of the envelope, or if the film cannot play.
  const playFilm = () => new Promise(done => {
    let moved = false;
    film.addEventListener("timeupdate", () => {
      if (film.currentTime > .02 && !moved) { moved = true; cover.classList.add("playing"); }
      if (film.currentTime > 2.45) done();
    });
    film.addEventListener("ended", done); film.addEventListener("error", done);
    film.play().catch(() => { film.muted = true; film.play().catch(done); });
    setTimeout(() => { if (!moved) done(); }, 5000);
    setTimeout(done, 12000);
  });
  const open = async () => {
    if (cover.classList.contains("opening")) return;
    cover.classList.add("opening");
    if (!calm) await playFilm();
    if (calm || !cover.classList.contains("playing")) { $("still").src = "assets/opening-last.jpg"; }
    cover.classList.add("worded");
    await wait(2700);
    scrollTo(0, 0); opened = true;
    cover.classList.add("blooming");
    document.body.classList.remove("sealed"); book.inert = false;
    document.querySelectorAll(".rv,.write").forEach(e => seen.observe(e));
    if (!calm) Petals.drift(innerWidth > 700 ? 20 : 13);
    await wait(calm ? 50 : 2400);
    cover.remove(); measure();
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
  const values = () => ({ attending: coming(), name: $("name").value.trim(), phone: $("phone").value.trim(), ...(coming() === "no" ? { pax: 0, veg: 0, nonveg: 0 } : n) });
  const fill = v => {
    if (!v) return;
    if (v.attending) $(v.attending === "no" ? "a-no" : "a-yes").checked = true;
    $("name").value = v.name || ""; $("phone").value = v.phone || "";
    if (v.pax) Object.assign(n, { pax: v.pax, veg: v.veg, nonveg: v.nonveg });
    fold(); paint();
  };
  const fold = () => $("party").classList.toggle("shut", coming() === "no");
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
    if (v.attending !== "no") {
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
