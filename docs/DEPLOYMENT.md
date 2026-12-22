# Deployment

Nothing has been deployed publicly yet. CI builds and starts both containers. The Render and Vercel files have not been tried on those services.

## API on Render (free)
1. Create a Blueprint from this repository. Render reads [render.yaml](../render.yaml).
2. Set `CORS_ORIGINS` to the web address, for example `https://your-site.vercel.app`.
3. Copy the generated `REVIEWER_PASSCODE` from the dashboard.

**Free plan limits:**
- It [sleeps after 15 idle minutes](https://render.com/docs/free) and takes about a minute to wake.
- Files are lost on every restart, so **records do not survive**. Use it for demos only. `SEED_DEMO=true` refills an empty server with labelled example records.
- It has [512 MB of memory](https://render.com/pricing). Do not run local speech recognition there. We have not measured the engine's memory use on Render.

**Before a demo**, open `/health` a minute early. A free uptime monitor calling it every 10 minutes also keeps it awake. One service running all month fits within the 750 free hours.

## Web on Vercel or Cloudflare Pages
- Root directory `apps/web`, build command `npm run build`, output `dist`.
- Set `VITE_API_URL` to the API address before building.

## Your own server
`docker compose up --build` runs everything on port 8080 and keeps records in a volume. Microphones need HTTPS, so put a TLS proxy in front for phones. An Oracle Always Free machine should also work, but we have not tried it.

## Hugging Face Spaces
Not used. Docker Spaces now [need a paid plan](https://huggingface.co/docs/hub/spaces-overview).

## Real speech recognition
- **Local:** `pip install -e ".[asr]"` and `ASR_PROVIDER=faster_whisper`. The `small` model is a [484 MB download](https://huggingface.co/Systran/faster-whisper-small/tree/main) when the server first starts. A sentence took 1 to 2 seconds on a 24-core PC.
- **Hindi:** the `small` model misheard most Hinglish in our test. `WHISPER_MODEL_HI` sets a second model for Hindi and Hinglish. We have not tested one yet.
- **Hosted:** `ASR_PROVIDER=sarvam` and `SARVAM_API_KEY`. Audio then leaves your server.

## Settings
See [.env.example](../.env.example). Always set `REVIEWER_PASSCODE` on a public server, and leave `SEED_DEMO` off for real work.
