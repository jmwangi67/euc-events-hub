# ADR 008: B3 identity and authorization boundary

Status: Independently reviewed proposal, pending owner decision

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
- Allow independently authorized offline recovery for an evidenced deficit with no safe timely ordinary repair, or a containment freeze requiring independent review before clearance. Use two independent institutional authorizers, named execution and a one-time audited repair. Bootstrap the initial roster offline once. An intact roster may need a recorded no-change containment review before two eligible stewards can clear a freeze. Confirm the staffing, identity evidence, expirations and escalation rules with the owner and institutional custodians.

See the [onboarding sequence](../B3_AUTHORIZATION_DESIGN.md#controlled-onboarding), [stewardship and recovery rules](../B3_AUTHORIZATION_DESIGN.md#revocation-approvals-and-continuity) and [Part 1 acceptance cases](../B3_SECURITY_VERIFICATION.md#part-1-acceptance-cases).

## Parts 2–3 recommendations pending approval

- Use a trusted server connector with typed PostgreSQL commands (A) for the synthetic local pilot. A stolen login with network access can supply identities and assurance for known eligible subjects, including multiple approvers. Forced RLS limits the executor’s rows and operations. It does not authenticate the asserted human. Keep the runtime login outside protected table, namespace-helper, role-escalation and offline paths.
- For production, choose independently verified user and action assertions (B) or a dedicated user-scoped gateway and exact operation signatures (C) if the connector must be unable to impersonate an end-user. Review trust custody, replay, gateway access and deployment compatibility. Authorizing production use of A instead requires explicit acceptance of impersonation and direct-SQL read attribution limits and tested credential containment.
- Prove controlled invitations and mailbox-confirming OTP on the CLI pin. Accept one lease per verified provider session only after a server-observed fresh exchange. A terminal lease cannot be recreated by presenting provider credentials. Renew idle only on allowed user activity, coordinate refresh without sharing credentials with SQL, and bind sensitive step-up to a verified approved-factor challenge, the session and exact action. Values of 15 minutes access, 30 minutes idle, eight hours absolute and five minutes step-up are local candidates.
- Sequence provider feasibility, closed storage, and reviewed commands with synthetic integration before protected routes. Keep the test-only harness outside deployment builds and configuration. The following Parts 4–5 contracts govern concurrency, audit and institutional operations.

See the [connector decision](../B3_AUTHORIZATION_DESIGN.md#connector-alternatives-and-limits), [command inventory](../B3_AUTHORIZATION_DESIGN.md#proposed-b3b-command-inventory), [session contract](../B3_AUTHORIZATION_DESIGN.md#session-and-mfa-contract) and [Parts 2–3 acceptance cases](../B3_SECURITY_VERIFICATION.md#parts-23-acceptance-cases).

## Parts 4–5 recommendations pending approval

- Serialize authorization and revocation on the relevant stable keys. Acquire canonical keys in order, reread under lock and evaluate current authority at the guarded DB decision. Provider calls use reservations and final version fences outside DB transactions. Bind receipts to immutable intent, scope and actor. Commit state, receipt and success audit together and reconcile unknown outcomes before retry.
- Count independently rostered humans, bind permissions to current workspace/account/relationship epochs, and require exact recovery clearance after a freeze. Attribute application actors, institutional operators and workloads separately. Protect retention and holds through a separately authorized procedure and reconcile authorized deletions on backup restore.
- Use A for synthetic local testing only. Prefer a supported user-scoped gateway (C) with independently verified action evidence for production, or independent user/action assertions (B) if gateway hosting or trust is unsuitable. A production exception needs explicit institutional risk acceptance and rehearsed containment. An honest adapter releases sensitive reads after audit commit. A direct SQL caller can read then roll back the audit.
- Complete institutional custody and handover before relying on production infrastructure. Keep future ingestion source-scoped, staging-only and independently reviewed. Support outbound subscriptions to approved public projections without inbound access to subscribers' calendars.

See the [lock protocol](../B3_AUTHORIZATION_DESIGN.md#concurrency-and-authorization-timing), [retry contract](../B3_AUTHORIZATION_DESIGN.md#command-receipts-and-partial-failure), [audit and retention rules](../B3_AUTHORIZATION_DESIGN.md#audit-trail-and-data-lifecycle), [production connector gate](../B3_AUTHORIZATION_DESIGN.md#production-connector-decision) and [deterministic tests](../B3_SECURITY_VERIFICATION.md#deterministic-concurrency-protocol).

## Consequences

The server must be trustworthy when attesting a request to the database. Credential separation, forced RLS, live grants, bounded execution and auditing reduce the impact of connector compromise but do not authenticate each actor independently at PostgreSQL. B3b must exercise the real identity, transaction and reset boundaries before B3c attaches protected routes. Owner and institutional decisions remain open.

See the [design and permissions matrix](../B3_AUTHORIZATION_DESIGN.md) and [security verification plan](../B3_SECURITY_VERIFICATION.md). The final review narrowed the pilot to 25 callable names. Idle renewal belongs inside a qualifying command. Offline bootstrap establishes the first bindings, and only a separate dual stewardship vote can release reviewed containment. The owner can now decide whether to adopt the documentation and separately authorize B3b.1. Approve implementation stages separately in dependency order. Production remains gated on the connector choice, provider freshness, custody and institutional privacy decisions.
