import { createHmac, randomBytes } from "node:crypto";
import { request } from "node:http";
import { isAbsolute } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { withStack } from "./stack.mjs";

const gateway = "http://127.0.0.1:56321";
const issuer = gateway + "/auth/v1";
const mail = "http://127.0.0.1:56324";
const suffix = randomBytes(5).toString("hex") + "@euc-auth.test";
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const check = (condition, message) => {
  if (!condition) throw new Error(message);
};

function json(origin, path, method, headers, body) {
  return new Promise((resolve, reject) => {
    const options = { method, headers, agent: false, timeout: 5000 };
    const req = request(origin + path, options, (response) => {
      let data = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => {
        data += chunk;
        if (data.length > 1024 * 1024)
          req.destroy(new Error("Oversized local API response"));
      });
      response.on("error", reject);
      response.on("end", () => {
        try {
          resolve({
            status: response.statusCode,
            body: data ? JSON.parse(data) : null,
          });
        } catch {
          reject(
            new Error("Expected JSON from local API " + path.split("?")[0]),
          );
        }
      });
    });
    req.on("error", reject);
    req.on("timeout", () => req.destroy(new Error("Local API timed out")));
    req.end(body === undefined ? undefined : JSON.stringify(body));
  });
}

async function readCode(recipient, subject, excluded = "") {
  for (let attempt = 0; attempt < 30; attempt++) {
    const result = await json(mail, "/api/v1/messages", "GET");
    check(
      result.status === 200 && Array.isArray(result.body.messages),
      "Mailpit message listing unavailable",
    );
    const message = result.body.messages.find(
      (item) =>
        item.ID !== excluded &&
        item.Subject === subject &&
        item.To.some((to) => to.Address === recipient),
    );
    if (message) {
      const result = await json(
        mail,
        "/api/v1/message/" + encodeURIComponent(message.ID),
        "GET",
      );
      const code = /EUC synthetic code:\s*(\d{6})/.exec(
        result.body?.Text + " " + result.body?.HTML,
      )?.[1];
      check(
        result.status === 200 && code,
        "Expected a six-digit code from the lab template",
      );
      return { id: message.ID, code };
    }
    await delay(400);
  }
  throw new Error("Expected synthetic mail never arrived");
}

function totpCode(secret) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  check(/^[A-Z2-7]+$/.test(secret ?? ""), "Missing base32 TOTP seed");
  let bits = 0;
  let value = 0;
  const key = [];
  for (const char of secret) {
    value = ((value << 5) | alphabet.indexOf(char)) & 0xffff;
    bits += 5;
    if (bits >= 8) key.push((value >> (bits -= 8)) & 0xff);
  }
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const digest = createHmac("sha1", Buffer.from(key)).update(counter).digest();
  const offset = digest.at(-1) & 15;
  return String(
    (digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000,
  ).padStart(6, "0");
}

