import Constants from "expo-constants";
import { Platform } from "react-native";

// Initial base detection (may be refined by probeApiBase at runtime)
let CURRENT_API_BASE = (() => {
  if (process.env.EXPO_PUBLIC_API_BASE) return process.env.EXPO_PUBLIC_API_BASE;
  try {
    const extra =
      (Constants as any)?.manifest?.extra ||
      (Constants as any)?.manifest2?.extra;
    if (extra && extra.EXPO_PUBLIC_API_BASE) return extra.EXPO_PUBLIC_API_BASE;
  } catch (e) {}
  if (Platform.OS === "web") return "http://localhost:3000";
  const dbg =
    (Constants as any)?.manifest?.debuggerHost ||
    (Constants as any)?.manifest2?.debuggerHost;
  if (dbg && typeof dbg === "string") {
    const host = dbg.split(":")[0];
    if (host) return `http://${host}:3000`;
  }
  return "http://localhost:3000";
})();

// Export dynamic endpoints using getters so updates to CURRENT_API_BASE propagate
export const API_ENDPOINTS = {
  get BASE() {
    return CURRENT_API_BASE;
  },
  get LOGIN() {
    return `${CURRENT_API_BASE}/auth/login`;
  },
  get SIGNUP() {
    return `${CURRENT_API_BASE}/auth/signup`;
  },
  get PROFILE() {
    return `${CURRENT_API_BASE}/user/profile`;
  },
  get PROGRESS() {
    return `${CURRENT_API_BASE}/user/progress`;
  },
  get TESTS() {
    return `${CURRENT_API_BASE}/tests`;
  },
};

export default API_ENDPOINTS;

// Try a few candidate hosts and pick the first that responds to /tests
export async function probeApiBase(timeout = 1500) {
  const candidates: string[] = [];
  if (process.env.EXPO_PUBLIC_API_BASE)
    candidates.push(process.env.EXPO_PUBLIC_API_BASE);
  try {
    const extra =
      (Constants as any)?.manifest?.extra ||
      (Constants as any)?.manifest2?.extra;
    if (extra && extra.EXPO_PUBLIC_API_BASE)
      candidates.push(extra.EXPO_PUBLIC_API_BASE);
  } catch (e) {}
  // derived from debugger host
  const dbg =
    (Constants as any)?.manifest?.debuggerHost ||
    (Constants as any)?.manifest2?.debuggerHost;
  if (dbg && typeof dbg === "string") {
    const host = dbg.split(":")[0];
    if (host) candidates.push(`http://${host}:3000`);
  }
  // common defaults
  candidates.push("http://localhost:3000");
  candidates.push("http://10.0.2.2:3000");
  candidates.push("http://10.0.3.2:3000");

  const tryFetch = async (url: string) => {
    try {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), timeout);
      const res = await fetch(`${url.replace(/\/$/, "")}/tests`, {
        signal: controller.signal,
      });
      clearTimeout(id);
      return res.ok;
    } catch (e) {
      return false;
    }
  };

  for (const c of candidates) {
    if (!c) continue;
    try {
      console.log("Probing API candidate:", c);
      // ensure URL has protocol
      let candidate = c;
      if (!candidate.startsWith("http")) candidate = `http://${candidate}`;
      const ok = await tryFetch(candidate);
      if (ok) {
        CURRENT_API_BASE = candidate;

        console.log("API base set to:", CURRENT_API_BASE);
        return CURRENT_API_BASE;
      }
    } catch (e) {
      // ignore
    }
  }

  // No candidate worked; leave CURRENT_API_BASE as-is and warn

  console.warn("Could not probe API base; using:", CURRENT_API_BASE);
  return CURRENT_API_BASE;
}
