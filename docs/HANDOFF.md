# Resume development

Continue on feature/initial-game-development and the existing [draft PR into dev](https://github.com/whil3true/game_a/pull/1). Origin/dev was caaa2f0 at the RC checkpoint. The packaged game is release/tideglass-rc1.zip. Its code and distribution were committed together at 108f0cc.

From the checkout run the following to verify a local checkpoint.

```sh
git fetch origin
git status -sb
git log -4 --oneline
git rev-list --left-right --count HEAD...origin/feature/initial-game-development
npm ci
npm test
npm run zip
npm run check
```

The two Git counts should match the intended local and remote state. For the RC, compare the rebuilt archive with the one in release/ and confirm the digest recorded in [QA](QA.md). Use npm run dev for a local server. Run npm run test:browser or npm run bench against the distribution using the browser setup in QA. Open the latest GitHub Actions run for the downloadable browser evidence. The starting chart used for the full input-driven QA campaign is 139018.

The remaining external release gates are owner integration and testing on physical Windows hardware. A merge to dev triggers the verified deployment. Keep work on the existing PR until the owner makes that decision.
