"use client";

import { forwardRef, type AnchorHTMLAttributes, type MouseEvent } from "react";

const StoryAnchor = forwardRef<HTMLAnchorElement, AnchorHTMLAttributes<HTMLAnchorElement>>(
  function StoryAnchor({ href, onClick, ...props }, ref) {
    function handleClick(event: MouseEvent<HTMLAnchorElement>) {
      onClick?.(event);

      if (
        event.defaultPrevented ||
        !href?.startsWith("#") ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const handled = !document.dispatchEvent(
        new CustomEvent("portfolio:navigate", {
          cancelable: true,
          detail: { id: href.slice(1) },
        })
      );

      if (handled) {
        event.preventDefault();
        event.stopPropagation();
      }
    }

    return <a {...props} ref={ref} href={href} onClick={handleClick} />;
  }
);

export default StoryAnchor;
