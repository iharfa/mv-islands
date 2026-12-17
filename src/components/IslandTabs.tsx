"use client";

import { createContext, useContext, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";

/**
 * Client-side tab switching for the island profile.
 *
 * The page used to read ?tab= on the server, which forced every island view to
 * render in a function. All panels are now rendered once into a cached (ISR)
 * page and this component shows the one named in ?tab=, so links like
 * /islands/male?tab=census keep working without invoking a function.
 */

const DEFAULT_TAB = "overview";
const TAB_EVENT = "island-tab-change";

function readTab(): string {
  return new URLSearchParams(window.location.search).get("tab") ?? DEFAULT_TAB;
}

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(TAB_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(TAB_EVENT, onChange);
  };
}

function useActiveTab(): string {
  return useSyncExternalStore(subscribe, readTab, () => DEFAULT_TAB);
}

const ActiveTabContext = createContext(DEFAULT_TAB);

export function IslandTabs({ children }: { children: ReactNode }) {
  const tab = useActiveTab();
  return <ActiveTabContext.Provider value={tab}>{children}</ActiveTabContext.Provider>;
}

function selectTab(e: MouseEvent<HTMLAnchorElement>, key: string) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return; // let new-tab clicks through
  e.preventDefault();
  const url = new URL(window.location.href);
  url.searchParams.set("tab", key);
  window.history.pushState(null, "", url);
  window.dispatchEvent(new Event(TAB_EVENT));
}

/** In-page link that switches tab without a navigation. */
export function TabLink({ tab, className, children }: { tab: string; className?: string; children: ReactNode }) {
  return <a href={`?tab=${tab}`} onClick={(e) => selectTab(e, tab)} className={className}>{children}</a>;
}

export function IslandTabNav({ tabs }: { tabs: { key: string; label: string; badge?: number }[] }) {
  const active = useContext(ActiveTabContext);

  return (
    <nav className="tab-pills border-b border-border-subtle mb-6" aria-label="Island profile sections">
      {tabs.map(({ key, label, badge }) => (
        <a key={key} href={`?tab=${key}`} onClick={(e) => selectTab(e, key)}
          aria-current={active === key ? "page" : undefined}
          className={`shrink-0 px-4 py-2.5 min-h-[44px] inline-flex items-center rounded-full text-sm font-medium transition-colors ${
            active === key ? "bg-ocean text-white" : "bg-white border border-border-subtle text-ink-soft hover:border-reef"
          }`}>
          {label}
          {badge ? <span className="ml-1.5 badge badge-conflict">{badge}</span> : null}
        </a>
      ))}
    </nav>
  );
}

export function TabPanel({ id, children }: { id: string; children: ReactNode }) {
  const active = useContext(ActiveTabContext);
  return <div hidden={active !== id}>{children}</div>;
}
