"use client";

import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";

function isInteractive(target: EventTarget | null) {
  return (
    target instanceof Element &&
    Boolean(
      target.closest(
        "a, button, input, select, textarea, label, [role='button'], [data-row-ignore]",
      ),
    )
  );
}

function useRowNavigation(href: string) {
  const router = useRouter();

  return {
    onClick(event: MouseEvent<HTMLElement>) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      if (isInteractive(event.target)) return;
      router.push(href);
    },
    onKeyDown(event: KeyboardEvent<HTMLElement>) {
      if (event.key !== "Enter" && event.key !== " ") return;
      if (isInteractive(event.target)) return;
      event.preventDefault();
      router.push(href);
    },
  };
}

export function ClickableTableRow({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const handlers = useRowNavigation(href);
  return (
    <tr
      tabIndex={0}
      className={clsx("cursor-pointer transition-colors hover:bg-slate-50", className)}
      {...handlers}
    >
      {children}
    </tr>
  );
}

export function ClickableListItem({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const handlers = useRowNavigation(href);
  return (
    <li
      tabIndex={0}
      className={clsx("cursor-pointer transition-colors hover:bg-slate-50", className)}
      {...handlers}
    >
      {children}
    </li>
  );
}
