# Architecture

## Runtime

The source uses small ES modules. Production assembly bundles them into a single classic script with relative resource paths. A static host and an extracted directory use the same files. No API, account, platform SDK or content server is required.

| Component | Responsibility |
| --- | --- |
| src/rules.js | Seeded tide tables, trajectories, targeting, echo order, equipment, endings and save validation. Accepted commands return short-lived animation and sound events. |
| src/main.js | Menu, handbook, accessible HTML controls, modal navigation, focus handling and writes after accepted actions. |
| src/chart.js | Fixed orthographic projection and matching hit tests. A static plate sits under a transparent animated canvas. Sorting by depth, local offsets and per-creature health handle occupied cells. |
| src/audio.js | Gesture-activated synthesis. Fading envelopes, a master gain and a compressor bound the mix. Score voices fade when the watch pauses. |
| src/storage.js | One versioned localStorage envelope for the expedition, statistics and settings. Invalid data yields a recoverable menu. |
| src/text.js | Corresponding English and Russian display strings, including rules, dynamic values, names and results. |

The RNG state is serialized alongside enemy IDs, tide index and relic choices. No simulation step reads real time. Rendering consumes elapsed time only for motion. Reduced motion repaints on changes. Blurring the window pauses the watch and suspends the audio context.

## Art and extension points

Run python3 tools/art.py to recreate the tracked raster artwork. The production build reads these files directly. The generator shades orthographic mesh faces, paints the sea and sky, and draws brass and enamel markings directly into raster buffers. The HTML, CSS and browser code load no icon fonts or remote resources.

Add a creature through its rules entry, fleet code, bilingual name, sprite and trajectory coverage. Add a relic through the pool, rule hook, icon, both descriptions and interaction tests. Rules and endings are independent of any potential platform SDK. A future host adapter can observe committed progress and supply its own persistence or account integration.
