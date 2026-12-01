# Kindlebog

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/competitions/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/unaykuhy/kindlebog/rank.svg)](https://make.fun/competitions/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/unaykuhy/kindlebog/reward.svg)](https://make.fun/competitions/best-survival-game-20261130-2200)

A small, deterministic top-down survival slice set in a peat bog. Gather peat, choose between a flare and sod-wall defense, eat bog berries, and outlast one wraith-filled night.

## Controls

- **WASD**: move
- **Left click**: gather a nearby peat outcrop or berry bush
- **C**: craft one sod wall for three peat
- **Right click**: place a crafted sod wall nearby
- **2**: eat a berry and restore hunger
- **F**: spend one peat to light the flare for eight seconds
- **R**: restart

Run the local static server with `node serve.ts`, then open `http://127.0.0.1:8080`. No third-party assets or network calls are used.

## Reproducible screenshots and package

Run `node tools/capture-shots.mjs` to serve the game with `serve.ts` and capture the four seeded scenes with one headless Chrome. The tool waits for `window.__shotReady`, checks errors and external requests, and saves unedited 1280×800 JPEG frames. Set `CHROME_BIN` to a local Chrome headless-shell executable when needed.

Run `MAKEFUN_OUTPUT_DIR=out node main.ts` to copy the game and screenshots and generate the canonical make.fun dossier. No build dependency or internet access is required. The unmodified MIT kit vendor is in `vendor/`; the game artwork is drawn by its own canvas renderer.
