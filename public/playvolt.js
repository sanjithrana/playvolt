// PlayVolt HTML5 Game SDK v2.2
// Compatible with PlayVolt, PokiSDK, Playgama Standalone Ad SDK (advertisement.*),
// GamePix, GameDistribution and Famobi lifecycle hooks.
window.PlayVolt = (() => {
  let connect;
  let connected = false;
  let minDelaySec = 60;
  let lastInterstitialAt = 0;
  let inGameplay = false;
  let loadingFinishedSent = false;
  let debugMode = false;
  let partnerId = "";
  const pendingInspector = [];
  try {
    const q = new URLSearchParams(location.search);
    partnerId = q.get("playgama_clid") || q.get("sid") || "";
  } catch {}

  const listeners = {
    pause: new Set(),
    resume: new Set(),
    mute: new Set(),
    unmute: new Set(),
    ready: new Set(),
    interstitialStateChanged: new Set(),
    rewardedStateChanged: new Set(),
    bannerStateChanged: new Set(),
  };

  function emit(event, payload) {
    if (!listeners[event]) return;
    listeners[event].forEach((fn) => {
      try {
        fn(payload);
      } catch {}
    });
  }

  const ready = new Promise((resolve) => {
    connect = (port) => {
      if (connected) return;
      connected = true;
      port.onmessage = ({ data }) => {
        if (data?.event) emit(data.event, data.payload);
      };
      resolve(port);
      emit("ready", true);
      while (pendingInspector.length) {
        const ev = pendingInspector.shift();
        try {
          const ch = new MessageChannel();
          ch.port1.close();
          port.postMessage({ type: "inspector", value: ev }, [ch.port2]);
        } catch {}
      }
    };
  });

  function reportInspector(name, level = "ok", detail = "") {
    const ev = {
      name,
      level,
      detail,
      ts: new Date().toLocaleTimeString(),
    };
    if (debugMode) console.log(`[PlayVolt SDK:${level}] ${name}`, detail || "");
    if (!connected) {
      pendingInspector.push(ev);
      if (pendingInspector.length > 50) pendingInspector.shift();
      return;
    }
    send("inspector", ev).catch(() => {});
  }

  window.addEventListener("message", function init(e) {
    if (e.source !== parent || e.data !== "PlayVolt:connect" || !e.ports[0])
      return;
    window.removeEventListener("message", init);
    connect(e.ports[0]);
  });

  window.addEventListener("pv-error", () => send("error"), { once: true });

  async function send(type, value) {
    const port = await ready;
    return new Promise((resolve, reject) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = ({ data }) => {
        channel.port1.close();
        if (data.error) reject(Error(data.error));
        else resolve(data.result);
      };
      port.postMessage({ type, value }, [channel.port2]);
    });
  }

  function on(event, fn) {
    if (listeners[event] && typeof fn === "function") listeners[event].add(fn);
    return () => listeners[event]?.delete(fn);
  }

  const advertisement = {
    isInterstitialSupported: true,
    isRewardedSupported: true,
    isBannerSupported: true,
    get minimumDelayBetweenInterstitial() {
      return minDelaySec;
    },
    setMinimumDelayBetweenInterstitial(seconds) {
      const n = Number(seconds);
      if (Number.isFinite(n) && n >= 0) minDelaySec = n;
    },
    async showInterstitial(opts = {}) {
      const now = Date.now();
      if (lastInterstitialAt && now - lastInterstitialAt < minDelaySec * 1000) {
        emit("interstitialStateChanged", "failed");
        return { shown: false, reason: "delay" };
      }
      emit("interstitialStateChanged", "loading");
      emit("pause");
      emit("mute");
      try {
        emit("interstitialStateChanged", "opened");
        reportInspector("commercialBreak", "ok", opts.placement || "interstitial");
        const res = await send("ad", {
          type: "interstitial",
          placement: opts.placement || "default",
          clid: partnerId,
        });
        lastInterstitialAt = Date.now();
        emit("interstitialStateChanged", "closed");
        return res;
      } catch {
        emit("interstitialStateChanged", "failed");
        return { shown: false };
      } finally {
        emit("resume");
        emit("unmute");
      }
    },
    async showRewarded(opts = {}) {
      emit("rewardedStateChanged", "loading");
      emit("pause");
      emit("mute");
      try {
        emit("rewardedStateChanged", "opened");
        reportInspector("rewardedBreak", "ok", opts.placement || "rewarded");
        const res = await send("ad", {
          type: "rewarded",
          placement: opts.placement || "default",
          clid: partnerId,
        });
        if (res?.rewarded) emit("rewardedStateChanged", "rewarded");
        emit("rewardedStateChanged", "closed");
        return res;
      } catch {
        emit("rewardedStateChanged", "failed");
        return { shown: false, rewarded: false };
      } finally {
        emit("resume");
        emit("unmute");
      }
    },
    async showBanner(position = "bottom") {
      emit("bannerStateChanged", "loading");
      const res = await send("banner", { show: true, position, clid: partnerId });
      emit("bannerStateChanged", "shown");
      return res;
    },
    async hideBanner() {
      const res = await send("banner", { show: false });
      emit("bannerStateChanged", "hidden");
      return res;
    },
  };

  const sdk = {
    version: "2.2.0",
    getVersion: () => "2.2.0",
    initialize: () => {
      reportInspector("initialize", "ok", "SDK v2.2.0 ready");
      return ready.then(() => true);
    },
    ready: () => ready.then(() => true),
    setDebug: (enabled) => {
      debugMode = !!enabled;
    },
    setPartnerId: (id) => {
      partnerId = String(id || "").trim();
    },
    getPartnerId: () => partnerId,
    gameLoadingStart: () => {
      reportInspector("gameLoadingStart", "ok", "Asset loading started");
      return Promise.resolve(true);
    },
    gameLoadingFinished: () => {
      loadingFinishedSent = true;
      reportInspector("gameLoadingFinished", "ok", "Assets ready (C2P denominator)");
      return send("loaded", Math.round(performance.now())).catch(() => true);
    },
    gameplay: {
      start: () => {
        if (inGameplay) {
          reportInspector(
            "gameplayStart",
            "warn",
            "Duplicate gameplayStart() called without gameplayStop()",
          );
        } else {
          if (!loadingFinishedSent) {
            reportInspector(
              "gameplayStart",
              "warn",
              "Called before gameLoadingFinished() — call gameLoadingFinished() for accurate C2P",
            );
          } else {
            reportInspector("gameplayStart", "ok", "Active gameplay started");
          }
          inGameplay = true;
        }
        return send("start", performance.now());
      },
      stop: () => {
        if (!inGameplay) {
          reportInspector("gameplayStop", "warn", "Called while gameplay was not active");
        } else {
          reportInspector("gameplayStop", "ok", "Active gameplay stopped");
        }
        inGameplay = false;
        return send("stop", performance.now());
      },
      pause: () => {
        inGameplay = false;
        reportInspector("pause", "ok", "Game paused");
        return send("pause");
      },
      resume: () => {
        inGameplay = true;
        reportInspector("resume", "ok", "Game resumed");
        return send("resume");
      },
    },
    storage: {
      save: (data) => send("save", data),
      load: () => send("load"),
    },
    personalBest: (score) => send("best", score),
    isPreview: () => send("preview"),
    getLanguage: () => send("lang").catch(() => "en"),
    happyTime: (intensity = 1) => {
      reportInspector("happyTime", "ok", `intensity=${intensity}`);
      return send("happy", intensity);
    },
    showAd: (type = "midroll") =>
      type === "rewarded"
        ? advertisement.showRewarded()
        : advertisement.showInterstitial(),
    advertisement,
    on,
  };

  return sdk;
})();

