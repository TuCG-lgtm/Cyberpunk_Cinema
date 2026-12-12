// White theme: the app is designed dark, with colours written all over Tailwind and
// per-page <style> blocks. Instead of hand-writing a second copy, this reads every
// stylesheet and builds a light-palette override of just its colours. Photos,
// posters, video and QR codes are never touched.

const STYLE_ID = "light-theme";
const COLOR_PROP = /^(--|color$|background|border|outline|box-shadow|text-shadow|filter|fill|stroke|caret-color|text-decoration|-webkit-text|accent-color|scrollbar)/;
const COLOR = /url\([^)]*\)|#[0-9a-fA-F]{3,8}(?![\w-])|(?:rgba?|hsla?|oklch|oklab|lch|lab)\([^()]*\)|(?<![-\w.#])(?:white|black)(?![-\w])/g;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (s, scale = 1) => (s.endsWith("%") ? (parseFloat(s) / 100) * scale : parseFloat(s));

function rgbToOklch(r, g, b, a) {
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  [r, g, b] = [r, g, b].map((c) => lin(c / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    C: Math.hypot(A, B),
    H: (Math.atan2(B, A) * 180) / Math.PI,
    a,
  };
}

// lab(), lch(), hsl()... (the production build emits these): let the browser convert
let pen;
function viaCanvas(token) {
  const [solid, alpha] = token.slice(0, -1).split("/");
  pen ||= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  pen.clearRect(0, 0, 1, 1);
  pen.fillStyle = "#000";
  pen.fillStyle = `${solid})`;
  pen.fillRect(0, 0, 1, 1);
  const [r, g, b] = pen.getImageData(0, 0, 1, 1).data;
  return rgbToOklch(r, g, b, alpha ? num(alpha.trim()) : 1);
}

function parse(token) {
  if (token === "white") return { L: 1, C: 0, H: 0, a: 1 };
  if (token === "black") return { L: 0, C: 0, H: 0, a: 1 };
  if (token[0] === "#") {
    let h = token.slice(1);
    if (h.length < 6) h = [...h].map((c) => c + c).join("");
    if (h.length !== 6 && h.length !== 8) return null;
    const [r, g, b, a = 255] = h.match(/../g).map((x) => parseInt(x, 16));
    return rgbToOklch(r, g, b, a / 255);
  }
  if (!/^(rgba?|oklch)\(/.test(token)) return token.includes("var(") ? null : viaCanvas(token);
  const parts = token.slice(token.indexOf("(") + 1, -1).split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3 || parts.some((p) => Number.isNaN(parseFloat(p)) && p !== "none")) return null;
  const p = parts.map((x) => (x === "none" ? "0" : x));
  const a = p[3] === undefined ? 1 : num(p[3]);
  if (token.startsWith("oklch")) return { L: num(p[0]), C: num(p[1], 0.4), H: parseFloat(p[2]), a };
  return rgbToOklch(num(p[0], 255), num(p[1], 255), num(p[2], 255), a);
}

const converted = new Map(); // the same colours repeat thousands of times
function toLight(token, isShadow) {
  const key = token + isShadow;
  if (!converted.has(key)) converted.set(key, lighten(token, isShadow));
  return converted.get(key);
}

function lighten(token, isShadow) {
  if (token.startsWith("url(")) return token;
  const c = parse(token);
  if (!c) return token;
  let { L, C, H, a } = c;
  if (isShadow && C < 0.09 && L < 0.45) {
    a *= 0.3; // dark drop shadows stay shadows, only softer
  } else if (C < 0.075) {
    L = clamp(1.16 - L, 0.17, 0.985); // backgrounds, text, lines: flip lightness
  } else if (L < 0.4) {
    L = Math.min(0.94, 1.14 - L); // deep tints become pale tints
    C *= 0.5;
  } else {
    L = Math.min(L, 0.57); // neon accents: same hue, deep enough to read on white
  }
  return `oklch(${L.toFixed(3)} ${C.toFixed(3)} ${H.toFixed(1)} / ${a.toFixed(3)})`;
}

// split on a separator, ignoring separators inside brackets or quotes
function split(text, sep) {
  const out = [];
  let depth = 0, quote = "", start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) { if (ch === quote && text[i - 1] !== "\\") quote = ""; }
    else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth--;
    else if (ch === sep && !depth) { out.push(text.slice(start, i)); start = i + 1; }
  }
  out.push(text.slice(start));
  return out.map((s) => s.trim()).filter(Boolean);
}

// rules that paint a control (not a panel or a neon border frame)
const CONTROL = /btn|button|tag|badge|chip|cta|pill|tab|step|primary|active|\.on(?![\w-])/i;

