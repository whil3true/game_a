# Tideglass · Приливное стекло

A turn-based roguelite about keeping a lighthouse alive. Aim along eight bearings, leave an echo for the next turn and salvage new lenses between tides. Four watches lead to the Crown of the Deep.

![The Crown and its escort approach the lighthouse on the tidal instrument](docs/images/crownwater.webp)

## Играть

Скачайте архив, полностью распакуйте его и откройте index.html в настольном Chrome или Edge. В главном меню можно выбрать русский или английский язык. Последний ход и найденные реликвии сохраняются в браузере на этом устройстве. [Скачать Tideglass RC 1](release/tideglass-rc1.zip?raw=1)

## Play

Extract the complete release ZIP and open index.html in a desktop Chromium browser, or serve its contents from a static web host. Choose a bearing with the mouse or the number keys. Defend the tower for three watches, then disperse the Crown on watch IV. After an ending you can replay the same chart or sail on a new one. [Download Tideglass RC 1](release/tideglass-rc1.zip?raw=1)

| Input | Action |
| --- | --- |
| Click a sector, creature or bearing button, or press 1–8 | Send the beam and leave an echo |
| W | Wind the lens and keep the previous echo |
| Space | Ring the bell for 3 charge |
| H | Open the keeper’s handbook |
| Esc | Pause or close the current panel |

## Build and verification

Use Node.js 24 and Python 3 for the archive. From the repository directory run the following commands.

```sh
npm ci
npm test
npm run build
npm run check
npm run dev
```

Open the local address printed by the server, or append /game_a/ to exercise the Pages path. npm run zip creates artifacts/tideglass-rc1.zip. No art-generation tools are needed to build or play. To run the scripted Chromium campaign or benchmark, see [Verification](docs/QA.md).

The release workflow verifies the archive on branch pushes and pull requests. A verified dev push or a manual run on dev can publish to the configured [GitHub Pages address](https://whil3true.github.io/game_a/).

The expedition rules, architecture and component notices are available in [Game design](docs/GAME_DESIGN.md), [Architecture](docs/ARCHITECTURE.md) and [Distribution notices](THIRD_PARTY_NOTICES.md).
