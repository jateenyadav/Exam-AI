import { Fragment } from "react";

/**
 * The hero h1, split into characters on the server so nothing shifts, then risen in once on load (landing.css).
 * Screen readers get the plain sentence. A part with `mark` is set in the serif italic over a marker stroke;
 * `br` starts a new line from `md` up.
 */
type Part = { text: string; mark?: boolean; br?: boolean };

export function Headline({ parts, className }: { parts: Part[]; className?: string }) {
  let i = 0;
  const label = parts.map((p) => p.text).join("");
  return (
    <h1 className={className} aria-label={label}>
      {parts.map((part, pi) => {
        const words = part.text.split(/(\s+)/);
        const inner = words.map((w, wi) => {
          if (!w) return null;
          if (/^\s+$/.test(w)) return <Fragment key={wi}> </Fragment>;
          return (
            <span key={wi} aria-hidden className="hl-word">
              {Array.from(w).map((ch, ci) => (
                <span key={ci} className="hl-char" style={{ ["--i" as string]: i++ }}>
                  {ch}
                </span>
              ))}
            </span>
          );
        });
        return (
          <Fragment key={pi}>
            {part.br && <br aria-hidden className="hidden md:inline" />}
            {part.mark ? (
              <span aria-hidden className="hl-mark font-serif-i">
                {inner}
              </span>
            ) : (
              inner
            )}
          </Fragment>
        );
      })}
    </h1>
  );
}
