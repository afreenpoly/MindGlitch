# MindGlitch release handoff

The source of truth is [afreenpoly/MindGlitch](https://github.com/afreenpoly/MindGlitch) on `main`. The standalone web game and Android preview use the same static source. Render deployment is a separate step reserved for the connected release account.

## Prompt for the release account

> Deploy afreenpoly/MindGlitch from main to Render as a Static Site. Read README.md, HANDOFF.md and render.yaml first. Run the tests. Reuse an existing matching Render service if one exists. Use the existing dist directory and the blueprint settings. Keep auto-deploy off. Do not create paid resources or add a backend. Verify the live HTTPS site on desktop and mobile, then return its URL, deployed commit and any failed checks.

## Deployment settings

| Setting | Value |
| --- | --- |
| Service | Static Site |
| Branch | `main` |
| Root directory | Repository root |
| Runtime for tests | Node.js 22 or later |
| Build command | `node --test tests/*.test.cjs` |
| Publish directory | `dist` |
| Secrets, databases and start command | None |
| Automatic deployment | Off until the owner opts in |

The game is buildless. If a static host does not provide Node for the test command, run the tests in CI first and use `echo ready` as the static build command. Serve the unmodified files in `dist` only. The service worker and manifest use relative URLs. When adding or renaming assets, update the asset list and bump the cache version in `dist/worker.js`.

## Acceptance checklist

1. Open the HTTPS URL in a fresh browser profile. Verify both fonts, the logo, game controls, manifest and service worker load. History should be empty.
2. On Easy, choose Blue for the initial Black example. Practice leaves the score at zero. Start a round and test clicking, number keys, leaving the tab and resuming.
3. On Medium, check the cat crosses in front of the letters and the background shifts between two colors that differ from the ink. Still mode should stop motion and keep the background neutral. Check that all five targets stay fixed. Verify the mute button and reduced-motion preference.
4. On Difficult, inspect the guide and verify both prompts appear together. Check all 16 keys remain available for every slot. Select the second slot first, revise it, then fill the first. Check that both score together. Test typed names and digits, then rotate a phone and verify all buttons are reachable.
5. Play Zen beyond one minute. In Difficult, check the automatic flip after 3.5 seconds and early **Show cards**. Verify the 15-second ticking countdown, pause, mute and timeout scoring. Perfect sets start the next memorization immediately. Mistakes and timeouts should keep the solutions visible until **Next set**. Check that sets 1, 4 and 7 show two, three and four parts together respectively. Finish a session, check Play again stays in Zen at set 1 and confirm timed and Zen results appear under separate filters.
6. Complete two sessions of the same mode. Check the dashed averages, individual answers and History after reloading. Confirm cancelling a history clear preserves data.
7. Once the service worker has installed, reload offline and check play. Check home-screen installation on iOS and Android separately. Each origin and app installation has independent history.
8. The Android workflow builds previews on relevant main pushes. Pushing a version tag matching `v*-preview*` also publishes the tested APK and SHA-256 file as a GitHub prerelease after the Android 15 smoke test passes. Use a new version code and tag for each preview. For stable updates, set up private release signing. Never commit the signing key.

If a deployment regresses, redeploy the last verified commit and verify the worker refreshes. Avoid asking players to clear site data unless they accept losing their local history.
