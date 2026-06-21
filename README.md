# MTG Mini — 5 Colour Decks vs Bot

Simple browser-based implementation of a Magic: The Gathering mini-game with five 40-card color decks and a basic bot.


How to run:
1. Open `index.html` in a browser.

Card art (optional):
- Place card art images under `cards/<color>/` inside the project folder. Example:
	- `cards/white/creature.jpg`
	- `cards/white/land.jpg`
	- `cards/white/spell.jpg`
- Filenames used by the prototype are `creature.jpg`, `land.jpg`, and `spell.jpg`. If images are missing, a colored label fallback is shown.

Notes:
- This is an initial prototype: simple deck representation, simple bot heuristics, and basic UI.
- Next steps: implement full game rules, card types, mana, and stronger AI.
# Survival Block Sandbox

A much-improved browser-based survival sandbox built with HTML, CSS, and JavaScript using Three.js.

## Features

- Voxel world with terrain height variation, grass, stone, dirt, sand, water, trees, and leaves
- First-person controller with smooth movement and jumping
- Block mining and placement with left and right mouse buttons
- Inventory hotbar with 9 slots and dynamic selection
- Health and hunger HUD bars with live updates
- Block highlight preview at the cursor
- Soft day/night lighting with moving sun
- Responsive UI and modern HUD styling

## How to Play

1. Open `index.html` in a WebGL-capable browser
2. Click the canvas to lock the mouse pointer
3. Use WASD to move
4. Use the mouse to look around
5. Left-click to mine blocks
6. Right-click to place the currently selected block
7. Press 1-9 to change the selected inventory slot
8. Press Space to jump

## Controls

- **WASD**: Move
- **Mouse**: Look around
- **Left Click**: Mine block
- **Right Click**: Place block
- **Space**: Jump
- **1-9**: Select inventory slot
- **Click Canvas**: Lock pointer

## Notes

- The game runs entirely in the browser, no server needed.
- For best results, open `index.html` using a local server if your browser restricts file access.
- If the page doesn't respond, click the game canvas to regain pointer lock.

## Browser Compatibility

Works best in modern browsers with WebGL support, such as Chrome, Firefox, and Edge.

## Future Upgrades

- More block textures and item icons
- Better physics and collision handling
- Crafting and survival recipes
- More environmental variety and caves
- Save/load progress and multiplayer features
