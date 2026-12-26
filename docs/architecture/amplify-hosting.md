# AWS Amplify hosting baseline

## Current implementation

- The repository root contains `amplify.yml`.
- Amplify Hosting publishes the static site from `frontend/`.
- The frontend uses plain HTML, CSS and JavaScript. No package manager or frontend framework is required.
- The current interface is a prototype shell. Its investigation action intentionally explains that backend setup is pending.

## Connect the repository

1. Open AWS Amplify in the AWS console.
2. Choose **Deploy an app** and connect the GitHub provider.
3. Select `imohitsheoran/Replixor` and the `main` branch.
4. Confirm the detected build specification uses the repository-root `amplify.yml`.
5. Review the build output and deploy. Do not add secrets to repository files.

This repository change does not connect an AWS account or create an Amplify app. Those actions require access and authorization in the user's AWS account.

## Backend boundary

The initial hosting milestone is static only. Authentication, company tenancy, project records, uploads and investigation APIs are not yet implemented. Add them as a separate backend milestone after selecting and validating the Amplify backend generation and runtime.

C engines must not execute untrusted customer binaries inside a normal request handler. Binary execution requires a separately designed isolation boundary, strict resource ceilings, and evidence-store separation. Until that boundary is implemented and tested, the UI must not imply that binary execution is available.

## Deployment checks

- Confirm the Amplify build succeeds.
- Confirm the deployed page loads on desktop and mobile.
- Confirm the browser console has no missing asset errors.
- Confirm the application does not expose credentials or pretend that backend features are active.
