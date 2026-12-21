
(() => {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  const screens = [
    "menuScreen",
    "levelScreen",
    "howScreen",
    "gameScreen",
    "pauseScreen",
    "resultScreen"
  ];

  const canvas = $("#scene");
  const ctx = canvas.getContext("2d");

  const state = {
    level: 1,
    running: false,
    paused: false,
    ended: false,

    cycle: 0,
    time: 120,
    score: 0,

    oxygen: 100,
    food: 100,
    energy: 100,
    crew: 100,

    switches: {
      thermal: true,
      greenhouse: true,
      lowpower: false
    },

    completedActions: {
      oxygen: false,
      food: false,
      energy: false,
      crew: false
    },

    switchesUsed: {
      lowpower: false
    },

    target: 90,
    interval: null,
    frame: 0,
    audio: null,
    muted: false,

    stars: Array.from({ length: 150 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: Math.random() * 1.6 + 0.3,
      a: Math.random() * 0.7 + 0.2,
      s: Math.random() * 0.0008 + 0.0002
    })),

    particles: Array.from({ length: 65 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: Math.random() * 2 + 0.5,
      v: Math.random() * 0.0006 + 0.0002
    }))
  };

  const levelConfig = {
    1: {
      name: "FIRST LIGHT",
      target: 90,
      time: 120,
      cap: 100,
      drain: {
        oxygen: 0.65,
        food: 0.48,
        energy: 0.58,
        crew: 0.12
      }
    },

    2: {
      name: "RED SHIFT",
      target: 115,
      time: 145,
      cap: 85,
      drain: {
        oxygen: 0.78,
        food: 0.62,
        energy: 0.72,
        crew: 0.17
      }
    }
  };

  const clamp = (v, min = 0, max = 100) =>
    Math.max(min, Math.min(max, v));

  const fmt = (n) =>
    String(Math.max(0, Math.floor(n))).padStart(6, "0");

  // ==========================================
  // SCREEN MANAGEMENT
  // ==========================================

  function show(id) {
    screens.forEach(screen => {
      $("#" + screen).classList.toggle(
        "active",
        screen === id
      );
    });
  }

  // ==========================================
  // AUDIO SYSTEM
  // ==========================================

  function audio() {
    if (!state.audio) {
      const AC =
        window.AudioContext ||
        window.webkitAudioContext;

      if (AC) state.audio = new AC();
    }

    if (state.audio?.state === "suspended") {
      state.audio.resume();
    }
  }

  function tone(
    freq = 440,
    duration = 0.09,
    type = "sine",
    volume = 0.035
  ) {
    if (state.muted) return;

    audio();

    if (!state.audio) return;

    const a = state.audio;
    const oscillator = a.createOscillator();
    const gain = a.createGain();

    oscillator.type = type;

    oscillator.frequency.setValueAtTime(
      freq,
      a.currentTime
    );

    gain.gain.setValueAtTime(
      volume,
      a.currentTime
    );

    gain.gain.exponentialRampToValueAtTime(
      0.001,
      a.currentTime + duration
    );

    oscillator.connect(gain);
    gain.connect(a.destination);

    oscillator.start();
    oscillator.stop(a.currentTime + duration);
  }

  function chord(notes = [440, 660], duration = 0.35) {
    notes.forEach((note, index) => {
      setTimeout(() => {
        tone(note, duration, "sine", 0.018);
      }, index * 75);
    });
  }

  // ==========================================
  // NOTIFICATIONS AND COMMAND LOG
  // ==========================================

  function toast(message) {
    const element = $("#toast");

    element.textContent = message;
    element.classList.add("show");

    clearTimeout(toast.timer);

    toast.timer = setTimeout(() => {
      element.classList.remove("show");
    }, 2100);
  }

  function log(message) {
    const list = $("#logList");

    const p = document.createElement("p");
    const time = document.createElement("time");
    const span = document.createElement("span");

    time.textContent =
      String(state.cycle).padStart(2, "0") + ":00";

    span.textContent = message;

    p.append(time, span);
    list.prepend(p);

    while (list.children.length > 7) {
      list.lastChild.remove();
    }
  }

  // ==========================================
  // MISSION RESET
  // ==========================================

  function reset(level) {
    clearInterval(state.interval);

    state.level = level;

    const config = levelConfig[level];

    Object.assign(state, {
      running: true,
      paused: false,
      ended: false,

      cycle: 0,
      time: config.time,
      score: 0,

      oxygen: level === 1 ? 100 : 85,
      food: level === 1 ? 92 : 78,
      energy: level === 1 ? 88 : 78,
      crew: 100,

      switches: {
        thermal: true,
        greenhouse: true,
        lowpower: false
      },

      completedActions: {
        oxygen: false,
        food: false,
        energy: false,
        crew: false
      },

      switchesUsed: {
        lowpower: false
      }
    });

    state.target = config.target;

    $("#missionName").textContent = config.name;

    $("#objectiveText").textContent =
      `Survive ${config.target} cycles and maintain all systems.`;

    $("#switchCard").classList.toggle(
      "hidden",
      level !== 2
    );

    $$(".toggle").forEach(button => {
      button.classList.toggle(
        "on",
        state.switches[button.dataset.switch]
      );
    });

    $("#logList").innerHTML = "";

    log("Colony systems initialized.");

    log(
      level === 2
        ? "Red Shift environmental protocols active."
        : "First Light training protocol active."
    );

    $("#tipText").textContent =
      level === 1
        ? "Keep energy above 20% so life-support actions remain available."
        : "Use low-power mode during shortages. Resource storage is limited.";

    show("gameScreen");

    render();
    drawScene();

    state.interval = setInterval(tick, 1000);

    tone(520, 0.18);
    setTimeout(() => tone(780, 0.2), 120);
  }

  // ==========================================
  // RESOURCE CAP
  // ==========================================

  function capResources() {
    const cap = levelConfig[state.level].cap;

    ["oxygen", "food", "energy", "crew"].forEach(key => {
      state[key] = clamp(state[key], 0, cap);
    });
  }

  // ==========================================
  // GAME CYCLE
  // ==========================================

  function tick() {
    if (
      !state.running ||
      state.paused ||
      state.ended
    ) return;

    state.cycle++;
    state.time--;

    const drain = levelConfig[state.level].drain;

    const lowPower =
      state.switches.lowpower ? 0.68 : 1;

    const shield =
      state.switches.thermal ? 0.72 : 1;

    const greenhouse =
      state.switches.greenhouse;

    state.oxygen -=
      drain.oxygen *
      shield *
      (state.switches.lowpower ? 0.78 : 1);

    state.food -=
      drain.food *
      (greenhouse ? 0.72 : 1) *
      (state.switches.lowpower ? 1.12 : 1);

    state.energy -=
      drain.energy * lowPower +
      (greenhouse ? 0.08 : 0);

    if (greenhouse) {
      state.food += 0.18;
    }

    if (state.oxygen < 30) {
      state.crew -= 0.55;
    }

    if (state.food < 25) {
      state.crew -= 0.48;
    }

    if (state.energy < 18) {
      state.oxygen -= 0.5;
    }

    if (
      state.oxygen > 65 &&
      state.food > 55 &&
      state.energy > 45
    ) {
      state.crew = Math.min(
        levelConfig[state.level].cap,
        state.crew + 0.12
      );
    }

    // Random space events
    if (state.cycle % 19 === 0) {
      const events = [
        () => {
          state.energy -= 5;
          log("Solar interference detected: -5 energy.");
          toast("SOLAR INTERFERENCE");
          tone(150, 0.25, "sawtooth", 0.025);
        },

        () => {
          state.food -= 4;
          log("Supply contamination: -4 food.");
          toast("SUPPLY ALERT");
          tone(190, 0.2, "triangle", 0.025);
        },

        () => {
          state.oxygen -= 3;
          log("Micro-leak detected: -3 oxygen.");
          toast("MICRO-LEAK DETECTED");
          tone(180, 0.2, "sawtooth", 0.025);
        }
      ];

      events[
        Math.floor(Math.random() * events.length)
      ]();
    }

    if (
      state.level === 2 &&
      state.cycle % 23 === 0
    ) {
      state.energy -= 3;
      log("Radiation increases power demand.");
    }

    capResources();

    state.score += Math.round(
      (
        state.oxygen +
        state.food +
        state.energy +
        state.crew
      ) / 40
    );

    render();

    if (
      ["oxygen", "food", "energy", "crew"].some(
        key => state[key] <= 0
      )
    ) {
      end(false, "A critical colony system has failed.");
      return;
    }

    if (state.cycle >= state.target) {
      const steps = getMissionSteps();

      if (steps.every(step => step.done)) {
        end(
          true,
          "All mission objectives completed. Your colony is self-sustaining."
        );
      } else {
        end(
          false,
          "Survival target reached, but mission checklist steps are incomplete."
        );
      }

      return;
    }

    if (state.time <= 0) {
      end(
        false,
        "Mission timer expired before the colony stabilized."
      );
    }
  }

  // ==========================================
  // MISSION CHECKLIST
  // ==========================================

  function getMissionSteps() {
    const steps = [
      {
        label: "Boost the oxygen generator",
        done: state.completedActions.oxygen
      },

      {
        label: "Harvest a food supply",
        done: state.completedActions.food
      },

      {
        label: "Charge the solar array",
        done: state.completedActions.energy
      },

      {
        label: "Support the crew",
        done: state.completedActions.crew
      }
    ];

    if (state.level === 2) {
      steps.push({
        label: "Enable low-power mode",
        done: state.switchesUsed.lowpower
      });
    }

    steps.push({
      label: `Survive ${state.target} cycles`,
      done: state.cycle >= state.target
    });

    return steps;
  }

  function renderMissionSteps() {
    const steps = getMissionSteps();

    const completed =
      steps.filter(step => step.done).length;

    const percentage = Math.round(
      completed / steps.length * 100
    );

    $("#missionSteps").innerHTML =
      steps.map((step, index) => `
        <div class="mission-step ${step.done ? "done" : ""}">
          <span class="step-check">
            ${step.done ? "✓" : String(index + 1).padStart(2, "0")}
          </span>
          <span>${step.label}</span>
        </div>
      `).join("");

    $("#stepsCount").textContent =
      `${completed} / ${steps.length}`;

    $("#stepsPercent").textContent =
      percentage + "%";

    $("#stepsBar").style.width =
      percentage + "%";
  }

  // ==========================================
  // HUD UPDATE
  // ==========================================

  function render() {
    const keys = [
      "oxygen",
      "food",
      "energy",
      "crew"
    ];

    const cap = levelConfig[state.level].cap;

    const valueIds = {
      oxygen: "oxygenValue",
      food: "foodValue",
      energy: "energyValue",
      crew: "crewValue"
    };

    const barIds = {
      oxygen: "oxygenBar",
      food: "foodBar",
      energy: "energyBar",
      crew: "crewBar"
    };

    keys.forEach(key => {
      const value = Math.round(state[key]);

      const valueElement =
        $("#" + valueIds[key]);

      const bar = $("#" + barIds[key]);

      valueElement.textContent = value;

      bar.style.width =
        (value / cap * 100) + "%";

      bar.style.filter =
        value < 25
          ? "saturate(1.5) brightness(1.4)"
          : "";
    });

    $("#cycleLabel").textContent =
      "CYCLE " +
      String(state.cycle + 1).padStart(2, "0");

    $("#cycleValue").textContent =
      `${state.cycle} / ${state.target}`;

    $("#scoreValue").textContent =
      fmt(state.score);

    $("#timerValue").textContent =
      `${String(Math.floor(state.time / 60)).padStart(2, "0")}:${String(state.time % 60).padStart(2, "0")}`;

    $("#objectiveProgress").style.width =
      Math.min(
        100,
        state.cycle / state.target * 100
      ) + "%";

    $("#phaseLabel").textContent =
      state.oxygen < 25 ||
      state.food < 25 ||
      state.energy < 25
        ? "COLONY STATUS / CRITICAL"
        : "COLONY STATUS / STABLE";

    $("#moraleValue").textContent =
      state.crew > 75
        ? "OPTIMAL"
        : state.crew > 40
          ? "LOW"
          : "CRITICAL";

    $("#oxygenTrend").textContent =
      state.oxygen < 30 ? "LOW" : "STABLE";

    $("#foodTrend").textContent =
      state.food < 30 ? "LOW" : "STABLE";

    $("#energyTrend").textContent =
      state.energy < 30 ? "LOW" : "STABLE";

    $("#crewTrend").textContent =
      state.crew < 50 ? "LOW" : "STABLE";

    $$(".action-btn").forEach(button => {
      button.disabled =
        !state.running ||
        state.paused ||
        state.ended;
    });

    renderMissionSteps();
  }

  // ==========================================
  // PLAYER ACTIONS
  // ==========================================

  const actions = {
    oxygen() {
      if (state.energy < 10) {
        return fail(
          "Not enough energy for oxygen production."
        );
      }

      state.energy -= 10;
      state.oxygen += 18;

      return "Oxygen generator boosted: +18 O2.";
    },

    food() {
      if (state.energy < 8) {
        return fail(
          "Not enough energy to run the greenhouse."
        );
      }

      state.energy -= 8;
      state.food += 20;

      return "Greenhouse harvest complete: +20 food.";
    },

    energy() {
      state.energy += 22;

      return "Solar array charged: +22 energy.";
    },

    crew() {
      if (state.food < 12) {
        return fail(
          "Not enough food for crew support."
        );
      }

      state.food -= 12;
      state.crew += 8;

      return "Crew support delivered: +8 morale.";
    },

    repair() {
      if (state.energy < 15) {
        return fail(
          "Repair drone requires 15 energy."
        );
      }

      state.energy -= 15;

      const weakest = [
        "oxygen",
        "food",
        "energy"
      ].sort((a, b) => state[a] - state[b])[0];

      state[weakest] += 24;

      return `Repair drone restored ${weakest.toUpperCase()} by 24.`;
    },

    rest() {
      state.energy += 5;
      state.crew += 1;

      return "Systems held. +5 energy, +1 crew stability.";
    }
  };

  function fail(message) {
    toast(message);
    tone(120, 0.18, "square", 0.02);
    return null;
  }

  function perform(name) {
    if (
      !state.running ||
      state.paused ||
      state.ended
    ) return;

    const message = actions[name]();

    if (!message) return;

    if (
      ["oxygen", "food", "energy", "crew"].includes(name)
    ) {
      state.completedActions[name] = true;
    }

    capResources();

    state.score += 35;

    log(message);
    toast(message.toUpperCase());

    tone(
      name === "repair" ? 720 : 520,
      0.12
    );

    state.time = Math.max(0, state.time - 1);

    render();

    if (
      ["oxygen", "food", "energy", "crew"].some(
        key => state[key] <= 0
      )
    ) {
      end(false, "A critical colony system has failed.");
    }
  }

  // ==========================================
  // WIN AND LOSE
  // ==========================================

  function end(win, reason) {
    state.ended = true;
    state.running = false;

    clearInterval(state.interval);

    const key = "spaceColonyBest" + state.level;

    const best = Math.max(
      Number(localStorage.getItem(key) || 0),
      state.score
    );

    localStorage.setItem(key, best);

    $("#resultIcon").textContent =
      win ? "✦" : "⚠";

    $("#resultEyebrow").textContent =
      win ? "MISSION COMPLETE" : "MISSION FAILED";

    $("#resultTitle").textContent =
      win ? "Colony sustained." : "Colony lost.";

    $("#resultText").textContent = reason;

    $("#finalScore").textContent =
      fmt(state.score);

    $("#finalCycles").textContent =
      state.cycle + " CYCLES";

    $("#bestScore").textContent =
      fmt(best);

    $("#nextBtn").textContent =
      win && state.level === 1
        ? "DEPLOY LEVEL 02"
        : "PLAY AGAIN";

    $("#nextBtn").dataset.next =
      win && state.level === 1
        ? "2"
        : String(state.level);

    show("resultScreen");

    if (win) {
      chord([523, 659, 784], 0.45);
    } else {
      tone(100, 0.5, "sawtooth", 0.04);
    }
  }

  // ==========================================
  // PAUSE
  // ==========================================

  function togglePause() {
    if (!state.running || state.ended) return;

    state.paused = true;

    show("pauseScreen");
  }

  function resume() {
    state.paused = false;

    show("gameScreen");

    tone(500, 0.1);
  }

  // ==========================================
  // 2.5D SPACE GRAPHICS ENGINE
  // ==========================================

  function drawScene() {
    const w = canvas.width;
    const h = canvas.height;

    const t = Date.now() * 0.001;

    ctx.clearRect(0, 0, w, h);

    // Drawing helper: polygon
    function polygon(
      points,
      fill,
      stroke = null,
      lineWidth = 1
    ) {
      ctx.beginPath();

      ctx.moveTo(
        points[0][0],
        points[0][1]
      );

      points.slice(1).forEach(p => {
        ctx.lineTo(p[0], p[1]);
      });

      ctx.closePath();

      ctx.fillStyle = fill;
      ctx.fill();

      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
    }

    // Drawing helper: radial glow
    function glow(x, y, radius, color) {
      const g = ctx.createRadialGradient(
        x, y, 0,
        x, y, radius
      );

      g.addColorStop(0, color);
      g.addColorStop(1, "transparent");

      ctx.fillStyle = g;

      ctx.fillRect(
        x - radius,
        y - radius,
        radius * 2,
        radius * 2
      );
    }

    // SPACE BACKGROUND
    const bg = ctx.createLinearGradient(
      0, 0, 0, h
    );

    bg.addColorStop(0, "#030817");
    bg.addColorStop(.5, "#102746");
    bg.addColorStop(1, "#07101d");

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Nebula clouds
    glow(
      w * .2,
      h * .35,
      250,
      "#164d8b35"
    );

    glow(
      w * .8,
      h * .35,
      300,
      "#743d9630"
    );

    glow(
      w * .55,
      h * .9,
      230,
      "#087e9b20"
    );

    // Stars
    state.stars.forEach(s => {
      s.a += s.s;

      if (s.a > .95 || s.a < .12) {
        s.s *= -1;
      }

      ctx.globalAlpha = s.a;
      ctx.fillStyle = "#d9f4ff";

      ctx.beginPath();

      ctx.arc(
        s.x * w,
        s.y * h,
        s.r,
        0,
        Math.PI * 2
      );

      ctx.fill();
    });

    ctx.globalAlpha = 1;

    // Background moving particles
    state.particles.forEach(p => {
      p.x -= p.v;

      if (p.x < 0) {
        p.x = 1;
      }

      ctx.globalAlpha = .28;
      ctx.fillStyle = "#8bdcff";

      ctx.beginPath();

      ctx.arc(
        p.x * w,
        p.y * h,
        p.r,
        0,
        Math.PI * 2
      );

      ctx.fill();
    });

    ctx.globalAlpha = 1;

    // ======================================
    // DISTANT PLANET
    // ======================================

    const px = w * .82;
    const py = h * .28;
    const pr = 100;

    const pg = ctx.createRadialGradient(
      px - 35,
      py - 40,
      5,
      px,
      py,
      pr
    );

    pg.addColorStop(0, "#d4f0ff");
    pg.addColorStop(.25, "#75a9d3");
    pg.addColorStop(.65, "#315b8b");
    pg.addColorStop(1, "#0b1730");

    ctx.save();

    ctx.translate(px, py);
    ctx.rotate(-.25);

    ctx.strokeStyle = "#a5dfff55";
    ctx.lineWidth = 9;

    ctx.beginPath();

    ctx.ellipse(
      0, 0,
      150, 38,
      0, 0, Math.PI * 2
    );

    ctx.stroke();

    ctx.fillStyle = pg;

    ctx.beginPath();
    ctx.arc(0, 0, pr, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#b8eaff80";
    ctx.lineWidth = 2;

    ctx.beginPath();

    ctx.ellipse(
      0, 0,
      150, 38,
      0, Math.PI, Math.PI * 2
    );

    ctx.stroke();

    ctx.restore();

    // Distant moon
    const mx = w * .12;
    const my = h * .3;

    const moon = ctx.createRadialGradient(
      mx - 8,
      my - 9,
      2,
      mx,
      my,
      25
    );

    moon.addColorStop(0, "#e1efff");
    moon.addColorStop(1, "#51647e");

    ctx.fillStyle = moon;

    ctx.beginPath();
    ctx.arc(mx, my, 25, 0, Math.PI * 2);
    ctx.fill();

    // ======================================
    // MOVING ASTEROIDS
    // ======================================

    for (let i = 0; i < 12; i++) {
      const x =
        ((i * 173 + t * 15) % (w + 60)) - 30;

      const y = (i * 79) % h;

      ctx.fillStyle = "#71839a";

      ctx.beginPath();

      ctx.moveTo(x - 7, y - 4);
      ctx.lineTo(x + 2, y - 8);
      ctx.lineTo(x + 9, y);
      ctx.lineTo(x + 3, y + 7);
      ctx.lineTo(x - 6, y + 5);

      ctx.closePath();
      ctx.fill();
    }

    // ======================================
    // MAIN SPACESHIP
    // ======================================

    ctx.save();

    ctx.translate(
      w * .48,
      h * .56
    );

    // Smooth floating movement
    ctx.translate(
      0,
      Math.sin(t * 1.1) * 3
    );

    ctx.rotate(-.035);

    // Engine glow
    glow(
      -145, 12,
      85,
      "#00baff55"
    );

    glow(
      -145, 12,
      45,
      "#43e5ff65"
    );

    // Engine exhaust
    for (let i = 0; i < 7; i++) {
      const length =
        35 + Math.sin(t * 12 + i) * 15;

      const yy = -25 + i * 9;

      const eg = ctx.createLinearGradient(
        -140, yy,
        -140 - length, yy
      );

      eg.addColorStop(0, "#b8f6ff");
      eg.addColorStop(.4, "#39caffaa");
      eg.addColorStop(1, "transparent");

      polygon([
        [-135, yy - 3],
        [-135 - length, yy],
        [-135, yy + 3]
      ], eg);
    }

    // LEFT SOLAR WING
    ctx.save();

    ctx.shadowColor = "#27bfff";
    ctx.shadowBlur = 18;

    polygon([
      [-70, -20],
      [-220, -105],
      [-255, -82],
      [-110, 5]
    ], "#174b79", "#81dfff", 2);

    polygon([
      [-110, 5],
      [-255, -82],
      [-255, -65],
      [-105, 22]
    ], "#0b294a", "#3c9bd3", 1);

    for (let i = 0; i < 6; i++) {
      ctx.strokeStyle = "#76d9ff75";
      ctx.lineWidth = 1;

      ctx.beginPath();

      ctx.moveTo(
        -90 - i * 23,
        -29 - i * 12
      );

      ctx.lineTo(
        -215 - i * 6,
        -98 + i * 3
      );

      ctx.stroke();
    }

    ctx.restore();

    // RIGHT SOLAR WING
    ctx.save();

    ctx.shadowColor = "#27bfff";
    ctx.shadowBlur = 18;

    polygon([
      [70, -20],
      [220, -105],
      [255, -82],
      [110, 5]
    ], "#205989", "#a4eaff", 2);

    polygon([
      [110, 5],
      [255, -82],
      [255, -65],
      [105, 22]
    ], "#102f52", "#4e9fce", 1);

    for (let i = 0; i < 6; i++) {
      ctx.strokeStyle = "#76d9ff75";

      ctx.beginPath();

      ctx.moveTo(
        90 + i * 23,
        -29 - i * 12
      );

      ctx.lineTo(
        215 + i * 6,
        -98 + i * 3
      );

      ctx.stroke();
    }

    ctx.restore();

    // LOWER HULL SHADOW
    polygon([
      [-135, 0],
      [-75, 40],
      [75, 40],
      [135, 0],
      [90, 65],
      [-90, 65]
    ], "#071322", "#375b7b", 2);

    // MAIN METALLIC HULL
    const hull = ctx.createLinearGradient(
      0, -65, 0, 65
    );

    hull.addColorStop(0, "#f1fbff");
    hull.addColorStop(.2, "#91b9d2");
    hull.addColorStop(.45, "#456985");
    hull.addColorStop(.75, "#19344f");
    hull.addColorStop(1, "#071525");

    polygon([
      [-150, -12],
      [-105, -42],
      [-42, -57],
      [42, -57],
      [105, -42],
      [150, -12],
      [115, 35],
      [55, 58],
      [-55, 58],
      [-115, 35]
    ], hull, "#c7edff", 2);

    // Upper hull highlight
    polygon([
      [-105, -42],
      [-42, -57],
      [42, -57],
      [105, -42],
      [60, -25],
      [-60, -25]
    ], "#d9f4ff", "#ffffff70", 1);

    // SIDE ARMOR
    polygon([
      [-150, -12],
      [-115, 35],
      [-78, 45],
      [-91, 4]
    ], "#183650", "#6bb5da", 1);

    polygon([
      [150, -12],
      [115, 35],
      [78, 45],
      [91, 4]
    ], "#183650", "#6bb5da", 1);

    // COCKPIT GLASS
    const cockpit = ctx.createLinearGradient(
      0, -55, 0, 8
    );

    cockpit.addColorStop(0, "#a9f3ff");
    cockpit.addColorStop(.4, "#317eaf");
    cockpit.addColorStop(1, "#071b35");

    polygon([
      [-49, -42],
      [-25, -57],
      [25, -57],
      [49, -42],
      [35, -5],
      [-35, -5]
    ], cockpit, "#b8f3ff", 2);

    // Cockpit reflection
    polygon([
      [-34, -44],
      [-19, -52],
      [0, -52],
      [-10, -15],
      [-31, -15]
    ], "#d9fbff66");

    // Cockpit lights
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle =
        i % 2 ? "#54dfff" : "#c6f8ff";

      ctx.shadowColor = "#58dfff";
      ctx.shadowBlur = 8;

      ctx.beginPath();

      ctx.arc(
        -28 + i * 14,
        5,
        2.5,
        0,
        Math.PI * 2
      );

      ctx.fill();
    }

    ctx.shadowBlur = 0;

    // FRONT NOSE
    polygon([
      [-35, -5],
      [0, -27],
      [35, -5],
      [65, 23],
      [0, 48],
      [-65, 23]
    ], "#507b9c", "#b8edff", 2);

    polygon([
      [-25, 8],
      [0, -15],
      [25, 8],
      [0, 33]
    ], "#b8d7e9", "#e6f8ff", 1);

    // Central glowing core
    glow(0, 12, 35, "#30cfff66");

    ctx.fillStyle = "#c5f8ff";

    ctx.beginPath();
    ctx.arc(0, 12, 8, 0, Math.PI * 2);
    ctx.fill();

    // SIDE ENGINE PODS
    [-1, 1].forEach(side => {
      ctx.save();
      ctx.scale(side, 1);

      polygon([
        [100, 5],
        [143, 12],
        [158, 40],
        [110, 38],
        [88, 19]
      ], "#294b67", "#94dfff", 2);

      ctx.fillStyle = "#55dfff";
      ctx.shadowColor = "#36cfff";
      ctx.shadowBlur = 15;

      ctx.beginPath();

      ctx.ellipse(
        143, 26,
        8, 13,
        0, 0, Math.PI * 2
      );

      ctx.fill();

      ctx.restore();
    });

    // Hull vents
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = "#0b2238";

      ctx.fillRect(
        -65 + i * 22,
        39,
        12,
        5
      );

      ctx.fillStyle = "#65cfff";

      ctx.fillRect(
        -63 + i * 22,
        40,
        7,
        2
      );
    }

    // ANTENNA
    ctx.strokeStyle = "#c1eaff";
    ctx.lineWidth = 3;

    ctx.beginPath();

    ctx.moveTo(0, -56);
    ctx.lineTo(0, -90);
    ctx.lineTo(28, -105);

    ctx.stroke();

    // Rotating radar
    ctx.save();

    ctx.translate(28, -105);
    ctx.rotate(t * 1.8);

    ctx.strokeStyle = "#70eaff";
    ctx.lineWidth = 2;

    ctx.beginPath();

    ctx.moveTo(-15, 0);
    ctx.lineTo(15, 0);

    ctx.moveTo(0, -15);
    ctx.lineTo(0, 15);

    ctx.stroke();

    ctx.restore();

    // Navigation lights
    glow(-130, 0, 20, "#ff4d70aa");
    glow(130, 0, 20, "#4ddfffaa");

    ctx.fillStyle = "#ff718c";

    ctx.beginPath();
    ctx.arc(-130, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#75edff";

    ctx.beginPath();
    ctx.arc(130, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // ======================================
    // FOREGROUND COLONY
    // ======================================

    const ground = ctx.createLinearGradient(
      0, h * .82,
      0, h
    );

    ground.addColorStop(0, "#132d48");
    ground.addColorStop(1, "#050b16");

    ctx.fillStyle = ground;

    ctx.fillRect(
      0,
      h * .82,
      w,
      h * .18
    );

    ctx.strokeStyle = "#4dcfff55";
    ctx.lineWidth = 2;

    ctx.beginPath();

    ctx.moveTo(0, h * .82);
    ctx.lineTo(w, h * .82);

    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const x = i * 145 + 35;
      const y = h * .76;

      ctx.fillStyle = "#10263e";

      ctx.fillRect(x, y, 65, 40);

      ctx.strokeStyle = "#477da2";
      ctx.strokeRect(x, y, 65, 40);

      ctx.fillStyle = "#50cfff";

      ctx.globalAlpha =
        .5 + .3 * Math.sin(t * 3 + i);

      ctx.fillRect(x + 8, y + 12, 9, 5);
      ctx.fillRect(x + 25, y + 12, 9, 5);
      ctx.fillRect(x + 42, y + 12, 9, 5);

      ctx.globalAlpha = 1;
    }

    // Horizon lighting
    const horizon = ctx.createLinearGradient(
      0,
      h * .79,
      0,
      h * .88
    );

    horizon.addColorStop(0, "#54cfff00");
    horizon.addColorStop(.5, "#54cfff25");
    horizon.addColorStop(1, "#54cfff00");

    ctx.fillStyle = horizon;

    ctx.fillRect(
      0,
      h * .78,
      w,
      h * .1
    );

    // ======================================
    // HOLOGRAPHIC HUD
    // ======================================

    ctx.fillStyle = "#b7dfff";
    ctx.font = "12px monospace";

    ctx.fillText(
      "SC-287 // EXPLORATION VESSEL",
      20,
      30
    );

    ctx.fillStyle = "#58d7ff";

    ctx.fillText(
      "ENGINE OUTPUT",
      20,
      49
    );

    ctx.fillStyle = "#15324c";
    ctx.fillRect(20, 57, 130, 4);

    const power = Math.max(0, state.energy) / 100;

    ctx.fillStyle = "#58d7ff";

    ctx.fillRect(
      20,
      57,
      130 * power,
      4
    );

    ctx.fillStyle = "#b7dfff";
    ctx.font = "10px monospace";

    ctx.fillText(
      "O2 " + Math.round(state.oxygen) + "%",
      20,
      80
    );

    ctx.fillText(
      "FOOD " + Math.round(state.food) + "%",
      90,
      80
    );

    ctx.fillText(
      "PWR " + Math.round(state.energy) + "%",
      170,
      80
    );
  }

  // ==========================================
  // MENU BUTTONS
  // ==========================================

  $("#playBtn").addEventListener("click", () => {
    audio();
    reset(1);
  });

  $("#levelsBtn").addEventListener("click", () => {
    show("levelScreen");
  });

  $("#howBtn").addEventListener("click", () => {
    show("howScreen");
  });

  $$("[data-close]").forEach(button => {
    button.addEventListener("click", () => {
      show("menuScreen");
    });
  });

  $$(".level-card").forEach(button => {
    button.addEventListener("click", () => {
      audio();
      reset(Number(button.dataset.level));
    });
  });

  // ==========================================
  // ACTION BUTTONS
  // ==========================================

  $$(".action-btn").forEach(button => {
    button.addEventListener("click", () => {
      perform(button.dataset.action);
    });
  });

  // ==========================================
  // LEVEL 2 SWITCHES
  // ==========================================

  $$(".toggle").forEach(button => {
    button.addEventListener("click", () => {
      if (
        state.level !== 2 ||
        state.paused ||
        !state.running
      ) return;

      const key = button.dataset.switch;

      state.switches[key] =
        !state.switches[key];

      if (
        key === "lowpower" &&
        state.switches[key]
      ) {
        state.switchesUsed.lowpower = true;
      }

      button.classList.toggle(
        "on",
        state.switches[key]
      );

      renderMissionSteps();

      log(
        `${key.toUpperCase()} ${
          state.switches[key]
            ? "ONLINE"
            : "OFFLINE"
        }.`
      );

      tone(
        state.switches[key] ? 600 : 260,
        0.1
      );
    });
  });

  // ==========================================
  // PAUSE AND RESUME
  // ==========================================

  $("#pauseBtn").addEventListener(
    "click",
    togglePause
  );

  $("#resumeBtn").addEventListener(
    "click",
    resume
  );

  $("#restartPauseBtn").addEventListener(
    "click",
    () => reset(state.level)
  );

  $("#menuPauseBtn").addEventListener(
    "click",
    () => {
      clearInterval(state.interval);
      state.running = false;
      show("menuScreen");
    }
  );

  // ==========================================
  // RESULT SCREEN
  // ==========================================

  $("#nextBtn").addEventListener("click", () => {
    reset(Number($("#nextBtn").dataset.next));
  });

  $("#retryBtn").addEventListener("click", () => {
    reset(state.level);
  });

  $("#menuResultBtn").addEventListener("click", () => {
    show("menuScreen");
  });

  // ==========================================
  // SOUND CONTROL
  // ==========================================

  $("#soundBtn").addEventListener("click", () => {
    state.muted = !state.muted;

    $("#soundBtn").textContent =
      state.muted ? "♫̸" : "♫";

    toast(
      state.muted
        ? "AUDIO MUTED"
        : "AUDIO ENABLED"
    );

    if (!state.muted) {
      tone(600, 0.1);
    }
  });

  // ==========================================
  // KEYBOARD CONTROL
  // ==========================================

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      if (
        $("#gameScreen").classList.contains("active")
      ) {
        togglePause();
      } else if (
        $("#pauseScreen").classList.contains("active")
      ) {
        resume();
      }
    }
  });

  // ==========================================
  // ANIMATION LOOP
  // ==========================================

  function animate() {
    state.frame++;

    if (
      $("#gameScreen").classList.contains("active")
    ) {
      drawScene();
    }

    requestAnimationFrame(animate);
  }

  drawScene();
  animate();

})();