const PLAIN_TEXT = /^(#[0-9a-f]{3,8}|white|black|rgba?\([^)]*\))(\s*!important)?$/i;

function declarations(style, selector = "") {
  const list = split(style.cssText, ";").map((d) => {
    const i = d.indexOf(":");
    return [d.slice(0, i).trim(), d.slice(i + 1).trim()];
  }).filter(([prop]) => COLOR_PROP.test(prop));

  const out = list.map(([prop, value]) => {
    const isShadow = prop.includes("shadow") || value.includes("drop-shadow");
    return `${prop}:${value.replace(COLOR, (t) => toLight(t, isShadow))}`;
  });

  // Text on a solid accent button, tag or tab is always white.
  const clipped = list.some(([prop, value]) => prop.includes("background-clip") && value === "text");
  const isControl = CONTROL.test(selector) ||
    list.some(([prop, value]) => prop === "color" && PLAIN_TEXT.test(value));
  // a sized or non-repeating background is an underline or stripe, not a fill
  const partial = list.some(([prop, value]) => prop === "background-size" || value.includes("no-repeat"));
  if (!clipped && !partial && isControl && list.some(isSolidFill)) out.push("color:#fff");
  return out.join(";");
}

// custom properties seen so far, so `background: var(--md-red)` can be judged too
const vars = new Map();
const resolve = (value, depth = 0) => value.replace(/var\((--[\w-]+)(?:,[^()]*)?\)/g,
  (m, name) => (depth < 4 && vars.has(name) ? resolve(vars.get(name), depth + 1) : m));

function isSolidFill([prop, value]) {
  if (!/^background(-color|-image)?$/.test(prop)) return false;
  const colors = (resolve(value).match(COLOR) || []).filter((t) => !t.startsWith("url(")).map(parse);
  return colors.length > 0 && !resolve(value).includes("transparent") &&
    colors.every((c) => c && c.C >= 0.12 && c.L >= 0.4 && c.a > 0.8);
}

function collectVars(rules) {
  for (const rule of rules) {
    if (rule instanceof CSSStyleRule) {
      for (const name of rule.style) {
        if (name.startsWith("--") && !vars.has(name)) vars.set(name, rule.style.getPropertyValue(name).trim());
      }
    }
    if (rule.cssRules) collectVars(rule.cssRules);
  }
}

function scope(selectorText) {
  return split(selectorText, ",").map((s) => {
    if (s.startsWith(":root")) return "html.light" + s.slice(5);
    if (/^html(?![\w-])/.test(s)) return "html.light" + s.slice(4);
    if (s === ":host") return "html.light";
    return "html.light " + s;
  }).join(",");
}

function convert(rules, nested) {
  let out = "";
  for (const rule of rules) {
    if (rule instanceof CSSStyleRule) {
      if (rule.selectorText.includes(".light")) continue;
      const body = declarations(rule.style, rule.selectorText) + ";" + (rule.cssRules?.length ? convert(rule.cssRules, true) : "");
      if (body !== ";") out += `${nested ? rule.selectorText : scope(rule.selectorText)}{${body}}`;
    } else if (rule instanceof CSSKeyframesRule) {
      let frames = "";
      for (const k of rule.cssRules) frames += `${k.keyText}{${declarations(k.style)}}`;
      if (frames.includes("oklch")) out += `@keyframes ${rule.name}{${[...rule.cssRules].map((k) => {
        const rest = split(k.style.cssText, ";").filter((d) => !COLOR_PROP.test(d.split(":")[0].trim()));
        return `${k.keyText}{${rest.join(";")};${declarations(k.style)}}`;
      }).join("")}}`;
    } else if (rule.constructor.name === "CSSNestedDeclarations") {
      const body = declarations(rule.style);
      if (body) out += body + ";";
    } else if (rule.cssRules) {
      const head = rule.cssText.slice(0, rule.cssText.indexOf("{")).trim();
      if (/^@media[^{]*print/.test(head)) continue;
      const body = convert(rule.cssRules, nested);
      if (body) out += `${head}{${body}}`;
    }
  }
  return out;
}

const sheets = new Map();

function build() {
  let css = "";
  for (const sheet of document.styleSheets) {
    if (sheet.ownerNode?.id === STYLE_ID) continue;
    try { collectVars(sheet.cssRules); } catch { /* cross-origin */ }
  }
  for (const sheet of document.styleSheets) {
    const node = sheet.ownerNode;
    if (node?.id === STYLE_ID) continue;
    const key = node?.textContent || sheet.href || "";
    let light = sheets.get(key);
    if (light === undefined) {
      try { light = convert(sheet.cssRules, false); }
      catch { light = ""; } // cross-origin font sheets
      if (key) sheets.set(key, light);
    }
    css += light;
  }
  let style = document.getElementById(STYLE_ID);
  if (!style) {
    style = document.createElement("style");
    style.id = STYLE_ID;
    style.media = "screen"; // printing keeps the print styles the pages already have
  }
  if (style.textContent !== css) style.textContent = css;
  if (style !== document.body.lastElementChild) document.body.appendChild(style);
}

const touchesStyle = (m) => {
  const target = m.target.nodeType === 3 ? m.target.parentNode : m.target;
  if (target?.id === STYLE_ID) return false;
  if (target?.nodeName === "STYLE") return true;
  return [...m.addedNodes, ...m.removedNodes].some((n) =>
    n.id !== STYLE_ID && (n.nodeName === "STYLE" || n.nodeName === "LINK" || n.querySelector?.("style")));
};

// Turns the white theme on; returns the function that turns it off again.
export function startLightTheme() {
  build();
  const observer = new MutationObserver((mutations) => {
    if (mutations.some(touchesStyle)) build();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  return () => {
    observer.disconnect();
    document.getElementById(STYLE_ID)?.remove();
  };
}
