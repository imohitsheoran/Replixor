# C Investigation Engines

Core logic is implemented in small, independently testable C modules.

Planned engines:
- `binary-intelligence/` — bounded binary-format inspection and factual observations.
- `crash-analysis/` — crash signature extraction and cautious classification.
- `root-cause/` — evidence-backed hypothesis generation; no unsupported certainty.
- `evidence-verifier/` — independent validation of evidence integrity and claims.

Engineering rules:
- Validate all inputs and lengths before access.
- Define memory ownership and resource ceilings.
- Prefer streaming and incremental processing where useful.
- Avoid unnecessary allocations, copies and dependencies.
- Benchmark before claiming an optimization.
- Keep parser observations separate from interpretation and verdicts.
