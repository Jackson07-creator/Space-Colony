/* Space Colony quality-of-life and accessibility helpers.
   Simulation rules remain in game.js; this file only improves the browser experience. */
(() => {
  "use strict";
  const $ = (selector) => document.querySelector(selector);
  const gameScreen = $("#gameScreen");
  if (!gameScreen) return;

  const toast = $("#toast");
  if (toast) {
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    toast.setAttribute("aria-atomic", "true");
  }

  const scene = $("#scene");
  if (scene) {
    scene.setAttribute("role", "img");
    scene.setAttribute("aria-label", "Animated space scene with the colony spaceship and surrounding planets.");
  }

  document.addEventListener("keydown", (event) => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target && /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
    const key = event.key.toLowerCase();
    if (key === "p" && gameScreen.classList.contains("active")) $("#pauseBtn")?.click();
    if (key === "m" && gameScreen.classList.contains("active")) $("#soundBtn")?.click();
  });


  const motionPreference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const applyMotionPreference = () => {
    document.documentElement.classList.toggle("reduce-motion", Boolean(motionPreference?.matches));
  };
  applyMotionPreference();
  motionPreference?.addEventListener?.("change", applyMotionPreference);


  const meters = [
    ["oxygenValue", "oxygenBar", "Oxygen"],
    ["foodValue", "foodBar", "Food"],
    ["energyValue", "energyBar", "Energy"],
    ["crewValue", "crewBar", "Crew condition"]
  ];
  const labelMeters = () => meters.forEach(([valueId, barId, label]) => {
    const value = $("#" + valueId);
    const bar = $("#" + barId);
    if (!value || !bar) return;
    const amount = Number.parseFloat(value.textContent) || 0;
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-label", label);
    bar.setAttribute("aria-valuemin", "0");
    bar.setAttribute("aria-valuemax", "100");
    bar.setAttribute("aria-valuenow", String(Math.max(0, Math.min(100, amount))));
  });
  const meterObserver = new MutationObserver(labelMeters);
  meters.forEach(([valueId]) => {
    const node = $("#" + valueId);
    if (node) meterObserver.observe(node, { childList: true, characterData: true, subtree: true });
  });
  labelMeters();


  document.addEventListener("visibilitychange", () => {
    if (document.hidden && gameScreen.classList.contains("active")) $("#pauseBtn")?.click();
  });


  const connectionToast = (message) => {
    const node = $("#toast");
    if (!node) return;
    node.textContent = message;
    node.classList.add("show");
    window.clearTimeout(connectionToast.timer);
    connectionToast.timer = window.setTimeout(() => node.classList.remove("show"), 2600);
  };
  window.addEventListener("offline", () => connectionToast("CONNECTION LOST — LOCAL GAME STILL AVAILABLE"));
  window.addEventListener("online", () => connectionToast("CONNECTION RESTORED"));

})();
