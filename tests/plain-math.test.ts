import { describe, expect, it } from "vitest";
import { plainMath } from "@/lib/paper-generator/plain-math";

describe("plainMath turns stray LaTeX into readable text", () => {
  it.each([
    ["A 2 \\(\\Omega\\) resistor", "A 2 Ω resistor"],
    ["Solve $x^{2} + 3x - 4 = 0$", "Solve x² + 3x - 4 = 0"],
    ["\\frac{1}{2}mv^2", "1/2mv²"],
    ["v = \\sqrt{2gh}", "v = √(2gh)"],
    ["\\mu_0 = 4\\pi \\times 10^{-7} T", "μ₀ = 4π × 10⁻⁷ T"],
    ["H_2SO_4 and 30^\\circ", "H₂SO₄ and 30°"],
    ["N_2 + 3H_2 \\rightleftharpoons 2NH_3", "N₂ + 3H₂ ⇌ 2NH₃"],
    ["\\left(\\frac{a+b}{c}\\right)", "((a+b)/c)"],
    ["\\text{speed} = \\dfrac{d}{t}", "speed = d/t"],
    ["e^{i\\theta}", "e^(iθ)"],
  ])("%s", (input, out) => expect(plainMath(input)).toBe(out));

  it("leaves plain text, prices and sets alone", () => {
    for (const t of ["Find the current through the 4 Ω resistor.", "A pen costs $5 and a book $12.", "If A = {1, 2, 3} and x² ∈ A"]) expect(plainMath(t)).toBe(t);
    expect(plainMath("A = \\{1, 2, 3\\}, find n(A)^2")).toBe("A = {1, 2, 3}, find n(A)²");
  });
});
