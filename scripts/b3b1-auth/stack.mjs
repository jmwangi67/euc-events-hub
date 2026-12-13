import { LabError, diagnostic, readJson } from "./evidence.mjs";
import { generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  statfsSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const project = "euc-events-hub-b3-test";
const network = "euc-b3-test-local";
const directory = dirname(fileURLToPath(import.meta.url));
const root = resolve(directory, "../..");
const services = new Map([
  ["db", ["postgres:17.11.0.006", { "5432/tcp": 56322 }]],
  ["auth", ["gotrue:v2.197.0", {}]],
  ["kong", ["kong:2.8.1", { "8000/tcp": 56321 }]],
  ["inbucket", ["mailpit:v1.31.3", { "8025/tcp": 56324 }]],
]);
const name = (service) => "supabase_" + service + "_" + project;
const volumeNames = new Set([name("db"), name("config")]);
const loopback = (address) => ["127.0.0.1", "::1"].includes(address);
const inRange = (port) => port >= 56320 && port <= 56329;

export function verifyNetwork(mappings, listeners) {
  const check = (address, port) => {
    if (!loopback(address) || !inRange(port)) {
      throw new LabError(
        "Unsafe network endpoint. Check Docker loopback bindings.",
      );
    }
    return address + ":" + port;
  };
  const expected = new Set(
    mappings.map((row) => check(row.HostIp, Number(row.HostPort))),
  );
  const actual = new Set(
    listeners.map((row) => check(row.LocalAddress, row.LocalPort)),
  );
  if (
    expected.size !== actual.size ||
    [...expected].some((entry) => !actual.has(entry))
  ) {
    throw new LabError("Docker mappings and host listeners disagree");
  }
}

export function startupDiagnostic(stderr) {
  if (stderr.includes("failed to read signing keys"))
    return "signing key file could not be read";
  if (stderr.includes("no signing key found"))
    return "GoTrue could not select a signing key";
  if (stderr.includes("container is not ready"))
    return "a lab service did not reach readiness";
  return "";
}

export async function withStack(cli, verifyAuth) {
  if (process.platform !== "win32")
    throw new LabError(
      "This feasibility runner verifies Windows Docker Desktop listeners.",
    );
  const home = join(root, "work");
  mkdirSync(home, { recursive: true });
  const lab = mkdtempSync(join(home, "b3b1-"));
  const env = {
    ...Object.fromEntries(
      Object.entries(process.env).filter(([key]) =>
        /^(PATH|SystemRoot|SystemDrive|WINDIR|TEMP|TMP|ProgramData|PATHEXT)$/i.test(
          key,
        ),
      ),
    ),
    SUPABASE_HOME: lab,
    HOME: lab,
    USERPROFILE: lab,
    APPDATA: lab,
    LOCALAPPDATA: lab,
    SUPABASE_TELEMETRY_DISABLED: "true",
    SUPABASE_AUTH_JWT_SECRET: randomBytes(48).toString("base64url"),
    SUPABASE_AUTH_PUBLISHABLE_KEY:
      "sb_publishable_" + randomBytes(24).toString("base64url"),
    SUPABASE_AUTH_SECRET_KEY:
      "sb_secret_" + randomBytes(24).toString("base64url"),
    SUPABASE_AUTH_SIGNING_KEYS_PATH: "signing-keys.json",
    DOCKER_CONFIG: lab,
    DOCKER_HOST: "npipe:////./pipe/dockerDesktopLinuxEngine",
  };

  function run(executable, args, label) {
    const result = spawnSync(executable, args, {
      cwd: lab,
      env,
      encoding: "utf8",
      timeout: 600_000,
      maxBuffer: 8 * 1024 * 1024,
      windowsHide: true,
    });
    if (result.status !== 0) {
      // CLI output can contain credentials. Emit fixed messages only.
      const detail =
        label === "Supabase start"
          ? startupDiagnostic(result.stderr ?? "")
          : "";
      throw new LabError(
        label +
          " failed (exit " +
          (result.status ?? "unknown") +
          ")" +
          (detail ? ": " + detail : ""),
      );
    }
    return result.stdout.trim();
  }
  const docker = (...args) => run("docker", args, "Docker " + args[0]);
  const supabase = (operation, ...args) =>
    run(
      cli,
      [operation, "--workdir", lab, "--agent", "no", ...args],
      "Supabase " + operation,
    );
  const lines = (value) => value.split(/\r?\n/).filter(Boolean);
  const list = (kind) => lines(docker(kind, "ls", "--format", "{{.Name}}"));
  const projectContainers = () =>
    lines(docker("ps", "-a", "--format", "{{.Names}}")).filter((value) =>
      value.endsWith("_" + project),
    );
  const projectVolumes = () =>
    list("volume").filter((value) => value.endsWith("_" + project));

  function listeners() {
    const systemRoot = Object.entries(env).find(
      ([key]) => key.toLowerCase() === "systemroot",
    )?.[1];
    const command =
      "$ErrorActionPreference='Stop'; $rows=@(Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -ge 56320 -and $_.LocalPort -le 56329 } | Select-Object LocalAddress,LocalPort); ConvertTo-Json -InputObject $rows -Compress";
    return readJson(
      run(
        join(systemRoot, "System32/WindowsPowerShell/v1.0/powershell.exe"),
        ["-NoProfile", "-NonInteractive", "-Command", command],
        "Windows TCP listener inspection",
      ),
      "Invalid Windows listener inspection JSON",
    );
  }

  const engine = readJson(docker("info", "--format", "{{json .}}"));
  const disk = statfsSync(lab);
  const vmFreeKiB = Number(
    lines(
      docker(
        "run",
        "--rm",
        "--pull",
        "never",
        "--network",
        "none",
        "busybox:1.37.0",
        "df",
        "-Pk",
        "/",
      ),
    )
      .at(-1)
      ?.trim()
      .split(/\s+/)[3],
  );
  if (
    engine.OSType !== "linux" ||
    !Number.isFinite(vmFreeKiB) ||
    Math.min(disk.bavail * disk.bsize, vmFreeKiB * 1024) < 20 * 1024 ** 3 ||
    engine.MemTotal < 4 * 1024 ** 3
  ) {
    throw new LabError(
      "Preflight needs Linux Docker, 20 GiB free host and VM storage, and 4 GiB Docker memory capacity.",
    );
  }
  if (supabase("--version") !== "2.122.0")
    throw new LabError("Expected Supabase CLI 2.122.0");
  if (
    listeners().length ||
    projectContainers().length ||
    projectVolumes().length ||
    list("network").includes(network)
  ) {
    throw new LabError(
      "Lab ports or Docker identities already in use. No existing resources adopted.",
    );
  }
  console.log(
    "Preflight",
    JSON.stringify({
      cli: "2.122.0",
      engine: engine.ServerVersion,
      driver: engine.Driver,
      hostFreeGiB: Math.floor((disk.bavail * disk.bsize) / 1024 ** 3),
      vmFreeGiB: Math.floor(vmFreeKiB / 1024 ** 2),
      memoryGiB: Math.floor(engine.MemTotal / 1024 ** 3),
    }),
  );
  const configDir = join(lab, "supabase");
  mkdirSync(configDir);
  copyFileSync(join(directory, "config.toml"), join(configDir, "config.toml"));
  writeFileSync(
    join(configDir, "otp.html"),
    "<p>EUC synthetic code: {{ .Token }}</p>\n",
  );

  const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const signingKey = {
    ...privateKey.export({ format: "jwk" }),
    alg: "ES256",
    kid: randomUUID(),
    use: "sig",
    key_ops: ["sign"],
  };
  const signingKeyPath = join(configDir, "signing-keys.json");

  let networkId;
  function inspectOwned() {
    const bridge = readJson(docker("network", "inspect", networkId))[0];
    if (
      bridge.Name !== network ||
      bridge.Driver !== "bridge" ||
      bridge.Labels?.["euc.local-project"] !== project ||
      bridge.Options?.["com.docker.network.bridge.host_binding_ipv4"] !==
        "127.0.0.1"
    ) {
      throw new LabError("Unexpected lab network identity");
    }
    const names = projectContainers();
    if (!names.length) return [];
    const containers = readJson(docker("inspect", ...names));
    for (const container of containers) {
      const validName = [...services.keys()].some(
        (key) => container.Name === "/" + name(key),
      );
      if (
        !validName ||
        container.Config.Labels?.["com.supabase.cli.project"] !== project ||
        ![networkId, network].includes(container.HostConfig.NetworkMode) ||
        container.NetworkSettings.Networks?.[network]?.NetworkID !==
          networkId ||
        Object.keys(container.NetworkSettings.Networks).length !== 1
      ) {
        throw new LabError("Unrecognized project container identity");
      }
    }
    return containers;
  }

  function verifyMounts(containers) {
    for (const container of containers) {
      for (const mount of container.Mounts) {
        const underLab =
          mount.Type === "bind" &&
          resolve(mount.Source)
            .toLowerCase()
            .startsWith(lab.toLowerCase() + "\\");
        if (
          !(mount.Type === "volume" && volumeNames.has(mount.Name)) &&
          !underLab
        ) {
          throw new LabError("Project container has an unexpected mount");
        }
      }
    }
  }

  try {
    writeFileSync(signingKeyPath, JSON.stringify([signingKey]), { flag: "wx" });
    networkId = docker(
      "network",
      "create",
      "--driver",
      "bridge",
      "--label",
      "euc.local-project=" + project,
      "--opt",
      "com.docker.network.bridge.host_binding_ipv4=127.0.0.1",
      network,
    );
    if (!/^[a-f0-9]{64}$/.test(networkId))
      throw new LabError("Invalid lab network ID");

    // The CLI uses a blank host IP. Check those same publication defaults with
    // cached, credential-free content before letting the CLI start services.
    const probe = docker(
      "create",
      "--pull",
      "never",
      "--network",
      networkId,
      "-p",
      "56329:8080",
      "busybox:1.37.0",
      "httpd",
      "-f",
      "-p",
      "8080",
      "-h",
      "/tmp",
    );
    try {
      docker("start", probe);
      const probePorts = readJson(
        docker("inspect", "--format", "{{json .NetworkSettings.Ports}}", probe),
      );
      if (!probePorts["8080/tcp"]?.length)
        throw new LabError("Loopback probe did not publish its port");
      const windows = listeners();
      verifyNetwork(probePorts["8080/tcp"], windows);
      console.log("Probe", JSON.stringify({ mappings: probePorts, windows }));
    } finally {
      docker("rm", "-f", probe);
    }

    supabase(
      "start",
      "--network-id",
      networkId,
      "--exclude",
      "postgrest,realtime,storage-api,imgproxy,postgres-meta,studio,edge-runtime,logflare,vector,supavisor",
    );
    const containers = inspectOwned();
    verifyMounts(containers);
    const published = [];
    for (const [service, [imageSuffix, required]] of services) {
      const container = containers.find(
        (entry) => entry.Name === "/" + name(service),
      );
      if (
        !container?.State.Running ||
        container.State.Health?.Status !== "healthy" ||
        !container.Config.Image.endsWith("/" + imageSuffix)
      ) {
        throw new LabError("Expected healthy pinned service: " + service);
      }
      const mapped = Object.entries(container.NetworkSettings.Ports).filter(
        ([, value]) => value?.length,
      );
      if (
        mapped.length !== Object.keys(required).length ||
        mapped.some(([key, values]) =>
          values.some((value) => Number(value.HostPort) !== required[key]),
        )
      ) {
        throw new LabError("Unexpected published port for service " + service);
      }
      published.push(...mapped.flatMap(([, values]) => values));
      const digests = readJson(
        docker(
          "image",
          "inspect",
          "--format",
          "{{json .RepoDigests}}",
          container.Image,
        ),
      );
      if (!digests?.length)
        throw new LabError("Resolved image digest unavailable for " + service);
      console.log(
        "Service",
        JSON.stringify({
          service,
          image: container.Config.Image,
          digests,
          ports: Object.fromEntries(mapped),
        }),
      );
    }
    const windows = listeners();
    console.log("Windows listeners", JSON.stringify(windows));
    verifyNetwork(published, windows);
    const auth = containers.find(
      (container) => container.Name === "/" + name("auth"),
    );
    const expectedAuthConfig = {
      GOTRUE_DISABLE_SIGNUP: "true",
      GOTRUE_EXTERNAL_EMAIL_ENABLED: "true",
      GOTRUE_MAILER_AUTOCONFIRM: "false",
      GOTRUE_SMTP_HOST: name("inbucket"),
      GOTRUE_SMTP_PORT: "1025",
      GOTRUE_MFA_TOTP_ENROLL_ENABLED: "true",
      GOTRUE_MFA_TOTP_VERIFY_ENABLED: "true",
    };
    for (const [key, value] of Object.entries(expectedAuthConfig)) {
      if (!auth.Config.Env.includes(key + "=" + value))
        throw new LabError("Unexpected effective Auth setting: " + key);
    }
    console.log(
      "Auth profile verified: signup closed, confirmation required, Mailpit SMTP and TOTP enabled",
    );
    const pg = docker(
      "exec",
      name("db"),
      "psql",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "-Atqc",
      "SHOW server_version",
    );
    const version = /^17[.]\d+\b/.exec(pg);
    if (!version) throw new LabError("Expected PostgreSQL 17");
    console.log("PostgreSQL " + version[0]);
    let status;
    try {
      status = readJson(supabase("status", "--output", "json"));
    } catch {
      throw new LabError(
        "Could not read JSON status from the local Supabase CLI",
      );
    }
    if (
      status.JWT_SECRET !== env.SUPABASE_AUTH_JWT_SECRET ||
      status.SECRET_KEY !== env.SUPABASE_AUTH_SECRET_KEY ||
      status.PUBLISHABLE_KEY !== env.SUPABASE_AUTH_PUBLISHABLE_KEY
    ) {
      throw new LabError(
        "Resolved Auth credentials do not match generated lab credentials",
      );
    }
    await verifyAuth(status, signingKey.kid);
  } finally {
    try {
      if (/^[a-f0-9]{64}$/.test(networkId ?? "")) {
        try {
          const containers = inspectOwned();
          for (const container of containers) {
            if (container.State.Running)
              docker("stop", "--time", "5", container.Id);
          }
          verifyMounts(containers);
          const volumes = projectVolumes();
          if (volumes.some((volume) => !volumeNames.has(volume)))
            throw new LabError("Unrecognized project volume");
          for (const container of containers) docker("rm", container.Id);
          for (const volume of volumes) {
            const info = readJson(docker("volume", "inspect", volume))[0];
            if (
              info.Driver !== "local" ||
              info.Labels?.["com.supabase.cli.project"] !== project
            ) {
              throw new LabError("Unrecognized project volume ownership");
            }
            docker("volume", "rm", volume);
          }
          docker("network", "rm", networkId);
          if (
            projectContainers().length ||
            projectVolumes().length ||
            listeners().length
          ) {
            throw new LabError("Lab resources still present after cleanup");
          }
          console.log(
            "Cleanup verified: no lab containers, volumes, network or listeners",
          );
        } catch (error) {
          throw new LabError(
            "Cleanup stopped for review: " + diagnostic(error),
          );
        }
      }
      // This is the specific newly created directory, never a supplied path.
      if (dirname(lab) !== home || !lab.startsWith(join(home, "b3b1-"))) {
        throw new LabError("Unexpected generated workspace path");
      }
      rmSync(lab, { recursive: true, force: true });
    } finally {
      // Remove the key even when Docker ownership checks leave resources for review.
      try {
        rmSync(signingKeyPath, { force: true });
      } catch {
        throw new LabError(
          "Signing key removal failed. Secure the generated lab directory and inspect remaining resources.",
        );
      }
    }
  }
}
