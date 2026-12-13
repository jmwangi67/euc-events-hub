import assert from "node:assert/strict";
import { test } from "node:test";
import { startupDiagnostic, verifyNetwork } from "./stack.mjs";

const valid = [
  { HostIp: "127.0.0.1", HostPort: "56321" },
  { HostIp: "::1", HostPort: "56321" },
];
const listeners = [
  { LocalAddress: "127.0.0.1", LocalPort: 56321 },
  { LocalAddress: "::1", LocalPort: 56321 },
];

test("accepts matching IPv4 and IPv6 loopback publications", () => {
  verifyNetwork(valid, listeners);
});

test("rejects each wildcard and unexpected port", () => {
  for (const binding of [
    { HostIp: "0.0.0.0", HostPort: "56321" },
    { HostIp: "::", HostPort: "56321" },
    { HostIp: "127.0.0.1", HostPort: "54321" },
  ]) {
    assert.throws(() => verifyNetwork([binding], listeners), /unsafe/i);
  }
});

test("rejects missing, extra or unsafe host listeners", () => {
  assert.throws(() => verifyNetwork(valid, listeners.slice(0, 1)), /disagree/i);
  assert.throws(() => verifyNetwork(valid.slice(0, 1), listeners), /disagree/i);
  assert.throws(() => verifyNetwork([], listeners), /disagree/i);
  assert.throws(
    () =>
      verifyNetwork(valid, [
        ...listeners,
        { LocalAddress: "::", LocalPort: 56324 },
      ]),
    /unsafe/i,
  );
});

test("startup diagnostics never repeat CLI output", () => {
  const canary = "synthetic-credential-canary";
  assert.equal(
    startupDiagnostic("failed to read signing keys: " + canary),
    "signing key file could not be read",
  );
  assert.equal(
    startupDiagnostic("fatal: no signing key found " + canary),
    "GoTrue could not select a signing key",
  );
  assert.equal(startupDiagnostic("invalid value " + canary), "");
});
