# Local Bingo App (3x5)

This app runs locally on your computer, uses sound files from `sounds/1.wav` to `sounds/90.wav`, and can generate printable bingo cards as a PDF.

## Quick Start

1. Install Node.js (if not installed):
   - https://nodejs.org
2. Open Terminal in this folder.
3. Run:

   ```bash
   npm start
   ```

4. Open your browser on this machine at:

   ```
   http://localhost:8080
   ```

   To access the app from other devices on your local network (phone, tablet, TV), use your computer's LAN IP:

   ```
   http://<your-computer-ip>:8080
   ```

   After starting the server (`npm start`) the process logs the LAN URLs. Alternatively find your IP on macOS with:

   ```bash
   ipconfig getifaddr en0   # Wi‑Fi
   ipconfig getifaddr en1   # Wired
   ```

## What It Includes

- Live caller for numbers 1-90
- Preloaded sound playback for each called number
- Called number board and history
- Dedicated TV player page with current number, called list, and live sound
- Admin-player session pairing with shareable player link
- TV fullscreen mode with auto-hide header after 5 seconds
- 3 columns x 5 rows card generator
- PDF export with multiple cards per page (4 or 6)

## TV Player Screen

1. Start the app with `npm start`
2. Open caller page on laptop: `http://127.0.0.1:8080`
3. Use **Copy Player Link** in admin page and open that link on the TV
4. On TV page, click **Enable TV Audio** once
5. Optional: click **Fullscreen Mode** on TV page (header auto-hides after 5 seconds)
6. Use admin page to control game; TV updates live with current and called numbers

## Admin Pairing

- Admin page is the control center for the game.
- Session Code in admin determines which player screen is paired.
- Click **New Session** to generate a fresh code and isolate a new game room.
- If needed, TV can manually join a code with the **Session** field and **Connect** button.

## Typical Flow

1. Click Generate Cards
2. Click Export PDF (or use Generate + Export)
3. Click New Game
4. Use Draw Next Number manually, or press Auto Run for timed calling
5. Optional: type Manual seconds to use a custom Auto Run interval
6. Press Pause any time to stop Auto Run

## Troubleshooting

- If sounds do not play:
  - Click Draw Next Number once (browser audio often needs user click first)
  - Confirm audio files exist in `sounds/` and are named `1.wav` to `90.wav`
- If page does not open:
   - Verify server output shows accessible URLs, for example: `Accessible at http://192.168.1.42:8080`
  - Ensure port 8080 is not blocked by another app
- To stop the server:
  - Press `Ctrl + C` in Terminal
