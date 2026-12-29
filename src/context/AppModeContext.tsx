"use client";

import * as React from "react";
import { detectAppMode, isNativeCapacitor, type AppMode } from "@/lib/platform";

interface AppModeContextValue {
  mode: AppMode;
  isNative: boolean;
  isAdminApp: boolean;
  isMemberApp: boolean;
  isWeb: boolean;
}

const DEFAULT_SNAPSHOT: AppModeContextValue = {
  mode: "web",
  isNative: false,
  isAdminApp: false,
  isMemberApp: false,
  isWeb: true,
};

let cachedSnapshot: AppModeContextValue | null = null;

function getClientSnapshot(): AppModeContextValue {
  if (cachedSnapshot) return cachedSnapshot;
  const mode = detectAppMode();
  const isNative = isNativeCapacitor();
  cachedSnapshot = {
    mode,
    isNative,
    isAdminApp: mode === "admin",
    isMemberApp: mode === "member",
    isWeb: mode === "web",
  };
  return cachedSnapshot;
}

function getServerSnapshot(): AppModeContextValue {
  return DEFAULT_SNAPSHOT;
}

function subscribe(): () => void {
  return () => {};
}

const AppModeContext = React.createContext<AppModeContextValue>(DEFAULT_SNAPSHOT);

export function AppModeProvider({ children }: { children: React.ReactNode }) {
  const value = React.useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  return (
    <AppModeContext.Provider value={value}>{children}</AppModeContext.Provider>
  );
}

export function useAppMode(): AppModeContextValue {
  return React.useContext(AppModeContext);
}
