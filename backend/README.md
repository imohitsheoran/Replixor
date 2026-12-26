# REPLIXOR backend — AWS Amplify

This directory contains the AWS Amplify Gen 2 backend definition.

## Included foundation

- Email-based user authentication through Amplify Auth.
- Amplify Data schema for companies, memberships, projects, investigations,
  evidence records, claims and agent tasks.
- User-pool authorization as the default data authorization mode.
- Owner-protected records as a safe initial access boundary.

## Important tenant-isolation boundary

The initial schema is owner-protected. It does **not** yet implement secure
company-wide collaboration between multiple employees. Do not change these
models to public or unauthenticated access to make sharing appear to work.

Before enabling shared company records, add and test a trusted authorization
boundary that resolves the authenticated user's active company membership and
role on the server. Client-supplied company IDs and role labels are not trusted.
Membership invitations, role changes and cross-user access must be performed
through server-authorized operations.

## Prerequisites

- Node.js 20 or later.
- npm.
- AWS account with permission to create Amplify, Cognito, AppSync and DynamoDB
  resources.
- AWS credentials configured locally, or the Amplify deployment pipeline role.

## Local backend sandbox

From this directory:

```sh
npm install
npx ampx sandbox
```

The sandbox creates cloud resources in the configured AWS account. Review the
AWS region and expected resource/cost impact before running it.

## CI/CD deployment

Configure the Amplify app to use the repository root as its monorepo root and
the backend directory as its backend build context according to the Amplify
Gen 2 deployment setup. The repository's current GitHub Pages workflow only
publishes the static frontend; it does not deploy this backend.

## Not yet implemented

- Company-wide multi-user tenant authorization and invitations.
- Server-enforced role-based access policies.
- Application API/service operations for signup profile creation and membership.
- File upload/storage, investigation orchestration and agent workers.
- Isolated binary execution, evidence verification and report generation.

Never store passwords, AWS credentials, access tokens or secret keys in this
repository or browser code.
