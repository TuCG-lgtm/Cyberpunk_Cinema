import { useLayoutEffect } from "react";

// Picks a page's blocks without knowing its class names. It goes down through
// plain layout wrappers, grids and anything taller than half the screen, and
// stops at things you can see as one piece: cards, headings, toolbars, tables,
// scrolling strips. Backgrounds and pop-ups (absolute/fixed) are left alone.
const LAYOUT = /^(DIV|SECTION|MAIN|ASIDE|ARTICLE|HEADER|FORM|UL|OL|NAV)$/;

// see-through, no border, no shadow: just there to arrange what is inside
const isPlain = (css) =>
  css.backgroundImage === "none" &&
  /^(transparent|rgba\(0, 0, 0, 0\))$/.test(css.backgroundColor) &&
  css.borderTopWidth === "0px" &&
  css.boxShadow === "none";

function findBlocks(el, seen, opened, out, depth = 0) {
  for (const child of el.children) {
    if (seen.has(child) || child.tagName === "STYLE" || child.tagName === "SCRIPT") continue;
    const css = getComputedStyle(child);
    if (css.position === "absolute" || css.position === "fixed" || css.display === "none") continue;
    const wrapper = css.display === "contents";
    if (!wrapper && !child.offsetHeight) continue;
    // a loading spinner: wait for the real content, which may reuse the same box
    if (child.textContent.trim().length < 60 && child.matches('[class*="spin"], :has([class*="spin"])')) continue;

    const scrolls = /(auto|scroll)/.test(css.overflowX + css.overflowY);
    const card = /(^|[\s-])card($|\s)/.test(child.className); // keep cards in one piece
    const holdsBoxes = [...child.children].some((c) => LAYOUT.test(c.tagName));
    const open =
      opened.has(child) ||
      wrapper ||
      (!scrolls &&
        !card &&
        LAYOUT.test(child.tagName) &&
        ((css.display.includes("grid") && child.children.length > 1 && isPlain(css)) ||
          child.offsetHeight > window.innerHeight * 0.55 ||
          (child.offsetHeight > 130 && holdsBoxes && isPlain(css))));

    if (open && child.children.length && depth < 12) {
      opened.add(child);
      findBlocks(child, seen, opened, out, depth + 1);
    } else {
      out.push(child);
    }
  }
  return out;
}

// Fades each block in as it scrolls into view, one after another.
// Give a selector to choose the blocks, or null to find them automatically.
// Uses data-rv (not a class) so React re-renders never wipe it.
export default function useReveal(rootRef, selector, extra, ready, page = "") {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!ready || !root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const seen = new Set();
    const opened = new Set(); // containers we went inside: never hide those as a whole
    let first = true; // on arrival, let the hero appear before the rest

    const view = new IntersectionObserver(
      (entries) => {
        entries
          .filter((e) => e.isIntersecting)
          .forEach(({ target }, i) => {
            view.unobserve(target);
            target.style.setProperty("--rv-delay", `${(first ? 200 : 0) + Math.min(i, 7) * 90}ms`);
            target.dataset.rv = "in";
            // afterwards the block goes back to normal, so hover effects still work
            const done = (ev) => {
              if (ev.target !== target || ev.animationName !== "rv-in") return;
              delete target.dataset.rv;
              target.removeEventListener("animationend", done);
            };
            target.addEventListener("animationend", done);
          });
        first = false;
      },
      { rootMargin: "0px 0px -6% 0px" }
    );

    const collect = () => {
      const inside = selector ? root.querySelectorAll(selector) : findBlocks(root, seen, opened, []);
      [...inside, ...document.querySelectorAll(extra)].forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        el.dataset.rv = "wait";
        view.observe(el);
      });
    };
    collect();
    // movies and sections arrive after the data loads
    const changes = new MutationObserver(collect);
    changes.observe(root, { childList: true, subtree: true });

    return () => {
      changes.disconnect();
      view.disconnect();
      seen.forEach((el) => delete el.dataset.rv);
    };
  }, [rootRef, selector, extra, ready, page]);
}
