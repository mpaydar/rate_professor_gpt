import { NextResponse } from "next/server";
import { Redis } from "@upstash/redis";
import crypto from "crypto";

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

function makeKey(
  school: string,
  promptVersion = "v1",
  model = "o4-mini-2025-04-16"
) {
  const norm = (school || "").trim().toLowerCase();
  const hash = crypto
    .createHash("sha256")
    .update(`${norm}|${model}|${promptVersion}`)
    .digest("hex")
    .slice(0, 16);
  return `curriculum:${hash}`;
}

export async function POST(req: Request) {
  try {
    const url = new URL(req.url);
    const force = url.searchParams.get("force") === "true";

    const { school } = await req.json();
    if (!school || !school.trim()) {
      return NextResponse.json({ error: "Missing 'school'." }, { status: 400 });
    }

    const promptVersion = "v1";
    const model = "o4-mini-2025-04-16";
    const cacheKey = makeKey(school, promptVersion, model);

    // Try cache unless forced
    if (!force) {
      const cached = await redis.get(cacheKey);
      if (cached) {
        // Handle both string or object values safely
        const payloadObj =
          typeof cached === "string" ? JSON.parse(cached) : cached;
        return NextResponse.json(payloadObj, {
          status: 200,
          headers: { "X-Cache": "HIT" },
        });
      }
    }

    // MISS → call OpenAI
    const openaiRes = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content: `
You are an AI academic advisor that returns a structured curriculum in markdown-like sections.

Format the response EXACTLY like this:

Core Courses:
- Course Code – Course Name (Credits) – Short Description

Electives:
- Group A: Data Science
  - Course 1
  - Course 2
- Group B: Cybersecurity
  - Course 1
  - Course 2

Tracks:
- Track Name: Course1, Course2, Course3

Capstone / Project:
- Option 1
- Option 2

Degree Requirements:
- Total Credits:
- Minimum GPA:
- Notes:

Do NOT include prose before or after this structure.
If any section is not available, include the section name with 'None listed.'
            `,
          },
          { role: "user", content: `${school}` },
        ],
      }),
    });

    if (!openaiRes.ok) {
      const error = await openaiRes.json().catch(() => ({}));
      return NextResponse.json({ error }, { status: openaiRes.status });
    }

    const data = await openaiRes.json();

    // Build payload object
    const payloadObj = {
      school,
      model,
      promptVersion,
      cachedAt: Date.now(),
      ...data,
    };

    // Cache for 24h (store as string)
    await redis.set(cacheKey, JSON.stringify(payloadObj), { ex: 60 * 60 * 24 });

    return NextResponse.json(payloadObj, {
      status: 200,
      headers: { "X-Cache": "MISS" },
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Internal error" },
      { status: 500 }
    );
  }
}