// Optional lightweight alias for games migrating from Playgama Standalone Ad SDK
if (!window.playgamaAd) {
  window.playgamaAd = window.PlayVolt.advertisement;
}

// Drop-in PokiSDK compatibility adapter (Poki-ready HTML5 games work with zero code changes)
if (!window.PokiSDK) {
  window.PokiSDK = {
    init: () => window.PlayVolt.initialize(),
    initWithVideoHB: () => window.PlayVolt.initialize(),
    setDebug: (v) => window.PlayVolt.setDebug(v),
    setDebugTouchOverlayController: () => {},
    gameLoadingStart: () => window.PlayVolt.gameLoadingStart(),
    gameLoadingFinished: () => window.PlayVolt.gameLoadingFinished(),
    gameLoadingProgress: () => {},
    gameplayStart: () => window.PlayVolt.gameplay.start(),
    gameplayStop: () => window.PlayVolt.gameplay.stop(),
    roundStart: () => window.PlayVolt.gameplay.start(),
    roundEnd: () => window.PlayVolt.gameplay.stop(),
    commercialBreak: (fn) =>
      window.PlayVolt.advertisement
        .showInterstitial({ placement: "poki_commercial" })
        .finally(() => {
          if (typeof fn === "function") fn();
        }),
    rewardedBreak: (optsOrFn) =>
      window.PlayVolt.advertisement
        .showRewarded({ placement: "poki_rewarded" })
        .then((res) => {
          const ok = !!res?.rewarded;
          if (typeof optsOrFn === "function") optsOrFn();
          return ok;
        }),
    happyTime: (intensity = 1) => window.PlayVolt.happyTime(intensity),
    displayAd: () => {},
    destroyAd: () => {},
    isAdBlocked: () => false,
    getURLParam: (name) => {
      try {
        return new URLSearchParams(location.search).get(name) || "";
      } catch {
        return "";
      }
    },
    shareableURL: (params = {}) => {
      const u = new URL(location.href);
      Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, String(v)));
      return Promise.resolve(u.toString());
    },
    measure: () => {},
    customEvent: () => {},
    movePill: () => {},
  };
}

window.addEventListener(
  "error",
  () => {
    if (parent !== window) window.dispatchEvent(new Event("pv-error"));
  },
  { once: true },
);
