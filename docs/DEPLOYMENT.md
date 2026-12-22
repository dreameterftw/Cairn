# Deployment

The demo runs at https://cairn-virid-phi.vercel.app (Vercel), with its API at https://cairn-api-pfe0.onrender.com (Render). CI also builds and starts both containers.

## API on Render (free)
1. Create a Blueprint from this repository. Render reads [render.yaml](../render.yaml).
2. Copy the generated `REVIEWER_PASSCODE` from the dashboard.

**Free plan limits:**
- It [sleeps after 15 idle minutes](https://render.com/docs/free) and takes about a minute to wake.
- Files are lost on every restart, so **records do not survive**. Use it for demos only. `SEED_DEMO=true` refills an empty server with labelled example records.
- It has [512 MB of memory](https://render.com/pricing). Do not run local speech recognition there. We have not measured the engine's memory use on Render.

**Before a demo**, open `/health` a minute early. A free uptime monitor calling it every 10 minutes also keeps it awake. One service running all month fits within the 750 free hours.

## Web on Vercel or Cloudflare Pages
From `apps/web`, run `vercel deploy --prod`. [vercel.json](../apps/web/vercel.json) sends `/api` calls to Render, so the browser sees one address and no CORS setting is needed. **For your own copy, change the Render address in that file.**

Pushing to GitHub does not update the website. Run the command again.

On Cloudflare Pages, set `VITE_API_URL` to the API address before building, and `CORS_ORIGINS` on the API to the web address. We have not tried this.

**Check a live site** with `LIVE_URL=https://your-site npx playwright test -g "renders without|stress conditions|completes a record"`. This creates a few records. Reviewer tests cannot run against a server with a passcode.

## Your own server
`docker compose up --build` runs everything on port 8080 and keeps records in a volume. Microphones need HTTPS, so put a TLS proxy in front for phones. An Oracle Always Free machine should also work, but we have not tried it.

## Hugging Face Spaces
Not used. Docker Spaces now [need a paid plan](https://huggingface.co/docs/hub/spaces-overview).

## Real speech recognition
- **Local:** `pip install -e ".[asr]"` and `ASR_PROVIDER=faster_whisper`. The `small` model is a [484 MB download](https://huggingface.co/Systran/faster-whisper-small/tree/main) when the server first starts. A sentence took 1 to 2 seconds on a 24-core PC.
- **Hindi:** set `WHISPER_MODEL_HI=collabora/faster-whisper-small-hindi` (another 487 MB, CC BY 4.0). In our small test it raised Hinglish from 1 to 8 of 10 values correct.
- **Hosted:** `ASR_PROVIDER=sarvam` and `SARVAM_API_KEY`. Audio then leaves your server.

## Settings
See [.env.example](../.env.example). Always set `REVIEWER_PASSCODE` on a public server, and leave `SEED_DEMO` off for real work.
