# ADR 008: B3 identity and authorization boundary

Status: Proposed for owner and security review

Date: 2026-12-03

## Context

The [B1 public provider](../B1_DATA_BOUNDARY.md) serves the calendar and organization planner without accounts. [B2a](../B2A_DATABASE_FOUNDATION.md) and [B2b](../B2B_REFERENCE_REGISTRIES.md) establish a private PostgreSQL foundation with forced RLS and closed grants. Future organization workspaces must preserve anonymous discovery and planning while granting attributable authority to specific verified individuals. Hosting identity, audience targeting, public approval and authority are distinct.

## Proposed decision

- Evaluate Supabase Auth with real synthetic local email OTP issuance and administrator MFA under a separate disposable profile. Retain an identity-provider adapter keyed by stable issuer and subject. Defer production provider, email delivery and institutional SSO to separate approval.
- Put affiliation, explicit organization membership, capability grants and app session revocation in `euc`. Gate eligibility through the registered student organization composite FK and independent verification. Administrative powers require individual grants. Reserve authority governance to named stewards with step-up and quorum. Separate stewardship from infrastructure ownership.
- Keep current anonymous readers on their existing provider. A separate server-only Next.js boundary verifies request identity and sends only typed commands over a restricted PostgreSQL connector. Verify current scope and validity inside the transaction. Keep protected schemas outside PostgREST and preserve B2 reference ACLs.
- Use narrow independently owned `SECURITY DEFINER` commands for operations that require access the login does not hold. Close default privileges, force RLS, serialize privilege changes with operations, and commit state and audit together. Operational recovery uses a separately approved, documented lane outside the application runtime.

## Part 1 recommendations pending approval

- Controlled onboarding starts with verifiable authorization to invite a particular recipient. Mailbox proof and provider authentication precede binding the stable issuer and subject, consuming the invitation and opening a pending affiliation case atomically. Scoped independent verification precedes a membership request. Approval and explicit time-limited capabilities are separate decisions. Mailbox domain or matching addresses carry no authority.
- Prefer three named institutional stewards for ordinary continuity and individually assigned, time-limited student authority. Each routine authority change needs two distinct current non-target approvals. Freeze the affected decision when that count is unavailable. One or zero usable stewards freezes ordinary authority changes. A verified emergency step can suspend another account and reduce quorum.
- Allow independently authorized offline recovery for an evidenced deficit with no safe timely ordinary repair, or a containment freeze requiring offline repair. Use two independent institutional authorizers, named execution and a one-time audited repair. Bootstrap the initial roster offline once. Confirm the staffing, identity evidence, expirations and escalation rules with the owner and institutional custodians.

See the [onboarding sequence](../B3_AUTHORIZATION_DESIGN.md#controlled-onboarding), [stewardship and recovery rules](../B3_AUTHORIZATION_DESIGN.md#revocation-approvals-and-continuity) and [Part 1 acceptance cases](../B3_SECURITY_VERIFICATION.md#part-1-acceptance-cases).

## Alternatives considered

- **User-scoped PostgREST with RLS** offers provider-verified identity at the database API. It would add a directly reachable protected interface and carry a larger policy surface. The current design keeps B2 metadata private and limits operations to named server-side commands.
- **General server-side table access** is simpler to start. It increases connector privileges and trusts every query to repeat scope and concurrency rules. The proposed connector accepts a smaller command surface and leaves table access to purpose-specific command owners.
- **Provider claims as the authorization store** are convenient for the UI. Changes in leadership or suspension cannot wait for claims to expire. Each protected operation resolves live application state within the database transaction.

## Consequences

The server must be trustworthy when attesting a request to the database. Credential separation, forced RLS, live grants, bounded execution and auditing reduce the impact of connector compromise but do not authenticate each actor independently at PostgreSQL. B3b must exercise the real identity, transaction and reset boundaries before B3c attaches protected routes. Owner and institutional decisions remain open.

See the [design and permissions matrix](../B3_AUTHORIZATION_DESIGN.md) and [security verification plan](../B3_SECURITY_VERIFICATION.md). This ADR authorizes review of the architecture. Implementation, production identity enablement and privilege changes require separate approval.
