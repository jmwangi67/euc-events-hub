# B3b.1 local Auth feasibility

This Windows-only experiment runs the pinned Supabase CLI against Docker Desktop's Linux engine. It creates a provider-only test project, uses invented `euc-auth.test` mailboxes and reads their messages from the local Mailpit API. The application entry points, build configuration and B2 Supabase profile have no dependency on this directory.

## Run locally

Use Node.js 22.13 or newer, the reviewed Supabase CLI 2.122.0 executable, Docker Desktop configured for localhost-only publication, and a cached `busybox:1.37.0` image. The runner checks storage and memory before Supabase can resolve images. It refuses occupied ports or existing project containers, volumes and network. Run it from the isolated checkout:

```powershell
node --test scripts/b3b1-auth/network.test.mjs
node scripts/b3b1-auth/verify.mjs 'C:/absolute/path/to/supabase.exe' --local-disposable
```

The runner copies its fixed profile into a fresh ignored `work/b3b1-*` directory. It starts PostgreSQL, Kong, GoTrue and Mailpit on `euc-b3-test-local` under `euc-events-hub-b3-test`. The gateway, database and mail UI use ports 56321, 56322 and 56324. GoTrue and SMTP have no host publication. HTTP is restricted to the local experiment. The CLI pin uses its built-in local PostgreSQL password, so every published mapping and Windows listener must be loopback. Keep this stack synthetic and isolated from other containers.

The runner verifies IPv4 and IPv6 mappings against Windows listeners before it makes authenticated requests. It checks the runtime image versions and digests, local SMTP target, signup and confirmation settings, and TOTP settings. Success and failure both enter cleanup. The runner stops and removes only its verified project containers, then removes its scoped volumes and bridge. If ownership or cleanup cannot be established, it reports the problem and a later run refuses to reuse the project. Credentials and mail contents stay out of the verification report.

## What the experiment establishes

The HTTP checks exercise ordinary provider operations through the local gateway. They cover closed signup, wrong-recipient and one-use invitation handling, confirmed returning-user OTP, provider-confirmed subject and session, refresh rotation, session-scoped logout, TOTP challenge completion and replay denial, factor removal, and ban and deletion. Three distinct synthetic steward candidates prove separate provider subjects, sessions and factors before any application authority exists. They establish provider behavior for this pinned local profile. Application leases, transaction-scoped MFA proofs, steward authority, database privileges and production identity remain later-stage work.

See the [B3a provider feasibility contract](../../docs/B3_AUTHORIZATION_DESIGN.md#pinned-local-feasibility) and [local isolation requirements](../../docs/B3_SECURITY_VERIFICATION.md#isolated-b3-local-environment).

## Observed runtime images

The verified Windows run resolved these repository digests with Supabase CLI 2.122.0. PostgreSQL returned server version 17.11. The CLI needed the JWK path relative to the generated `supabase/` directory, and the pinned GoTrue required the private JWK to include `key_ops: ["sign"]`.

| Service    | Resolved tag  | SHA-256 repository digest                                          |
| ---------- | ------------- | ------------------------------------------------------------------ |
| PostgreSQL | `17.11.0.006` | `c141fd17ac6a76c4323e90b3aee8ff1a23d2e89e547c2b963cfadc309c079cc2` |
| GoTrue     | `v2.197.0`    | `1736a63078f5922b198c4cbe50f80ab9a2d3b54fe8b7b6cfb2e9dc5dbbc12c6b` |
| Kong       | `2.8.1`       | `1b53405d8680a09d6f44494b7990bf7da2ea43f84a258c59717d4539abf09f6d` |
| Mailpit    | `v1.31.3`     | `ed9b00c609e77e99c79b93f1178255ebc271868920f2c69a8d166bd5634ed10d` |

## Recorded verification

The completed Windows run used Docker Engine 29.9.2 with the Linux backend and overlayfs. The credential-free probe showed matching Docker mappings and Windows listeners on both `127.0.0.1:56329` and `[::1]:56329`. The live stack showed the same address pair for Kong (56321), PostgreSQL (56322) and Mailpit (56324). GoTrue and SMTP were internal. The final cleanup check found no B3 containers, volumes, bridge or listeners and still listed both B2 volumes.

| Check                              | Observed result                                                                                                                                                                                                                                                                           |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Closed signup and unknown-user OTP | Both requests were denied. The provider user list remained empty.                                                                                                                                                                                                                         |
| Invitation and returning OTP       | The expected mailbox confirmed and matched the provisioned subject. Wrong-recipient redemption and reuse of invitation and returning OTP codes were denied. Returning OTP opened a fresh session.                                                                                         |
| Refresh and logout                 | Refresh returned a different refresh credential with the same subject and session ID. After local-scope logout the next user lookup rejected the ended session and accepted the separate session.                                                                                         |
| TOTP and factor removal            | Three synthetic candidates verified distinct factors. A successful challenge yielded AAL2 and the expected verified factor on the same provider session. Reusing that challenge was denied. After factor removal, refresh yielded AAL1 on that session and the removed factor was absent. |
| Ban and deletion                   | The first user lookup after each acknowledged operation denied a previously accepted access token. An unban and successful lookup separated the checks.                                                                                                                                   |
| Build and public API               | The local production build contained no harness path or marker. The public calendar returned HTTP 200. Private exam preview and both tested Auth paths returned HTTP 404.                                                                                                                 |
| Existing unit and guard tests      | All 497 unit tests passed when rerun outside the sandbox. In the initial sandboxed run, two existing privacy tests could not create Windows junctions and exited with EPERM. The five B2 guard tests passed.                                                                              |

The revocation checks establish visibility on the next sequential request. The run captured no elapsed revocation durations, concurrency bounds or distributed guarantees. It did not exercise replacement of an application-approved factor or reuse of a code across separate provider challenges. Provider AAL2 and factor evidence support a future EUC verification step. EUC still needs live approved-factor checks, exact-action binding and single-use enforcement under its own transaction.

The first local startup attempts failed when the CLI resolved the signing-key path twice through the `supabase/` directory and when GoTrue could not select a signing key without the signing operation in the JWK. Both corrections passed on the pinned stack. The publication audit also removed raw CLI diagnostics from startup errors and now removes the generated signing-key file even if Docker cleanup aborts. No additional provider run was performed for these failure-path changes.

The Graphify 0.9.92 graph covers the unchanged application baseline. Targeted queries found the public calendar route's server query import and located the B2 guard and private preview boundaries. Direct source review confirmed the harness has no production import or build entry and retains separate Docker identities. The baseline graph does not contain the new harness.

Before B3b.2, approve the internal identity and evidence contracts and exact private storage manifest. Scope that stage to versioned identity, invitation, case, lease and authority storage with closed grants, constraints and disposable migration checks. Keep runtime execution privileges closed for separate review in B3b.3.
