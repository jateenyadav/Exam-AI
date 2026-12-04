/**
 * The app shows question text as plain text, with no maths renderer. Models still write LaTeX
 * now and then ("\(\Omega\)", "x^{2}", "\frac{1}{2}"), so turn the common forms into Unicode.
 * Text without a backslash, ^ or _ comes back unchanged.
 */

const SYMBOLS: Record<string, string> = {
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", varepsilon: "ε", theta: "θ", lambda: "λ", mu: "μ",
  nu: "ν", pi: "π", rho: "ρ", sigma: "σ", tau: "τ", phi: "φ", varphi: "φ", omega: "ω", eta: "η", kappa: "κ", chi: "χ", psi: "ψ", xi: "ξ", zeta: "ζ",
  Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Sigma: "Σ", Phi: "Φ", Omega: "Ω", Psi: "Ψ", Pi: "Π",
  times: "×", cdot: "·", div: "÷", pm: "±", mp: "∓", leq: "≤", le: "≤", geq: "≥", ge: "≥", neq: "≠", ne: "≠", approx: "≈",
  sim: "∼", propto: "∝", infty: "∞", partial: "∂", nabla: "∇", int: "∫", oint: "∮", sum: "Σ", prod: "Π", degree: "°", circ: "°",
  rightarrow: "→", to: "→", leftarrow: "←", Rightarrow: "⇒", Leftarrow: "⇐", leftrightarrow: "↔", Leftrightarrow: "⇔",
  rightleftharpoons: "⇌", uparrow: "↑", downarrow: "↓", in: "∈", notin: "∉", subset: "⊂", subseteq: "⊆", cup: "∪", cap: "∩",
  emptyset: "∅", forall: "∀", exists: "∃", angle: "∠", perp: "⊥", parallel: "∥", therefore: "∴", because: "∵", hbar: "ħ", ell: "ℓ",
  ldots: "…", cdots: "⋯", dots: "…", quad: " ", qquad: "  ", ",": " ", ";": " ", "!": "", " ": " ",
  sin: "sin", cos: "cos", tan: "tan", cot: "cot", sec: "sec", csc: "cosec", log: "log", ln: "ln", lim: "lim", exp: "exp", max: "max", min: "min",
};

const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "+": "⁺", "-": "⁻", "−": "⁻", "=": "⁼", "(": "⁽", ")": "⁾", n: "ⁿ", i: "ⁱ", x: "ˣ" };
const SUB: Record<string, string> = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉", "+": "₊", "-": "₋", "=": "₌", "(": "₍", ")": "₎", a: "ₐ", e: "ₑ", o: "ₒ", x: "ₓ", n: "ₙ", m: "ₘ", k: "ₖ", p: "ₚ", s: "ₛ", t: "ₜ" };

/** Superscript/subscript when every character has a Unicode form, else ^(…) / _(…). */
function script(body: string, map: Record<string, string>, mark: "^" | "_") {
  const chars = Array.from(body);
  if (chars.every((c) => map[c])) return chars.map((c) => map[c]).join("");
  return body.length === 1 ? `${mark}${body}` : `${mark}(${body})`;
}

/** Innermost {…} group, so nested \frac{\sqrt{2}}{3} unwinds from the inside out. */
const G = "\\{([^{}]*)\\}";
const wrap = (s: string) => (/^[\w.]+$/.test(s) ? s : `(${s})`);
/** Under a root only a bare number or one letter goes without brackets: √2, √x, √(2gh). */
const root = (s: string) => (/^(\d+(\.\d+)?|[a-zA-Z])$/.test(s) ? s : `(${s})`);

export function plainMath(text: string): string {
  if (!text || !/[\\^_$]/.test(text)) return text;
  let s = text;
  // Delimiters: \( \) \[ \] and $…$ / $$…$$ when the inside looks like maths (keeps "$5" prices alone).
  s = s.replace(/\\[()[\]]/g, "");
  s = s.replace(/\$\$?([^$]+?)\$\$?/g, (m, inner: string) => (/[\\^_{}]/.test(inner) ? inner : m));
  // Wrappers that only style text.
  s = s.replace(/\\(?:left|right|big|Big|bigg|Bigg)(?![a-zA-Z])\s*([()[\]|.]|\\[{}|])/g, (_m, d: string) => (d === "." ? "" : d.replace("\\", "")));
  for (let i = 0; i < 6; i++) {
    const before = s;
    s = s.replace(new RegExp(`\\\\(?:text|mathrm|mathbf|mathit|mathsf|operatorname|vec|overrightarrow|hat|bar|overline|boldsymbol)\\s*${G}`, "g"), (_m, a: string) => a);
    s = s.replace(new RegExp(`\\\\[dt]?frac\\s*${G}\\s*${G}`, "g"), (_m, a: string, b: string) => `${wrap(a)}/${wrap(b)}`);
    s = s.replace(new RegExp(`\\\\sqrt\\s*\\[([^\\]]+)\\]\\s*${G}`, "g"), (_m, n: string, a: string) => `${script(n, SUP, "^")}√${root(a)}`);
    s = s.replace(new RegExp(`\\\\sqrt\\s*${G}`, "g"), (_m, a: string) => `√${root(a)}`);
    s = s.replace(new RegExp(`\\^\\s*${G}`, "g"), (_m, a: string) => script(a.trim(), SUP, "^"));
    s = s.replace(new RegExp(`_\\s*${G}`, "g"), (_m, a: string) => script(a.trim(), SUB, "_"));
    if (s === before) break;
  }
  s = s.replace(/\^\s*\\circ/g, "°");
  s = s.replace(/\\([a-zA-Z]+|[,;! ])/g, (m, name: string) => SYMBOLS[name] ?? m);
  s = s.replace(/\^([0-9n+\-−])/g, (_m, c: string) => SUP[c]);
  s = s.replace(/_([0-9])/g, (_m, c: string) => SUB[c]);
  s = s.replace(/\\sqrt\s*(\S)/g, "√$1");
  // Leftover braces that only grouped something (a set like {1, 2, 3} has commas and stays).
  for (let i = 0; i < 3; i++) s = s.replace(/(?<!\\)\{([^{},]*)\}/g, "$1");
  s = s.replace(/\\([{}%&#$])/g, "$1");
  return s.replace(/[ \t]{2,}/g, " ");
}
