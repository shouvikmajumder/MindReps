# Architecture

The current app is a React and TypeScript SPA built with Vite and Tailwind. Supabase Auth controls the session. Guests use /login and /signup. The protected /dashboard mounts a memory-only OpenAI connection preview per user. There is no live OpenAI integration or application backend yet.

## Planned boundaries

- A server verifies Supabase identity on each request and owns OpenAI calls. Store persistent credentials encrypted per user, with encryption keys separate from the database. Return status only. Support replacement and deletion.
- Private source files and immutable revisions anchor citations. Preserve page numbers and exact text spans. Link drills, attempts and progress by stable concept IDs.
- Use Python, FastAPI, Pydantic and LangGraph for the proposed study backend. Models extract, propose and evaluate. Deterministic functions validate citations, compute scores and schedule reviews. Commit progress once per submission.
- Test with authored history passages and mocked providers. Never require live secrets for CI. Symphony coordinates development separately from student workflows.
