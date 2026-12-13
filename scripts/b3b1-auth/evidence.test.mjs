import assert from "node:assert/strict";
import { test } from "node:test";
import child from "node:child_process";
import fs from "node:fs";
import { join, dirname, resolve } from "node:path";
import { syncBuiltinESMExports } from "node:module";
import { inspect } from "node:util";
import { assertContinuity, diagnostic, tokenPart } from "./evidence.mjs";
import { withStack } from "./stack.mjs";

const canary = "SYNTHETIC_CANARY";

test("subject and session must each match the original binding", () => {
  const expected = { subject: "initial", session: "same" };
  assertContinuity(expected, { ...expected });
  assert.throws(
    () => assertContinuity(expected, { ...expected, subject: "different" }),
    /subject changed/,
  );
  assert.throws(
    () => assertContinuity(expected, { ...expected, session: "different" }),
    /session changed/,
  );
});

test("malformed token and unexpected errors never expose input or causes", () => {
  assert.throws(
    () => tokenPart(Buffer.from(canary).toString("base64url")),
    (error) => {
      assert.match(diagnostic(error), /Invalid provider token JSON/);
      assert.equal(error.cause, undefined);
      return !inspect(error).includes(canary);
    },
  );
  assert.ok(
    !diagnostic(new Error(canary, { cause: new Error(canary) })).includes(
      canary,
    ),
  );
});

// Exercise the actual Windows runner and key file. No process can reach Docker.
for (const phase of ["startup", "cleanup"]) {
  test(
    "redacts malformed inspection at " +
      phase +
      " and always removes the signing key",
    { skip: process.platform !== "win32" },
    async (t) => {
      const network = "euc-b3-test-local",
        project = "euc-events-hub-b3-test",
        id = "a".repeat(64);
      let lab,
        probe = false,
        started = false,
        sawKey = false;
      const logs = [];
      t.mock.method(console, "log", (...args) => logs.push(args.join(" ")));
      const ok = (value) => ({
        status: 0,
        stdout: typeof value === "string" ? value : JSON.stringify(value),
      });
      t.mock.method(fs, "statfsSync", () => ({
        bavail: 30 * 1024 ** 2,
        bsize: 1024,
      }));
      t.mock.method(child, "spawnSync", (exe, args, { cwd }) => {
        lab = cwd;
        const [op, sub] = args;
        if (exe.endsWith("powershell.exe"))
          return ok(
            probe ? [{ LocalAddress: "127.0.0.1", LocalPort: 56329 }] : [],
          );
        if (exe === "fake-cli") {
          if (op === "--version") return ok("2.122.0");
          assert.equal(op, "start");
          sawKey = fs.existsSync(join(lab, "supabase", "signing-keys.json"));
          started = true;
          return phase === "cleanup" ? { status: 1, stderr: canary } : ok("");
        }
        assert.equal(exe, "docker");
        if (op === "info")
          return ok({ OSType: "linux", MemTotal: 8 * 1024 ** 3 });
        if (op === "run") return ok("root 1 1 50000000");
        if (op === "ps") return ok(started ? "supabase_db_" + project : "");
        if (sub === "ls") return ok("");
        if (op === "network" && sub === "create") return ok(id);
        if (op === "create") return ok("probe");
        if (op === "start") {
          probe = true;
          return ok("");
        }
        if (op === "rm" && args.at(-1) === "probe") {
          probe = false;
          return ok("");
        }
        if (op === "inspect" && sub === "--format")
          return ok({
            "8080/tcp": [{ HostIp: "127.0.0.1", HostPort: "56329" }],
          });
        if (op === "network" && sub === "inspect")
          return ok([
            {
              Name: network,
              Driver: "bridge",
              Labels: { "euc.local-project": project },
              Options: {
                "com.docker.network.bridge.host_binding_ipv4": "127.0.0.1",
              },
            },
          ]);
        if (op === "inspect") {
          started = false;
          return ok(canary + " malformed");
        }
        if (op === "network" && sub === "rm") return ok("");
        assert.fail("unexpected subprocess");
      });
      syncBuiltinESMExports();
      try {
        await assert.rejects(
          withStack("fake-cli", () => assert.fail()),
          (error) => {
            assert.match(
              diagnostic(error),
              phase === "cleanup"
                ? /^Cleanup stopped for review: Invalid Docker inspection JSON/
                : /^Invalid Docker inspection JSON/,
            );
            assert.equal(error.cause, undefined);
            assert.ok(!inspect(error).includes(canary));
            return true;
          },
        );
        assert.ok(sawKey);
        assert.ok(!logs.join("").includes(canary));
        assert.ok(!fs.existsSync(join(lab, "supabase", "signing-keys.json")));
        assert.equal(fs.existsSync(lab), phase === "cleanup");
      } finally {
        t.mock.restoreAll();
        syncBuiltinESMExports();
        const home = resolve(import.meta.dirname, "../../work");
        if (lab && dirname(lab) === home && lab.startsWith(join(home, "b3b1-")))
          fs.rmSync(lab, { recursive: true, force: true });
      }
    },
  );
}