async function verify(status, expectedSigningKey) {
  check(
    status.API_URL === gateway && status.ANON_KEY && status.SERVICE_ROLE_KEY,
    "Unexpected local gateway or missing scoped lab keys",
  );
  const anon = status.ANON_KEY;
  const admin = status.SERVICE_ROLE_KEY;

  async function auth(
    path,
    { method = "POST", token = anon, body, expected = [200] } = {},
  ) {
    const result = await json(
      issuer,
      path,
      method,
      {
        apikey: token === admin ? admin : anon,
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body,
    );
    const code = [result.body?.error_code, result.body?.code].find(
      (v) => typeof v === "string" && /^[a-z_]{1,65}$/.test(v),
    );
    check(
      expected.includes(result.status),
      method +
        " " +
        path.split("?")[0].replace(uuid, "{id}") +
        " returned " +
        result.status +
        (code ? " (" + code + ")" : ""),
    );
    return result.body;
  }

  async function identity(exchange, session, aal) {
    const token = exchange?.access_token;
    check(
      typeof token === "string" && token.split(".").length === 3,
      "Missing access token",
    );
    const user = await auth("/user", { method: "GET", token });
    // Read claims only from the exact token accepted by the local provider.
    const [encodedHeader, encodedClaims] = token.split(".");
    const header = JSON.parse(
      Buffer.from(encodedHeader, "base64url").toString("utf8"),
    );
    check(
      header.alg === "ES256" && header.kid === expectedSigningKey,
      "Provider did not use the generated lab signing key",
    );
    const claims = JSON.parse(
      Buffer.from(encodedClaims, "base64url").toString("utf8"),
    );
    check(
      claims.iss === issuer &&
        claims.aud === "authenticated" &&
        claims.sub === user.id &&
        uuid.test(user.id) &&
        uuid.test(claims.session_id) &&
        claims.session_id !== "00000000-0000-0000-0000-000000000000" &&
        !user.is_anonymous &&
        user.email_confirmed_at &&
        claims.aal === aal &&
        claims.exp - claims.iat === 900 &&
        (!session || session === claims.session_id),
      "Provider identity, session, assurance or lifetime disagrees with the lab profile",
    );
    return { user, session: claims.session_id };
  }

  async function inviteAndConfirm(email, wrongRecipient) {
    const provisioned = await auth("/invite", {
      token: admin,
      body: { email },
    });
    check(
      uuid.test(provisioned.id) &&
        provisioned.email === email &&
        !provisioned.email_confirmed_at,
      "Invitation provisioned an unintended or preconfirmed user",
    );
    const invite = await readCode(email, "EUC synthetic invitation");
    if (wrongRecipient)
      await auth("/verify", {
        body: { email: wrongRecipient, token: invite.code, type: "invite" },
        expected: [400, 403, 422],
      });
    const accepted = await auth("/verify", {
      body: { email, token: invite.code, type: "invite" },
    });
    const first = await identity(accepted, undefined, "aal1");
    check(
      first.user.id === provisioned.id && first.user.email === email,
      "Invite did not confirm the provisioned subject",
    );
    if (wrongRecipient)
      await auth("/verify", {
        body: { email, token: invite.code, type: "invite" },
        expected: [400, 403, 422],
      });
    return { accepted, first, invite };
  }

  async function enrollAndVerify(exchange, session, checkReplay) {
    const factor = await auth("/factors", {
      token: exchange.access_token,
      body: { factor_type: "totp", friendly_name: "Synthetic steward" },
    });
    check(
      uuid.test(factor.id),
      "Provider did not identify the enrolled factor",
    );
    const challenge = await auth("/factors/" + factor.id + "/challenge", {
      token: exchange.access_token,
      body: {},
    });
    check(
      uuid.test(challenge.id) && Number.isFinite(challenge.expires_at),
      "Provider did not identify an expiring challenge",
    );
    const action = "/factors/" + factor.id + "/verify";
    const challengeInput = {
      challenge_id: challenge.id,
      code: totpCode(factor.totp?.secret),
    };
    const steppedUp = await auth(action, {
      token: exchange.access_token,
      body: challengeInput,
    });
    const elevated = await identity(steppedUp, session, "aal2");
    check(
      elevated.user.factors?.some(
        (item) =>
          item.id === factor.id &&
          item.factor_type === "totp" &&
          item.status === "verified",
      ),
      "Verified user did not report the expected factor",
    );
    if (checkReplay)
      await auth(action, {
        token: steppedUp.access_token,
        body: challengeInput,
        expected: [400, 401, 403, 404, 422],
      });
    return { factor, steppedUp };
  }

  const unknown = "unknown-" + suffix;
  const email = "steward-" + suffix;
  await auth("/signup", {
    body: { email: unknown, password: randomBytes(18).toString("hex") },
    expected: [400, 403, 422],
  });
  await auth("/otp", {
    body: { email: unknown, create_user: false },
    expected: [400, 403, 422],
  });
  const users = await auth("/admin/users", { method: "GET", token: admin });
  check(
    Array.isArray(users.users) && users.users.length === 0,
    "Closed signup or pristine user enumeration failed",
  );
  console.log(
    "PASS closed signup and unknown-recipient OTP created zero users",
  );

  const { accepted, first, invite } = await inviteAndConfirm(email, unknown);
  console.log(
    "PASS intended invitation confirmed its mailbox and subject; wrong mailbox and replay denied",
  );

  await auth("/otp", { body: { email, create_user: false } });
  const otp = await readCode(email, "EUC synthetic sign-in", invite.id);
  const fresh = await auth("/verify", {
    body: { email, token: otp.code, type: "email" },
  });
  const second = await identity(fresh, undefined, "aal1");
  check(
    second.user.id === first.user.id && second.session !== first.session,
    "Fresh OTP did not open a separate provider session",
  );
  await auth("/verify", {
    body: { email, token: otp.code, type: "email" },
    expected: [400, 403, 422],
  });
  const rotated = await auth("/token?grant_type=refresh_token", {
    body: { refresh_token: fresh.refresh_token },
  });
  await identity(rotated, second.session, "aal1");
  check(
    rotated.refresh_token && rotated.refresh_token !== fresh.refresh_token,
    "Provider did not rotate the refresh credential",
  );
  console.log(
    "PASS returning OTP opened a new session; replay denied; refresh rotated credentials on the same session",
  );

  await auth("/logout?scope=local", {
    token: accepted.access_token,
    expected: [204],
  });
  await auth("/user", {
    method: "GET",
    token: accepted.access_token,
    expected: [401, 403],
  });
  await identity(rotated, second.session, "aal1");
  console.log(
    "PASS provider logout invalidated one session and preserved the other",
  );

  const { factor, steppedUp } = await enrollAndVerify(
    rotated,
    second.session,
    true,
  );
  console.log(
    "PASS provider TOTP verified the expected factor and session; used challenge denied",
  );

  const roster = [
    { subject: first.user.id, session: second.session, factor: factor.id },
  ];
  for (const index of [2, 3]) {
    const { accepted, first } = await inviteAndConfirm(
      "steward-" + index + "-" + suffix,
    );
    const { factor } = await enrollAndVerify(accepted, first.session, false);
    roster.push({
      subject: first.user.id,
      session: first.session,
      factor: factor.id,
    });
  }
  for (const key of ["subject", "session", "factor"]) {
    check(
      new Set(roster.map((entry) => entry[key])).size === roster.length,
      "Synthetic roster reused a provider identity, session or factor",
    );
  }
  console.log(
    "PASS three synthetic steward candidates proved distinct provider subjects, sessions and factors",
  );

  const target = "/admin/users/" + first.user.id;
  await auth(target, {
    method: "PUT",
    token: admin,
    body: { ban_duration: "1h" },
  });
  await auth("/user", {
    method: "GET",
    token: steppedUp.access_token,
    expected: [401, 403],
  });
  // Use the still-live session as a positive control before testing deletion.
  await auth(target, {
    method: "PUT",
    token: admin,
    body: { ban_duration: "none" },
  });
  await identity(steppedUp, second.session, "aal2");
  await auth("/factors/" + factor.id, {
    method: "DELETE",
    token: steppedUp.access_token,
  });
  const downgraded = await auth("/token?grant_type=refresh_token", {
    body: { refresh_token: steppedUp.refresh_token },
  });
  const remaining = await identity(downgraded, second.session, "aal1");
  check(
    !remaining.user.factors?.some((item) => item.id === factor.id),
    "Removed factor remained visible",
  );
  console.log(
    "PASS factor removal removed the approved factor and refresh reported AAL1",
  );
  await auth(target, { method: "DELETE", token: admin });
  await auth("/user", {
    method: "GET",
    token: downgraded.access_token,
    expected: [401, 403],
  });
  console.log(
    "PASS provider ban and deletion denied previously usable access tokens",
  );
}

try {
  const [cli, authorization, ...extra] = process.argv.slice(2);
  check(
    cli &&
      isAbsolute(cli) &&
      authorization === "--local-disposable" &&
      !extra.length,
    "Usage: node scripts/b3b1-auth/verify.mjs <absolute Supabase CLI path> --local-disposable",
  );
  await withStack(cli, verify);
} catch (error) {
  // Assertions use coarse, controlled messages. Never dump responses or token-bearing objects.
  console.error("B3b.1 failed:", error.message);
  process.exitCode = 1;
}
