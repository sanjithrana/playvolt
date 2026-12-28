// Host adapters only. Never evaluate provider code supplied by uploaded games.
export const networks = [
  "Google AdSense",
  "Google Ad Manager",
  "Google H5 Games Ads",
  "AdinPlay",
  "Playwire",
  "GameDistribution",
  "GameMonetize",
  "Adsterra",
  "Monetag",
];
type Context = { gameId: number; format: string; placement: string };
type Adapter = {
  network: string;
  priority: number;
  eligible: (c: Context) => boolean;
  show: (
    c: Context,
    signal: AbortSignal,
  ) => Promise<{ shown: boolean; completed: boolean }>;
};
const adapters: Adapter[] = [];
export function registerAdAdapter(adapter: Adapter) {
  if (
    !networks.includes(adapter.network) ||
    adapters.some((a) => a.network === adapter.network)
  )
    throw Error("Unknown or duplicate ad adapter");
  adapters.push(adapter);
  adapters.sort((a, b) => b.priority - a.priority);
}
let active = false,
  last = 0;
export async function showAd(
  c: Context,
  pause: () => void,
  resume: () => void,
) {
  if (
    active ||
    document.hidden ||
    Date.now() - last < 120000 ||
    (!navigator.userActivation?.isActive && c.format === "rewarded")
  )
    return null;
  let provider: Adapter;
  try {
    provider = adapters.find((a) => a.eligible(c) === true);
  } catch {
    return null;
  }
  if (!provider) return null;
  active = true;
  const ctl = new AbortController();
  let timer;
  try {
    pause();
    last = Date.now();
    const result = await Promise.race([
      provider.show(c, ctl.signal),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), 90000);
      }),
    ]);
    return result?.shown === true
      ? c.format === "rewarded" && result.completed === true
      : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    ctl.abort();
    active = false;
    resume();
  }
}
