import { useSyncExternalStore } from "react";

// Shared sidebar state for the header's menu button and the sidebar.
//   collapsed: desktop sidebar shows icons only (remembered across reloads)
//   open:      phone/tablet drawer is showing
// The body gets "sidebar-collapsed" so plain CSS can move the header and
// page content (see assets/css/app-shell.css).

const KEY = "sidebar_collapsed";
export const DRAWER_MAX_WIDTH = 991;

const readCollapsed = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

let state = { collapsed: readCollapsed(), open: false };
const listeners = new Set();

const applyBodyClass = () => {
  if (typeof document !== "undefined") {
    document.body.classList.toggle("sidebar-collapsed", state.collapsed);
  }
};
applyBodyClass();

const setState = (patch) => {
  state = { ...state, ...patch };
  if ("collapsed" in patch) {
    try {
      localStorage.setItem(KEY, state.collapsed ? "1" : "0");
    } catch {
      /* storage blocked: keep it for this visit only */
    }
    applyBodyClass();
  }
  listeners.forEach((fn) => fn());
};

const isDrawerMode = () => window.innerWidth <= DRAWER_MAX_WIDTH;

// Header menu button: drawer on small screens, icon-only mode on desktop.
export const toggleSidebar = () => {
  if (isDrawerMode()) setState({ open: !state.open });
  else setState({ collapsed: !state.collapsed });
};

export const setSidebarCollapsed = (collapsed) => setState({ collapsed });

export const closeSidebarDrawer = () => {
  if (state.open) setState({ open: false });
};

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export default function useSidebar() {
  return useSyncExternalStore(subscribe, () => state);
}

// True on phone/tablet widths, where the sidebar is a drawer.
const drawerQuery = () => window.matchMedia(`(max-width: ${DRAWER_MAX_WIDTH}px)`);
const subscribeDrawer = (fn) => {
  const mq = drawerQuery();
  mq.addEventListener("change", fn);
  return () => mq.removeEventListener("change", fn);
};
export function useIsDrawer() {
  return useSyncExternalStore(subscribeDrawer, () => drawerQuery().matches);
}
