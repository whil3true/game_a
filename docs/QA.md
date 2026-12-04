# Tideglass 1.0.0-rc.1 verification

## Distribution

The tested game and archive were committed at 108f0cc. The release ZIP has 27 entries, occupies 685,372 bytes and expands to 732,659 bytes. It contains 21 PNG/WebP assets and a 53,933-byte JavaScript bundle. A clean checkout built the same ZIP byte for byte. The copy downloaded from the repository and the GitHub Actions artifact have the same SHA-256 digest. The image generator also reproduced all 21 tracked assets in a clean checkout with Pillow 13.0.0 and NumPy 2.3.5. [Verified workflow](https://github.com/whil3true/game_a/actions/runs/47427777485) · [Tested ZIP](https://raw.githubusercontent.com/whil3true/game_a/108f0cc8e6e74914fe1a83e63338e4045af533c9/release/tideglass-rc1.zip)

```text
99c71056dbe9cd4294e847330b6cd0c2b84a009dfe574120b244687642a8faa4
```

## Rules and balance

Eleven automated tests cover deterministic generation, input rejection, nearest-target selection, echo ordering, tide trajectories and breaches, relic combinations, caps, repairs, both endings and save recovery. A state validation loop checks 96 complete seeded expeditions with serialization. An additional simulation ran three policies on each of 200 charts.

| Policy | Wins / 200 | Mean turns | Mean remaining integrity |
| --- | ---: | ---: | ---: |
| Compare the immediate result of each action | 200 | 47.91 | 6.43 |
| Same policy with a random bearing every fourth action | 172 | 53.58 | 4.27 |
| Wind the lens every turn | 0 | 10.00 | 0.00 |

These comparisons measure the scripted policies. Player difficulty and commercial appeal have not been measured in an external playtest.

## Browser and visuals

Headless Chrome 158.0.8127.88 on Ubuntu 24.04 played the actual extracted archive from the /game_a/ path and again through a local index.html. Both runs completed the campaign by ordinary mouse and keyboard input, reached victory, replayed an identical chart, lost and restarted. Each exercised both languages, volume, mute, reduced motion, actual pointer hit testing, all three commands, refusal to spend missing charge, modal navigation, pause on focus loss, settings persistence, saved turns, saved salvage choices and corrupt-save recovery. Each normal run recorded 24 distinct resource URLs and zero console errors. Separate negative tests confirmed usable behavior without storage or sound and recovery messages for missing Canvas 2D, a missing creature image and a missing game script. [Browser evidence](https://github.com/whil3true/game_a/actions/runs/47427777485/artifacts/15892330602)

Layout assertions covered 1024×768, 1280×720 and 1920×1080. The visual pass used actual 1366×768 menus, dial, Crown, pause, salvage, victory, defeat and a 1024×768 board. An independent reviewer identified weak selection feedback, a crowded Russian bell description, indistinct Crown health and an uneven pause menu. The revised captures show the selected wedge and target rings, a named boss meter, reflowed controls and a clear primary pause action. A final frame sequence shows the struck cell brighten and fade. The victory panel shows separate choices for a new expedition, chart replay and the main menu. No major visual defect remained in the reviewed states. [Gameplay capture](images/crownwater.webp)

The browser audio probe sampled the actual mixed instrument at 44,100 Hz while winding and ringing. The hosted sample had a peak of 0.0956 on the normalized amplitude scale and an RMS of 0.0209. Muting produced a measured peak of zero. One audio context was created and it suspended on focus loss. Subjective listening on physical speakers remains unverified.

## Frame pacing

The benchmark at 1920×1080 and device scale 1 issued 75 actions across representative watches, including up to seven simultaneous creatures. It collected 3,600 frame intervals over 60.01 seconds. The diagnostic renderer reported ANGLE with SwiftShader. Renderer identification occurs after the timing window.

| Measurement | Result |
| --- | ---: |
| Mean frame rate | 59.99 FPS |
| Mean frame interval | 16.67 ms |
| 95th / 99th percentile | 16.7 / 16.8 ms |
| Longest interval | 33.3 ms |
| Intervals longer than 50 ms | 0 |
| JS heap at start / end | 4,064,520 / 3,762,646 bytes |
| Local navigation load event | 17.2 ms |

These are browser frame intervals on the hosted runner. GPU execution time, physical Windows 10/11 performance and WAN load time remain unmeasured.

## Reproduce

From the checkout run npm ci, npm test, npm run build and npm run check. npm run balance reproduces the policy table. Use CHROMIUM_PATH to select a local Chrome or Edge executable. Alternatively install Playwright's matching browser with npx playwright-core install chromium. npm run test:browser and npm run bench use the extracted-style distribution in dist/ by default. To verify HTTP delivery, run npm run dev and set QA_URL to the served address ending in /game_a/ for the two browser commands. Evidence goes into artifacts/qa/.

For PowerShell on a physical Windows PC, use the installed browser's actual path.

```powershell
$env:CHROMIUM_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
npm run test:browser
npm run bench
```

The feature push and draft PR verification passed. Feature deployment was skipped by design. GitHub Pages was configured to use Actions and had no deployments at the checkpoint. Deployment is gated on a successful build from dev. [Draft PR](https://github.com/whil3true/game_a/pull/1) · [PR verification](https://github.com/whil3true/game_a/actions/runs/47427790587)
