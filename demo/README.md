# Demo video

Makes the walkthrough video from the live site. Separate from the app: its own `package.json`, nothing here ships.

1. `npm install` (Remotion, Playwright; uses your installed Chrome) and `npx playwright install ffmpeg`
2. Put an ElevenLabs key with Text to Speech permission in `~/.config/elevenlabs/key` (never in the repo).
3. `npm run voice`: `narration.md` to `public/<scene>.wav` and `public/narration.json` (voice Sarah, per-sentence timing for captions).
4. `npm run record`: drives the live site in one take, each scene's actions timed to its narration. Writes `public/recording.webm` and `public/scenes.json`.
5. `npm run render`: Remotion composes title card, scenes, voice, captions and closing card into `out/my-chi-week-demo.mp4` (1920×1080).

`npm run all` runs all three. Edit words in `narration.md`, actions in `record.cjs`, look in `src/Root.tsx`.
The recording uses the real CHI 2026 programme on the deployed app; nothing is mocked.
Generated files (`public/*.wav|webm|json`, `out/`) are gitignored.
