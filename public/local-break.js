(() => {
  let restoreAudio = false;
  PlayVolt.on("pause", () => { window.pvFrozen = true; });
  PlayVolt.on("mute", () => {
    restoreAudio = window.pvAudio?.state === "running";
    if (restoreAudio) window.pvAudio.suspend().catch(()=>{});
  });
  PlayVolt.on("resume", () => {
    window.pvFrozen = false;
    window.focus();
  });
  PlayVolt.on("unmute", () => {
    if (restoreAudio) window.pvAudio.resume().catch(()=>{});
  });
  if (["localhost","127.0.0.1"].includes(location.hostname)) {
    PlayVolt.advertisement.setMinimumDelayBetweenInterstitial(0);
    window.testPlayVoltAd = () => {
      if (!window.pvFrozen) return PlayVolt.showAd("midroll");
    };
    addEventListener("keydown", e => {
      if (e.code === "KeyT" && !e.repeat) window.testPlayVoltAd();
    });
  }
})();
