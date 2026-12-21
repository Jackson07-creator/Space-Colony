# Space Colony — SC://287

A browser-based 2D space-colony survival simulation. Take command of an exploration outpost, balance essential resources, and keep the crew alive through two increasingly demanding missions.

## Run locally
1. Download or clone this repository.
2. Keep `index.html`, `style.css`, `polish.css`, `game.js`, and `enhancements.js` in the same folder.
3. Open `index.html` in a modern desktop or mobile browser.

No build step, package manager, or server is required. An internet connection is only needed to load optional Google Fonts; system-font fallbacks are provided.

## Missions
| Mission | Scenario | Challenge |
| --- | --- | --- |
| First Light | Guided colony startup | Learn to balance oxygen, food, energy, and crew condition. |
| Red Shift | Harsh environment | Manage tighter resource limits and environmental switches. |

## Core systems
- **Oxygen:** life-support reserve; critical shortages affect crew condition.
- **Food:** colony supply reserve, supported by the greenhouse system.
- **Energy:** powers colony operations and affects other systems when low.
- **Crew:** represents overall colony condition.
- **Command deck:** produce supplies, recharge, support crew, repair, or hold position.
- **Mission checklist:** tracks required actions and level-specific tasks.
- **Flight data:** cycle count, timer, score, morale, and command log.
- **2.5D canvas scene:** animated stars, planets, asteroids, ship lighting, and a colony horizon.

## Controls
- Use on-screen command buttons to perform colony operations.
- Use the mission selector to choose a level.
- Use pause and sound controls in the game header.
- Keyboard shortcuts: **P** to pause/resume, **M** to toggle sound, and **Escape** to pause/resume.

## Project structure
| File | Responsibility |
| --- | --- |
| `index.html` | Screens, HUD, mission controls, and accessible page structure. |
| `style.css` | Main visual theme and responsive layout. |
| `polish.css` | Additional responsive, accessibility, and interaction refinements. |
| `game.js` | Simulation rules, resource updates, scoring, audio, and canvas rendering. |
| `enhancements.js` | Browser-level quality-of-life behavior and accessibility helpers. |

## Browser support
Use a recent version of Chrome, Edge, Firefox, or Safari with JavaScript and Canvas 2D enabled. Best scores use browser local storage.

## Development notes
The project intentionally uses plain HTML, CSS, and JavaScript so it can be opened and studied without installing dependencies. When changing mission rules, test both levels from a fresh run and verify win, failure, pause, restart, and return-to-menu flows.


## Resource management loop
Every simulation cycle changes the colony's reserves. Use the command deck before a resource reaches a critical threshold:
- Restore oxygen before life support becomes unstable.
- Replenish food and use greenhouse support where available.
- Recharge energy to keep essential systems operational.
- Protect crew condition by avoiding prolonged shortages.



## Mission strategy
**First Light** is the onboarding mission. Learn how each command affects the resource balance before spending actions rapidly.

**Red Shift** has a tighter storage cap and faster resource drain. Switches are trade-offs: environmental protection and greenhouse support help some systems but consume energy. Low-power mode can extend reserves when used at the right moment.



## Architecture
The project is split into three main layers:
1. **Markup:** `index.html` defines menu, level selection, instructions, game HUD, pause, and results screens.
2. **Presentation:** `style.css` and `polish.css` define the visual system, responsive layout, feedback, and focus states.
3. **Simulation:** `game.js` owns mission state, resource calculations, player actions, scoring, sound, and Canvas drawing. `enhancements.js` adds optional browser and accessibility behavior without changing simulation rules.



## Manual test checklist
Before publishing a change, verify:
- [ ] Menu opens the level selector and instruction screen.
- [ ] Both missions can be started and restarted.
- [ ] Resource actions update the correct meters and command log.
- [ ] Mission switches can be toggled in the mission that supports them.
- [ ] Pause, resume, and return-to-menu controls work.
- [ ] Win and failure results show the correct summary.
- [ ] The layout remains usable at desktop and narrow mobile widths.



## Accessibility and local data
The interface includes visible keyboard focus styling, a reduced-motion option, accessible labels for the canvas and resource meters, and polite announcements for status notifications. The game does not require an account or send gameplay progress to a server. Best-score data is stored in the browser's local storage on the device where the game is played.



## Possible future improvements
- Add more missions with distinct environmental hazards.
- Add a colony upgrade tree and unlockable ship modules.
- Introduce save-and-resume support for unfinished missions.
- Add optional touch-first controls and additional sound settings.
- Expand automated checks for resource balancing and mission completion.

