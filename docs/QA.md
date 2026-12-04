# Release verification

The first verified archive passed the complete browser campaign twice, under the nested Pages path and as an extracted file. Chrome 158.0.8127.88 on Ubuntu ran on a GitHub-hosted runner. Across the two launch modes the suite exercised selection by mouse and keyboard, all three commands, focus loss, pause, recovery of the same turn and salvage offers, two languages, settings, victory, defeat and restart. Layout checks covered 1024×768, 1280×720 and 1920×1080 with additional captures at 1366×768. No browser console errors were observed. [Verification run](https://github.com/whil3true/game_a/actions/runs/47381175593)

Eleven local tests cover seeded generation, sequencing, incoming paths, end conditions, interacting relics, both resource caps, invalid actions and save recovery. A one-action lookahead won 200 of 200 seeded campaigns. The same strategy with a misfire opportunity every fourth action won 172. Winding alone lost all 200. This is a deterministic comparison of policies.

A second visual review of actual browser captures found the selected wedge, Crown health display, compact Russian controls and pause hierarchy legible. Five frames show the beam, its impact and fade. A more pronounced impact ring has since been added. The final validation also samples the audio output, checks fallback screens and measures frame pacing without initializing a diagnostic graphics context during the trace.

A physical Windows machine, a hardware GPU, subjective loudspeaker playback and deployment of the owner's dev branch are outside the completed checks.
