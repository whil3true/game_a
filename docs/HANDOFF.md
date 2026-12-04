# Resume development

Continue feature/initial-game-development and draft PR 1 into dev. The starting commit was caaa2f0. Run npm ci, npm test, npm run build and npm run check. npm run dev serves the built distribution; npm run zip packages it.

The release workflow verifies the extracted archive under /game_a/ and by opening index.html directly. It runs the campaign through browser input, captures both endings and samples 60 seconds of frame intervals. Review its evidence, address defects and update docs/QA.md. Only a verified dev build may deploy to Pages.
