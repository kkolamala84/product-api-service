# Architecture notes

See README for the diagram and rationale. Short version:

- **Contract-first within one repo.** `src/openapi.js` + routes change
  together; generated client/tests are committed and drift-checked in CI, so
  reviewers see contract changes in the diff.
- **Ephemeral PR environments** beat shared staging for API tests:
  isolation, parallelism, reproducibility, no secrets needed for forks.
- **Two test layers:** generated contract smoke (every documented operation,
  auth enforcement, no 500s) + hand-written business tests (state
  transitions and error semantics). Generation gives breadth; humans give depth.
- **Publishing split:** Swagger (static) → GitHub Pages on merge; service
  (stateful) → Render/Docker. PR artifacts preview both without touching
  public surfaces.
- **Adhoc workflow** closes the loop on deployed environments by generating
  from the deployed spec, catching "deployed contract != repo contract".
