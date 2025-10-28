import crypto from "crypto";

export function makeCacheKey(
  topic: { school: string; program?: string; level?: string },
  model = "gpt-4.1-mini",
  promptVersion = "v1"
) {
  const payload = {
    // normalize input so "  njit  " => "njit"
    school: topic.school.trim().toLowerCase(),
    program: (topic.program ?? "").trim().toLowerCase(),
    level: (topic.level ?? "").trim().toLowerCase(),
    model,
    promptVersion,
  };
  const json = JSON.stringify(payload);
  const hash = crypto.createHash("sha256").update(json).digest("hex").slice(0, 16);
  return `curriculum:${hash}`;
}
