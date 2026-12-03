/* Vitruvian Lime: the "Our family" scroll set piece.

   The Vitruvian mark is a head plus one L-shaped limb used twice: the arms
   (top left) and the legs (the same shape turned end for end, bottom right).
   The Calx Renders logo is built around the arms and the Anú Heritage logo
   around the legs, so the artwork is drawn on the mark's own grid and the
   sister logos line up exactly.

   The artwork stays pinned while the copy scrolls past, and the copy drives it:
     - while the intro scrolls: the head fades and the arms turn Calx grey and
       the legs Anú black. The rest of each logo is already drawn underneath,
       hidden; a line through the middle, running bottom left to top right,
       turns anticlockwise and reveals them as it sweeps past (half a turn
       uncovers both logos, assembled in the mark's geometry)
     - as the Calx text arrives: Calx grows into the centre, Anú shrinks
     - as the Anú text arrives: Calx shrinks, Anú grows into the centre
   Each logo scales about its limb's apex (the L's outer corner) and both move
   together, so the apexes keep the spacing they have in the mark and the logos
   stay on its 45° line, top left to bottom right.

   Without JS, or for visitors who prefer reduced motion, the stage stays
   .is-static: the assembled logos beside the copy. */
(() => {
  const stage = document.querySelector(".family-stage");
  if (!stage || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  stage.classList.remove("is-static");

  const $ = (s) => stage.querySelector(s);
  const calx = $(".fs-calx"), anu = $(".fs-anu");
  const arms = $(".fs-arms"), legs = $(".fs-legs"), head = $(".fs-head");
  const reveal = $(".fs-reveal-path");
  const calxBlock = $('[data-brand="calx"]'), anuBlock = $('[data-brand="anu"]');

  // colours, and key points in mark units (the SVG viewBox)
  const GOLD = [226, 196, 124], CALX_GREY = [106, 106, 106], ANU_BLACK = [17, 17, 17];
  const CALX_CENTRE = [122.6, 122.6], ANU_CENTRE = [280, 273];
  // the apex of each limb: the outer corner of the arms' L and of the legs' L
  const ARMS_APEX = [204.5, 204.5], LEGS_APEX = [199.5, 199.5];
  const FOCUS = 205;              // centre of the artwork, on the diagonal
  const MIDDLE = [202, 202];      // the combined logo's middle, between the two apexes
  const BIG = 1.35, SMALL = 0.45;

  // Each logo scales about its own apex, and both always shift by the same
  // amount, so the two apexes keep exactly the spacing they have in the mark:
  // the small logo stays tucked against the big one's corner. The shift brings
  // the big logo's centre to the middle of the artwork.
  const shiftToFocus = (apex, centre, s) => [
    FOCUS - (apex[0] + s * (centre[0] - apex[0])),
    FOCUS - (apex[1] + s * (centre[1] - apex[1])),
  ];
  const CALX_SHIFT = shiftToFocus(ARMS_APEX, CALX_CENTRE, BIG);
  const ANU_SHIFT = shiftToFocus(LEGS_APEX, ANU_CENTRE, BIG);
  const STATES = {     // [shift x, shift y, scale] for each logo
    assembled: { calx: [0, 0, 1], anu: [0, 0, 1] },
    calx: { calx: [...CALX_SHIFT, BIG], anu: [...CALX_SHIFT, SMALL] },   // Calx big, Anú small below right
    anu: { calx: [...ANU_SHIFT, SMALL], anu: [...ANU_SHIFT, BIG] },      // Anú big, Calx small above left
  };

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const span = (v, a, b) => ease(clamp((v - a) / (b - a)));
  const mix = (a, b, t) => a + (b - a) * t;
  const mixAll = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
  const rgb = (a, b, t) => `rgb(${a.map((v, i) => Math.round(mix(v, b[i], t))).join(",")})`;
  const scaleAbout = ([cx, cy], s) => `translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})`;
  const place = (el, apex, [dx, dy, s]) =>
    el.setAttribute("transform", `translate(${dx} ${dy}) ${scaleAbout(apex, s)}`);

  // The area swept by a line through MIDDLE that started bottom left to top
  // right and has turned anticlockwise by `turn` degrees: two opposite wedges.
  // (SVG y points down, so anticlockwise on screen is a falling angle.)
  const R = 1000;
  const point = (deg) => {
    const a = (deg * Math.PI) / 180;
    return `${(MIDDLE[0] + R * Math.cos(a)).toFixed(1)} ${(MIDDLE[1] + R * Math.sin(a)).toFixed(1)}`;
  };
  const wedge = (from, turn) =>
    `M${MIDDLE[0]} ${MIDDLE[1]}L${point(from)}A${R} ${R} 0 0 0 ${point(from - turn)}Z`;
  const swept = (turn) => (turn <= 0 ? "M0 0Z" : wedge(-45, turn) + wedge(135, turn));

  // 0 -> 1 as a block's top rises from near the bottom of the screen to the upper middle
  const arriving = (el) => {
    const vh = window.innerHeight;
    return span((vh * 0.9 - el.getBoundingClientRect().top) / (vh * 0.55), 0, 1);
  };

  function render() {
    const vh = window.innerHeight;
    const scrolled = -stage.getBoundingClientRect().top;

    // the morph, over the first stretch of scrolling: recolour, then the sweep
    const m = clamp((scrolled - vh * 0.1) / (vh * 0.65));
    const t1 = span(m, 0, 0.45);
    head.style.opacity = 1 - t1;
    arms.style.fill = rgb(GOLD, CALX_GREY, t1);
    legs.style.fill = rgb(GOLD, ANU_BLACK, t1);
    reveal.setAttribute("d", swept(180 * span(m, 0.4, 1)));

    // the hand-offs along the diagonal, driven by the copy
    const tc = arriving(calxBlock), tn = arriving(anuBlock);
    const pos = (logo) =>
      mixAll(mixAll(STATES.assembled[logo], STATES.calx[logo], tc), STATES.anu[logo], tn);
    place(calx, ARMS_APEX, pos("calx"));
    place(anu, LEGS_APEX, pos("anu"));
  }

  let queued = false;
  const frame = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; render(); });
  };
  window.addEventListener("scroll", frame, { passive: true });
  window.addEventListener("resize", frame);
  render();
})();
