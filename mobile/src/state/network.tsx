import React from "react";
import { AppState } from "react-native";
import { FEED_BASE_URL } from "../config";
import { buildNetwork, isFeed } from "../lib/network";
import type { FeedFile, Network } from "../lib/network";
import { readFeedFile, writeFeedFile } from "../storage/feedFile";

export type SyncState = "idle" | "syncing" | "current" | "updated" | "offline";
type NetworkValue = { net: Network; sync: SyncState; refresh: () => void };

const NetworkContext = React.createContext<NetworkValue | null>(null);
const RECHECK_MS = 6 * 3600 * 1000;
const RETRY_MS = 20000;

async function fetchText(url: string, timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function loadSaved(): Promise<FeedFile> {
  const seed = require("../../assets/feed.seed.json") as FeedFile;
  try {
    const saved = await readFeedFile();
    if (isFeed(saved) && saved.updatedAt > seed.updatedAt) return saved;
  } catch {
    // A damaged file falls back to the timetable shipped with the app.
  }
  return seed;
}

export function NetworkProvider({ children, onReady }: { children: React.ReactNode; onReady: () => void }) {
  const [net, setNet] = React.useState<Network | null>(null);
  const [sync, setSync] = React.useState<SyncState>("idle");
  const current = React.useRef<FeedFile | null>(null);
  const busy = React.useRef(false);
  const checkedAt = React.useRef(0);

  const check = React.useCallback(async (quiet: boolean) => {
    if (busy.current || !current.current) return;
    busy.current = true;
    if (!quiet) setSync("syncing");
    try {
      const latest = JSON.parse(await fetchText(`${FEED_BASE_URL}/latest.json?t=${Date.now()}`, 10000));
      if (latest.hash === current.current.hash || latest.updatedAt <= current.current.updatedAt) {
        setSync("current");
      } else {
        const text = await fetchText(`${FEED_BASE_URL}/feed.json?h=${String(latest.hash).slice(-12)}`, 30000);
        const feed: unknown = JSON.parse(text);
        if (!isFeed(feed) || feed.hash !== latest.hash) throw new Error("The downloaded timetable is incomplete");
        const next = buildNetwork(feed);
        await writeFeedFile(text);
        current.current = feed;
        setNet(next);
        setSync("updated");
      }
      checkedAt.current = Date.now();
    } catch {
      setSync("offline");
    } finally {
      busy.current = false;
    }
  }, []);
  const refresh = React.useCallback(() => check(false), [check]);

  React.useEffect(() => {
    if (sync !== "offline") return;
    const timer = setInterval(() => AppState.currentState === "active" && check(true), RETRY_MS);
    return () => clearInterval(timer);
  }, [sync, check]);

  React.useEffect(() => {
    let alive = true;
    loadSaved().then((feed) => {
      if (!alive) return;
      current.current = feed;
      setNet(buildNetwork(feed));
      onReady();
      refresh();
    });
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active" && Date.now() - checkedAt.current > RECHECK_MS) refresh();
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, [refresh, onReady]);

  const value = React.useMemo(() => (net ? { net, sync, refresh } : null), [net, sync, refresh]);
  return value ? <NetworkContext.Provider value={value}>{children}</NetworkContext.Provider> : null;
}

export function useNetwork() {
  const value = React.useContext(NetworkContext);
  if (!value) throw new Error("useNetwork needs a NetworkProvider");
  return value;
}
