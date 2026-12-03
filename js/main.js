/* Vitruvian Lime — site scripts */

// Contact form submissions go to Web3Forms (the form's action URL; the access
// key is a hidden field in contact.html), which emails them to the inbox the
// key was created for. If that request fails, the form falls back to opening
// the visitor's email app addressed to CONTACT_EMAIL.
const CONTACT_EMAIL = "info@vitruvianlime.com";

document.documentElement.classList.add("js");

// Limewash plaster texture on the dark sections (js/limewash.js): Deep blue,
// Subtle wash, as in Limewash Studio's opening state. seed: "random" draws a new
// stroke pattern on every page load ("session" would keep one per visit).
const LIMEWASH = {
  seed: "random",
  colors: { deep: "#254659", base: "#2c5068", light: "#436174" },
  darkness: 0,
  count: 60,
  len: 0.5,
  wid: 0.2,
  dir: 80,
  spread: 0.7,
  curve: 0.5,
  contrast: 0.25,
  opac: 0.35,
  dry: 0.5,
  bristle: 0.3,
  irr: 0.5,
  mottle: 0.45,
  ridge: 0.2,
  relief: 0.3,
  light: 135,
  grain: 0.45,
};
// Pages with <body class="theme-wash"> get a fixed, screen-filling wash: it opens
// on a pre-rendered image, then a fresh coat (new random seed each time) fades in
// every few seconds, so the wall keeps slowly changing (see livingWash). Other
// pages texture only their dark sections with the repeating tile.
if (window.Limewash) {
  const washLayer = document.querySelector(".wash-layer");
  if (washLayer) {
    const firstCoat = livingWash(washLayer, document.querySelector(".header-wash"));
    // Chalk panels: cream lime plaster sized to the panel. Rendered after the
    // first coat so the two don't compete for the same cores on page load.
    // Library chalk pigment with a lighter shadow (#bfb8a6 -> #cdc7b7)
    const CHALK = { deep: "#cdc7b7", base: "#e4e0d4", light: "#f6f3ea" };
    const renderChalk = () => Limewash.apply(".panel--chalk", { ...LIMEWASH, colors: CHALK, fit: "element", resolution: 0.6 });
    firstCoat.then(renderChalk, renderChalk);
  } else {
    Limewash.apply(".section--teal, .page-hero, .cta, .site-footer", LIMEWASH);
  }
}

// The living wall. The layer (and the header's backdrop) show a pre-rendered
// wash from CSS straight away. Then, on a loop, a fresh coat is rendered at
// screen size and crossfaded in over the current one: hold still, morph, hold
// still, morph... Two canvases take turns: the new coat goes into the hidden
// one, fades in on top, and the old one is retired. The next coat renders
// during the hold, so each morph starts on time. Pauses while the tab is hidden; a single static coat if the visitor
// prefers reduced motion.
function livingWash(layer, headerWash) {
  const WASH_HOLD_MS = 3000;    // each coat holds still this long...
  const WASH_FADE_MS = 5000;    // ...then the next one morphs in over this long
  const EASE = "cubic-bezier(.45, 0, .25, 1)";
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // two wall canvases, and two header canvases mirroring them
  const pair = (box) => {
    const first = box.querySelector("canvas");
    const second = first.cloneNode();
    box.appendChild(second);
    return [first, second];
  };
  const walls = pair(layer);
  const heads = headerWash ? pair(headerWash) : [null, null];

  const render = () =>
    Limewash.generate({
      ...LIMEWASH,
      seed: Math.floor(Math.random() * 99999) + 1,
      cache: false,
      width: layer.clientWidth,
      height: layer.clientHeight,
      res: 1,
    }).then((r) => r.canvas);

  // Paint a coat into canvas slot i (wall, and the header's strip of it)
  const paint = (i, coat) => {
    const wall = walls[i], head = heads[i];
    wall.width = coat.width;
    wall.height = coat.height;
    wall.getContext("2d").drawImage(coat, 0, 0);
    if (head) {
      head.width = headerWash.clientWidth;
      head.height = headerWash.clientHeight;
      const w = Math.min(head.width, coat.width), h = Math.min(head.height, coat.height);
      if (w && h) head.getContext("2d").drawImage(coat, 0, 0, w, h, 0, 0, w, h);
    }
  };

  // Bring slot i to the top and fade it in; resolves when the fade is done
  const fadeIn = (i, ms) => {
    const els = [walls[i], heads[i]].filter(Boolean);
    const others = [walls[1 - i], heads[1 - i]].filter(Boolean);
    els.forEach((el) => (el.style.zIndex = 2));
    others.forEach((el) => (el.style.zIndex = 1));
    if (!ms) {
      els.forEach((el) => (el.style.opacity = 1));
      return Promise.resolve();
    }
    return Promise.all(
      els.map((el) => {
        const anim = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: EASE, fill: "forwards" });
        return anim.finished.then(() => {
          el.style.opacity = 1;
          anim.cancel();
        });
      })
    );
  };

  const visible = () =>
    document.hidden
      ? new Promise((go) => document.addEventListener("visibilitychange", function on() {
          if (!document.hidden) { document.removeEventListener("visibilitychange", on); go(); }
        }))
      : Promise.resolve();
  const wait = (ms) => new Promise((go) => setTimeout(go, ms));

  let slot = 0;
  const firstCoat = render().then((coat) => {
    paint(slot, coat);
    return coat;
  });
  if (still) {
    firstCoat.then(() => fadeIn(slot, 0));
    return firstCoat;
  }

  (async () => {
    await firstCoat;
    for (;;) {
      await fadeIn(slot, WASH_FADE_MS);      // morph
      walls[1 - slot].style.opacity = 0;     // retire the coat underneath
      if (heads[1 - slot]) heads[1 - slot].style.opacity = 0;
      const next = render();                 // render the next coat during the hold
      await wait(WASH_HOLD_MS);              // hold still
      await visible();
      slot = 1 - slot;
      paint(slot, await next);
    }
  })();
  return firstCoat;
}

