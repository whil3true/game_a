# Tideglass development

Start from the current origin/dev. Continue existing work on feature/initial-game-development and its draft PR into dev. Keep main and dev under owner control. Preserve local changes and use ordinary fast-forward pushes.

Keep simulation independent of the DOM, wall clock, language and sound. Seed all encounter and salvage choices. Put player-facing text in both languages. Save after each accepted turn or salvage choice.

Ship static, relative-path assets. Art must be original raster artwork or procedural geometry. Ship provenance and all required notices with the build. Do not introduce vector assets, external services or runtime CDN requests.

Read docs/HANDOFF.md and docs/QA.md before resuming. Verify the current checkout and run the documented checks. Update the checkpoint when a feature or verification stage finishes.
