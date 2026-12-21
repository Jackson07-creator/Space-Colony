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

})();
