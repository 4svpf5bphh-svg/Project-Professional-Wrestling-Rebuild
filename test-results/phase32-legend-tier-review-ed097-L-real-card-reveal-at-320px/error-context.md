# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: phase32-legend-tier-review.spec.ts >> Phase 32 IMMORTAL real-card reveal at 320px
- Location: tests/browser/phase32-legend-tier-review.spec.ts:21:3

# Error details

```
Error: browserContext.newPage: Executable doesn't exist at /opt/pw-browsers/ffmpeg-1013/ffmpeg-linux
╔═════════════════════════════════════════════════════════════════╗
║ Video rendering requires ffmpeg binary.                         ║
║ Downloading it will not affect any of the system-wide settings. ║
║ Please run the following command:                               ║
║                                                                 ║
║     npx playwright install ffmpeg                               ║
║                                                                 ║
║ <3 Playwright Team                                              ║
╚═════════════════════════════════════════════════════════════════╝
```