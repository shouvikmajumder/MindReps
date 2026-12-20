# MindReps

MindReps is a planned AI study app that turns history chapters and notes into short practice sessions. Students will upload a PDF or paste text to get a study map of key people, events, and ideas.

Students will answer questions in their own words, get feedback linked to the original text, and revisit concepts they struggled with in later sessions.

## Run locally

MindReps supports email signup, sign-in, session restoration, and sign-out. The dashboard connects to OpenAI through FastAPI for the current login.

1. Use Node.js 22.12+ (with nvm, run `nvm install` in this directory) and run `npm ci`.
2. If these settings are missing, use `.env.example` as a template for `.env.local`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from your Supabase project. Vite exposes these values to the browser. Never use a secret or service role key here.
3. In Supabase Auth, enable email signup and email confirmation. Set the minimum password length to 8. For local development, set the site URL to `http://localhost:5173` and add `http://localhost:5173/login` to the allowed redirect URLs.
4. Complete the Python setup below, then run `npm run dev` and open [MindReps](http://localhost:5173/login). Restart Vite after changing environment variables.

Without project settings, you can preview the forms. Submitting them displays a configuration error.

## Python setup and local servers

Use Python 3.12 and a single worker. From the project root run

```sh
python3 -m venv backend/.venv
source backend/.venv/bin/activate
python -m pip install -r backend/requirements.txt
python -m pytest backend
```

Run `npm run dev` from the project root to start both servers. Ctrl+C stops
both. Stop existing development servers first. Ports 5173 and 8000 are fixed
so browser redirects and the API proxy keep working. For separate terminals,
use `npm run dev:frontend` and `npm run dev:backend`.

The local launcher passes the two public Vite settings to Python as
`SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. No service role is needed.
For a standalone backend, set those two variables in its shell and run
`uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000`.
Tests and `GET http://127.0.0.1:8000/health` work without credentials.
Health only checks the process. With an existing login, check the dashboard
network responses for `GET /api/v1/openai` and `GET /api/v1/study-sets`.
A 200 from both verifies session lookup and library reads. It cannot prove
storage access. A maintainer can confirm the private bucket and policies
in Supabase without uploading files. A 401 requires a valid login. For a
503 check the backend terminal for a session migration or connectivity warning.

To test local startup, shutdown, and port conflicts, stop both servers
and run `node scripts/check-dev.mjs` from the project root.

A maintainer must review and apply both migrations in `supabase/migrations` first.
The first verifies active sessions. The second creates the private library.
Vite proxies `/api` to port 8000. In production use same-origin HTTPS, limit
request size and rate, and disable logging of headers and request bodies.

## Connect OpenAI

Enter a personal OpenAI API key with permission to list models. The backend
checks that endpoint without generating content. This does not establish
billing availability or access to any particular model. Replacement requires
successful verification. Disconnect removes the stored credential without
revoking it at OpenAI.

Keys stay in one process, indexed by user and login. Refreshing the browser
can restore status. Restarting the backend discards all keys. Multiple workers
or replicas would have inconsistent state. Keys expire after one idle hour
or eight hours total. Status checks do not count as activity. Until study
actions are implemented the idle timer runs from connection or replacement.
The backend enforces expiry on access and sweeps every minute. Logout tries
to disconnect first. If cleanup fails the key can remain in memory until
expiration, but the revoked Supabase login cannot retrieve it.

## Verify authentication

Run `npm test` for mocked authentication tests and `npm run build` for type checking and a production build.

For a live check, create an account, follow the confirmation email, and refresh the dashboard. Sign out and visit `/dashboard` directly to verify that it redirects to sign-in. Sign in again with the confirmed account.

When deploying, configure the production site and login redirect URLs in Supabase and serve `index.html` for client routes, including `/login`, `/signup`, and `/dashboard`.

## Engineering workflow

See [product scope](docs/product.md), [architecture](docs/architecture.md), [agent instructions](AGENTS.md) and the [Symphony operator guide](docs/symphony.md).

## Private study sets

A maintainer applies both Supabase migrations in order. The second creates
the private `study-materials` bucket, ownership policies, study sets and
document records. Check that the project's Storage limit allows 25 MB files
and the reverse proxy accepts multipart requests up to 26 MB. Keep request
limits and rate limiting enabled on the proxy. No service-role key is used.

On the dashboard, name a set, select files, optionally describe the desired
coverage and choose **Create study set**. A set accepts 10 files and 100 MB
total, with a maximum of 25 MB each. Supported formats are unencrypted PDF,
DOCX, PPTX and UTF-8 TXT. Validation checks basic structure only. Treat
downloads as untrusted. Files and coverage are saved privately without
requiring an OpenAI connection. AI extraction is a future step.

Select a saved set to edit it. Select a saved filename to download it.
Removing a saved file takes effect immediately after confirmation. Uploads
run one at a time. After an interruption, choose **Save changes** to retry
remaining files. If you left the page, reopen the saved set, remove any
incomplete entries, and reselect those files from your device.
