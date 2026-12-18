"use client";

import Link from "next/link";
import { forwardRef } from "react";

type Props = React.ComponentProps<typeof Link> & { href: string };

/** A Link that closes the page curtain before navigating (see RouteCurtain). Modified clicks behave normally. */
export const TransitionLink = forwardRef<HTMLAnchorElement, Props>(function TransitionLink({ href, onClick, ...rest }, ref) {
  return (
    <Link
      ref={ref}
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("ea:go", { detail: href }));
      }}
      {...rest}
    />
  );
});
