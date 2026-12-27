# REPLIXOR Project Access and Team Onboarding

REPLIXOR uses project-scoped access codes. A project owner or a member with the `manage_team` permission can generate a code without entering a teammate's email address.

## Flow
1. The project leader selects a project and role.
2. The leader selects individual permissions, expiry and maximum uses.
3. Supabase generates a high-entropy one-time-display code (prefix `RXJ-`).
4. The teammate opens **Join project**, signs in or creates a REPLIXOR account, and pastes the code.
5. Supabase validates the code, creates/activates the project membership and redirects the member to the assigned project.

## Security
- The raw code is shown only once. Only its SHA-256 hash is stored in `project_access_codes`.
- Role and permissions are stored server-side and cannot be altered by editing the code.
- Codes can expire, have a use limit, and be revoked by an administrator.
- Redemption is atomic and records an active project membership.
- Supabase Auth still provides the member's account identity and password. The project leader does not need the member's email to assign access.
- Service-role credentials are only used inside Supabase Edge Functions; never expose them in browser JavaScript or GitHub Pages.

## Permission keys
- `view_project`
- `upload_artifacts`
- `run_tests`
- `manage_environments`
- `view_evidence`
- `create_claims`
- `add_evidence`
- `record_verdict`
- `manage_team` (Project Lead only)
- `manage_project`

Project data access is additionally enforced by Row Level Security using active memberships and permission records.