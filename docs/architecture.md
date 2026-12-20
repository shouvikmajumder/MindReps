# Architecture

The current app is a React and TypeScript SPA built with Vite and Tailwind. Supabase Auth controls the session. Guests use /login and /signup. The protected `/dashboard` calls a single FastAPI worker. Supabase verifies the bearer token for every credential request. A SQL function checks the session still exists before returning the caller's user and session IDs. Only FastAPI calls OpenAI. Temporary keys live in worker memory and the API returns connection status only.

Study sets and document metadata live in Postgres. FastAPI forwards the verified learner token to PostgREST and private Supabase Storage. Database policies scope records and objects to their owner. A document UUID identifies an individual upload across retries. A failed or interrupted transfer can leave an incomplete record that the student can remove.

## Planned boundaries

- Private source files and immutable revisions anchor citations. Preserve page numbers and exact text spans. Link drills, attempts and progress by stable concept IDs.
- Use Python, FastAPI, Pydantic and LangGraph for the proposed study backend. Models extract, propose and evaluate. Deterministic functions validate citations, compute scores and schedule reviews. Commit progress once per submission.
- Test with authored history passages and mocked providers. Never require live secrets for CI. Symphony coordinates development separately from student workflows.
