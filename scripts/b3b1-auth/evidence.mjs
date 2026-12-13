// Only controlled messages may cross the terminal boundary. Never attach a cause.
export class LabError extends Error {}

export function diagnostic(error) {
  return error instanceof LabError
    ? error.message
    : "Unexpected lab failure. Check the local profile and disposable resources.";
}

export function readJson(
  text,
  message = "Invalid Docker inspection JSON. Check the local Docker engine.",
) {
  try {
    return JSON.parse(text);
  } catch {
    throw new LabError(message);
  }
}

export function tokenPart(encoded) {
  return readJson(
    Buffer.from(encoded, "base64url").toString("utf8"),
    "Invalid provider token JSON. Check the local signing profile.",
  );
}

// Compare independent provider lookups, even if a new token and /user agree.
export function assertContinuity(expected, current) {
  if (current.subject !== expected.subject)
    throw new LabError("Provider subject changed during session verification");
  if (current.session !== expected.session)
    throw new LabError("Provider session changed during session verification");
}
