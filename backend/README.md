# Backend

AWS Amplify-compatible backend boundary.

Planned areas:
- `amplify/` — Amplify backend resource definitions and configuration.
- `functions/` — small API and event handlers supported by the selected Amplify runtime.
- `services/` — application services and orchestration adapters.
- `data/` — persistence access layer and data models.

Keep handlers thin. Put deterministic, CPU-sensitive domain logic in the C engines where the runtime and packaging model support it. Never assume Amplify functions can run indefinitely or execute arbitrary customer binaries safely.