// Pages live in folders (about/, contact/) so URLs stay clean. A web server
// serves each folder's index.html automatically, but opening the files straight
// from disk doesn't, so point folder links at index.html in that case only.
if (location.protocol === "file:") {
  document.querySelectorAll("a[href]").forEach((a) => {
    const href = a.getAttribute("href");
    if (/^(https?:|mailto:|tel:|#)/.test(href)) return;
    const [, path, rest] = href.match(/^([^?#]*)(.*)$/);
    if (path.endsWith("/")) a.setAttribute("href", `${path}index.html${rest}`);
  });
}

// Mobile navigation
const header = document.querySelector(".site-header");
const toggle = document.querySelector(".nav-toggle");

if (toggle) {
  toggle.addEventListener("click", () => {
    const open = document.body.classList.toggle("nav-open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  document.querySelectorAll(".nav a").forEach((link) =>
    link.addEventListener("click", () => {
      document.body.classList.remove("nav-open");
      toggle.setAttribute("aria-expanded", "false");
    })
  );
  // Close the menu if the screen widens past the mobile layout (e.g. rotating a tablet)
  window.matchMedia("(min-width: 921px)").addEventListener("change", (e) => {
    if (e.matches) {
      document.body.classList.remove("nav-open");
      toggle.setAttribute("aria-expanded", "false");
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.body.classList.contains("nav-open")) {
      document.body.classList.remove("nav-open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.focus();
    }
  });
}

// Header shadow once the page scrolls
const onScroll = () => header && header.classList.toggle("is-scrolled", window.scrollY > 8);
onScroll();
window.addEventListener("scroll", onScroll, { passive: true });

// Footer year
document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

// Fade sections in as they enter the viewport
const reveals = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      }),
    { rootMargin: "0px 0px -8% 0px" }
  );
  reveals.forEach((el) => io.observe(el));
} else {
  reveals.forEach((el) => el.classList.add("is-visible"));
}

// Email links: fill in any element marked data-email once the address is set
document.querySelectorAll("[data-email]").forEach((el) => {
  if (!CONTACT_EMAIL) {
    el.closest("[data-email-row]")?.remove();
    return;
  }
  el.textContent = CONTACT_EMAIL;
  el.href = `mailto:${CONTACT_EMAIL}`;
});

// Contact form
const form = document.querySelector("#contact-form");

if (form) {
  const status = form.querySelector(".form-status");
  const topic = form.querySelector("#topic");
  const subject = form.querySelector('[name="subject"]');
  const button = form.querySelector('button[type="submit"]');

  const topicLabel = () => topic.options[topic.selectedIndex].text;
  const syncSubject = () => (subject.value = `Website enquiry: ${topicLabel()}`);

  // Pre-select the enquiry type from ?topic=consultancy etc.
  const wanted = new URLSearchParams(location.search).get("topic");
  const match = wanted && [...topic.options].find((o) => o.dataset.topic === wanted);
  if (match) topic.value = match.value;
  syncSubject();
  topic.addEventListener("change", syncSubject);

  const validate = () => {
    let ok = true;
    form.querySelectorAll("[required]").forEach((input) => {
      const field = input.closest(".field");
      const valid = input.value.trim() !== "" && input.checkValidity();
      field.classList.toggle("invalid", !valid);
      if (!valid && ok) {
        input.focus();
        ok = false;
      }
    });
    return ok;
  };

  form.querySelectorAll("input, textarea").forEach((input) =>
    input.addEventListener("input", () => input.closest(".field")?.classList.remove("invalid"))
  );

  const openEmailApp = (data) => {
    const body = [
      data.message,
      "",
      "—",
      `Name: ${data.name}`,
      `Email: ${data.email}`,
      data.phone ? `Phone: ${data.phone}` : "",
    ]
      .filter((line, i, arr) => line !== "" || arr[i + 1] !== "")
      .join("\n");
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject.value)}&body=${encodeURIComponent(body)}`;
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    status.textContent = "";
    if (form.querySelector("#botcheck").checked) return; // spam trap
    if (!validate()) return;

    const data = Object.fromEntries(new FormData(form));
    button.disabled = true;
    button.textContent = "Sending…";

    try {
      const res = await fetch(form.action, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: new FormData(form),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.message || res.statusText);
      form.reset();
      syncSubject();
      status.textContent = "Thank you, your message has been sent. We’ll be in touch soon.";
    } catch {
      status.textContent =
        "Sorry, your message couldn’t be sent just now. Your email app should open with it ready to send instead, or call us on +353 53 900 6074.";
      openEmailApp(data);
    } finally {
      button.disabled = false;
      button.textContent = "Send enquiry";
    }
  });
}
