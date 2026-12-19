# MindReps

MindReps is a planned AI study app that turns history chapters and notes into short practice sessions. Students will upload a PDF or paste text to get a study map of key people, events, and ideas.

Students will answer questions in their own words, get feedback linked to the original text, and revisit concepts they struggled with in later sessions.

## Run locally

MindReps supports email signup, sign-in, session restoration, and sign-out. The dashboard includes an OpenAI connection preview.

1. Install Node.js 22.12+ and run `npm ci`.
2. Copy `.env.example` to `.env.local`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from your Supabase project. Vite exposes these values to the browser. Never use a secret or service role key here.
3. In Supabase Auth, enable email signup and email confirmation. Set the minimum password length to 8. For local development, set the site URL to `http://127.0.0.1:5173` and add `http://127.0.0.1:5173/login` to the allowed redirect URLs.
4. Run `npm run dev -- --host 127.0.0.1` and open [MindReps](http://127.0.0.1:5173/login). Restart Vite after changing environment variables.

Without project settings, you can preview the forms. Submitting them displays a configuration error.

## Preview the OpenAI connection

Sign in, choose **Use sample key**, then **Connect OpenAI**. Use **Disconnect** to reset the preview. Choose **Try a temporary error** to test the retry flow. Other input is rejected.

Use only the supplied samples. The preview runs locally without sending or saving keys. Refreshing the page or signing out clears the simulated connection. No OpenAI credentials are needed in your environment.

## Verify authentication

Run `npm test` for mocked authentication tests and `npm run build` for type checking and a production build.

For a live check, create an account, follow the confirmation email, and refresh the dashboard. Sign out and visit `/dashboard` directly to verify that it redirects to sign-in. Sign in again with the confirmed account.

When deploying, configure the production site and login redirect URLs in Supabase and serve `index.html` for client routes, including `/login`, `/signup`, and `/dashboard`.

## Engineering workflow

See [product scope](docs/product.md), [architecture](docs/architecture.md), [agent instructions](AGENTS.md) and the [Symphony operator guide](docs/symphony.md).
