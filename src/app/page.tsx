// app/page.tsx (Next.js App Router)
"use client";
import { useMemo, useState } from "react";
import Image from "next/image";

/* ========================= Types ========================= */
type Term = { name: string; items: string[] };
type Year = { label: string; terms: Term[] };
type Section = { title: string; items: string[] };
type Parsed = { framework?: string; years: Year[]; sections: Section[]; semesters: Section[] };

/* ========================= Helpers ========================= */
function splitCourses(raw: string): string[] {
  // Split bullets/semicolons/newlines. Keep non-empty, cleaned items.
  return raw
    .split(/•|;\s+|\n|\r+/g)
    .map(s => s.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function parseCurriculum(text: string): Parsed {
  if (!text?.trim()) return { framework: undefined, years: [], sections: [], semesters: [] };
  const clean = text.replace(/\s+/g, " ").trim();

  // Optional "Framework" block
  const fwMatch = clean.match(
    /1\.\s*University\s*Curriculum\s*Framework.*?(?=2\.\s*Sample|YEAR\s*\d|$)/i
  );
  const framework = fwMatch?.[0]?.trim();

  // Prefer explicit Sample Plan; else fall back to whole text
  const afterPlan = clean.split(/2\.\s*Sample\s*4-?Year\s*Plan.*?:/i)[1] ?? clean;

  // Try YEAR blocks first
  const yearChunks = afterPlan
    .split(/(?=YEAR\s*\d+)/gi)
    .map(s => s.trim())
    .filter(Boolean);

  const years: Year[] = yearChunks.map(chunk => {
    const label = chunk.match(/YEAR\s*\d+/i)?.[0]?.toUpperCase() ?? "YEAR";
    const termMatches = chunk
      .split(/\s(?=(Fall|Spring|Summer|Winter)\s*\(\d+\s*cr\))/gi)
      .filter(Boolean);

    const terms: Term[] = [];
    for (let i = 0; i < termMatches.length; i += 2) {
      const name = termMatches[i];
      const body = termMatches[i + 1] ?? "";
      const items = splitCourses(body);
      if (name) terms.push({ name, items });
    }

    if (terms.length === 0) {
      const items = splitCourses(chunk);
      if (items.length) terms.push({ name: "Courses", items });
    }
    return { label, terms };
  });

  // Generic named sections (Core Courses, Electives, ...)
  const sections: Section[] = [];
  const sectionTitles = [
    "Core Courses",
    "Degree Requirements",
    "Program Structure",
    "Electives",
    "Concentrations",
    "Sample 4-Year Plan",
  ];

  for (const title of sectionTitles) {
    const re = new RegExp(
      `${title}\\s*:?(.*?)(?=\\b(${sectionTitles.join(
        "|"
      )})\\b:?|\\b(Spring|Fall|Summer|Winter)\\s+\\d{4}|$)`,
      "i"
    );
    const m = clean.match(re);
    if (m) {
      const items = splitCourses(m[1]);
      if (items.length) sections.push({ title, items });
    }
  }

  // Semester headers like "Spring 2026 ...", "Fall 2027 ..."
  const semesters: Section[] = [];
  const semRe = /(Spring|Fall|Summer|Winter)\s+\d{4}.*?(?=(Spring|Fall|Summer|Winter)\s+\d{4}|$)/gi;
  const semMatches = clean.match(semRe) || [];
  for (const block of semMatches) {
    const title = (block.match(/^(Spring|Fall|Summer|Winter)\s+\d{4}/i)?.[0] || "Semester").trim();
    const body = block.replace(/^((Spring|Fall|Summer|Winter)\s+\d{4})/i, "");
    const items = splitCourses(body);
    if (items.length) semesters.push({ title, items });
  }

  return { framework, years, sections, semesters };
}

function EmojiForTerm(termName: string) {
  if (/spring/i.test(termName)) return <span className="mr-2">🌸</span>;
  if (/fall/i.test(termName)) return <span className="mr-2">🍂</span>;
  if (/summer/i.test(termName)) return <span className="mr-2">🌞</span>;
  if (/winter/i.test(termName)) return <span className="mr-2">❄️</span>;
  return <span className="mr-2">📘</span>;
}

/* =============== CourseList Helper =============== */
function CourseList({
  items,
}: {
  items: string[];
}) {
  // Group items by "type" if there's a colon (e.g., "Lab: ...")
  const groups: { label?: string; courses: string[] }[] = [];
  let lastGroup: { label?: string; courses: string[] } | null = null;

  items.forEach((item) => {
    const match = item.match(/^([\w\s/-]+):\s*(.+)$/);
    if (match) {
      groups.push({ label: match[1], courses: [match[2]] });
      lastGroup = null;
    } else if (lastGroup && !item.match(/^([\w\s/-]+):\s*(.+)$/)) {
      lastGroup.courses.push(item);
    } else {
      groups.push({ label: undefined, courses: [item] });
      lastGroup = groups[groups.length - 1];
    }
  });

  if (groups.length === 0) {
    return <ul className="mt-1 text-gray-900 text-base leading-7"><li>No courses</li></ul>;
  }

  // Add more vibrant course chips
  return (
    <ul className="mt-1 text-gray-900 text-base leading-7 flex flex-col gap-2">
      {groups.map((group, gIdx) =>
        group.label ? (
          <li key={gIdx}>
            <span className="font-semibold text-blue-800">{group.label}:</span>
            <ul className="ml-4 list-[circle] text-[15px]">
              {group.courses.map((c, i) => (
                <li
                  key={i}
                  className="bg-gradient-to-r from-blue-100 via-purple-100 to-pink-100 rounded px-2 py-1 mb-1 border border-blue-200/60 shadow-sm font-medium text-blue-900"
                >
                  {c}
                </li>
              ))}
            </ul>
          </li>
        ) : (
          group.courses.map((c, i) => (
            <li
              key={`${gIdx}-${i}`}
              className="bg-gradient-to-r from-blue-100 via-purple-100 to-pink-100 rounded px-2 py-1 border border-blue-200/60 shadow-sm font-medium text-blue-900"
            >
              {c}
            </li>
          ))
        )
      )}
    </ul>
  );
}

// ========================= Fancy Navbar =========================
function Navbar() {
  return (
    <nav className="w-full fixed top-0 left-0 z-40 bg-white/80 backdrop-blur shadow-md border-b border-blue-100 animate-fadein">
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Image
            src="https://img.icons8.com/officel/48/compass.png"
            width={38}
            height={38}
            alt="Academic GPS logo"
            className="rounded-full shadow-md bg-gradient-to-r from-blue-200 to-purple-100"
            priority
          />
          <span className="text-2xl font-bold text-blue-700 tracking-tight logo-font">Academic GPS</span>
        </div>
        <div className="hidden sm:flex gap-7 font-semibold text-blue-600 tracking-wide text-base">
          <a href="#" className="hover:text-blue-900 transition">Dashboard</a>
          <a href="#" className="hover:text-blue-900 transition">About</a>
          <a href="#" className="hover:text-blue-900 transition">Help</a>
        </div>
        <div className="flex sm:hidden">
          <button className="text-blue-600 hover:text-blue-800">☰</button>
        </div>
      </div>
    </nav>
  );
}

// Small fade-in keyframes (if you don't have Tailwind animation utilities configured)
const fadeInStyle = `
  @keyframes fadein { from { opacity: 0; transform: translateY(12px);} to { opacity: 1; transform: none;}}
  .animate-fadein { animation: fadein .45s cubic-bezier(.75,0,.35,1) both; }
  .logo-font { font-family:sans-serif; letter-spacing: -0.01em;}
`;

import React, { useState as useAccordionState, ReactNode } from "react";
type AccordionProps = {
  title: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
};
function Accordion({ title, children, defaultOpen = false }: AccordionProps) {
  const [open, setOpen] = useAccordionState(defaultOpen);
  return (
    <div className="mb-2 rounded-md border bg-white/95 shadow">
      <button
        type="button"
        className="w-full text-left flex items-center justify-between px-4 py-3 cursor-pointer focus:outline-none group"
        onClick={() => setOpen((o: boolean) => !o)}
        aria-expanded={open}
      >
        <span className="font-semibold text-base text-blue-900 flex items-center">{title}</span>
        <span
          className={
            "transition-transform duration-200 ml-2 text-blue-600 text-lg group-hover:text-purple-600 " +
            (open ? "rotate-90" : "")
          }
        >
          ▶
        </span>
      </button>
      <div
        className={
          "overflow-hidden transition-all duration-300 bg-blue-50/40 border-t border-blue-100 " +
          (open ? "max-h-[2000px] py-3 px-4" : "max-h-0 py-0 px-4")
        }
        style={open ? {} : undefined}
      >
        {open && children}
      </div>
    </div>
  );
}

// ===================== Nice Dashboard Layout =====================
function Dashboard({
  children,
  left,
  right,
}: {
  children: React.ReactNode;
  left?: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <div className="w-full max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-6 py-10 mt-[84px] animate-fadein">
      <div className="hidden md:block md:col-span-2">{left}</div>
      <main className="col-span-1 md:col-span-8">{children}</main>
      <div className="hidden md:block md:col-span-2">{right}</div>
    </div>
  );
}

// ========================= Page =========================
export default function Home() {
  const [school, setSchool] = useState("");
  const [curriculum, setCurriculum] = useState("Not Selected");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const getCurriculum = async () => {
    setError(null);
    setLoading(true);
    setCurriculum("Loading...");
    try {
      const response = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ school }),
      });
      const data = await response.json();

      if (!response.ok) {
        setCurriculum("Not Selected");
        setError(data?.error?.message || JSON.stringify(data?.error) || "Unknown error");
        return;
      }

      // Handle both Responses API and Chat Completions shapes
      const content =
        data?.output ||
        data?.output_text ||
        data?.choices?.[0]?.message?.content ||
        "No curriculum returned";

      setCurriculum(content);
    } catch (err: any) {
      setCurriculum("Not Selected");
      setError(err?.message || "Failed to fetch curriculum");
    } finally {
      setLoading(false);
    }
  };

  const parsed = useMemo(() => parseCurriculum(curriculum), [curriculum]);
  const hasAnyContent =
    curriculum !== "Not Selected" &&
    curriculum !== "Loading..." &&
    (parsed.years.length > 0 ||
      parsed.sections.length > 0 ||
      parsed.semesters.length > 0);

  return (
    <div className="font-sans min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
      <style>{fadeInStyle}</style>
      <Navbar />

      <Dashboard
        left={
          <div className="sticky top-28 space-y-8">
            <div className="rounded-2xl bg-gradient-to-br from-blue-100 to-purple-50 p-4 shadow-sm border border-blue-200 flex items-center gap-2">
              <Image
                src="https://img.icons8.com/officel/48/compass.png"
                width={34}
                height={34}
                alt="compass accent"
                className="rounded-full"
                priority
              />
              <div>
                <div className="font-bold text-blue-900">Academic GPS</div>
                <div className="text-xs text-blue-600">
                  Your roadmap to degree completion, powered by AI.
                </div>
              </div>
            </div>
            <div className="hidden md:block">
              <div className="bg-purple-50/70 border border-purple-100 p-3 rounded-xl text-xs text-purple-900 shadow">
                <b className="block mb-1">Tips</b>
                <ul className="list-disc ml-4 text-purple-700 space-y-1">
                  <li>Enter your school and education level.</li>
                  <li>Get a breakdown of degree requirements and semesters.</li>
                  <li>Use the dashboard for quick navigation.</li>
                </ul>
              </div>
            </div>
          </div>
        }
        right={
          <div className="sticky top-28 space-y-4">
            <div className="bg-gradient-to-br from-blue-200/50 to-pink-100/60 border border-pink-100 p-4 rounded-xl shadow">
              <span className="block font-semibold text-blue-700 mb-2">Need Help?</span>
              <a href="#" className="text-blue-600 hover:underline text-sm">Contact Support</a>
              <br />
              <a href="#" className="text-pink-500 hover:underline text-sm">Request Feature</a>
            </div>
            <div className="bg-gradient-to-r from-blue-100 via-purple-100 to-pink-100 border border-purple-100 rounded-xl p-3 text-xs text-blue-900 font-medium shadow">
              <span role="img" aria-label="info" className="mr-2">🚩</span>
              <span>Academic GPS is in beta. Not all curricula may be perfect yet!</span>
            </div>
          </div>
        }
      >
        {/* Main dashboard content */}
        <section className="flex flex-col items-center justify-center gap-6 w-full max-w-5xl animate-fadein mx-auto">
          <div className="w-full flex justify-center">
            <Image
              src="https://techafricanews.com/wp-content/uploads/2025/08/gpt-5.png"
              alt="Academic GPS illustration"
              width={520}
              height={308}
              className="mb-1 drop-shadow-xl rounded-2xl border-4 border-blue-200"
              priority
            />
          </div>

          <h1 className="sm:text-5xl text-3xl font-extrabold text-center bg-gradient-to-r from-blue-700 via-purple-700 to-pink-600 bg-clip-text text-transparent drop-shadow-md mb-2 pt-2">
            Smart Academic Advisor Dashboard
          </h1>
          <h2 className="text-xl font-semibold text-center text-blue-900">
            Our Academic GPS — <span className="bg-pink-200 px-2 rounded text-pink-700">Navigate Every Course with Confidence.</span>
          </h2>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 w-full mx-auto rounded-lg p-4 text-center bg-gradient-to-r from-blue-100 via-purple-100 to-pink-100 border-2 border-blue-100 shadow">
            <input
              type="text"
              placeholder="Enter your school and education level"
              className="border-2 border-blue-300 rounded-md px-4 py-3 w-full text-center focus:outline-none focus:border-pink-500 font-medium text-blue-800 bg-white/90 shadow"
              value={school}
              onChange={(e) => setSchool(e.target.value)}
            />
            <button
              className="bg-gradient-to-r from-blue-600 to-pink-500 hover:from-blue-700 hover:to-pink-700 transition text-white rounded-md px-6 py-3 font-bold shadow-lg tracking-tight disabled:opacity-60"
              onClick={getCurriculum}
              disabled={loading || !school.trim()}
            >
              {loading ? (
                <span>
                  <span className="inline-block animate-spin align-middle mr-2 border-2 border-white border-t-transparent rounded-full h-5 w-5"></span>
                  Getting...
                </span>
              ) : (
                <>
                  <span className="mr-1">🎯</span> Get Curriculum
                </>
              )}
            </button>
          </div>

          {error && (
            <div className="bg-gradient-to-r from-red-100 via-pink-100 to-orange-100 border-l-4 border-red-500 text-red-800 p-4 rounded-md w-full max-w-xl shadow-md">
              <strong>Error:</strong> {error}
            </div>
          )}

          {/* ===== Framework (optional) ===== */}
          {parsed.framework && (
            <Accordion title="📚 University Curriculum Framework" defaultOpen>
              <p className="text-gray-700 leading-7">{parsed.framework}</p>
            </Accordion>
          )}

          {/* ===== Named Sections (e.g., Core Courses) ===== */}
          {parsed.sections.length > 0 && (
            <div className="mt-4 w-full space-y-4">
              {parsed.sections.map((s, i) => (
                <div
                  key={i}
                  className="rounded-2xl border bg-gradient-to-r from-blue-100 via-purple-50 to-pink-50 p-5 shadow-lg hover:shadow-blue-200 transition"
                >
                  <h4 className="text-lg font-bold text-blue-700 mb-3 border-l-4 border-blue-400 pl-2 bg-blue-50/40 inline-block rounded">
                    {s.title}:
                  </h4>
                  <CourseList items={s.items} />
                </div>
              ))}
            </div>
          )}

          {/* ===== Semester Blocks (e.g., Spring 2026) ===== */}
          {parsed.semesters.length > 0 && (
            <div className="mt-4 w-full space-y-4">
              {parsed.semesters.map((s, i) => (
                <div
                  key={i}
                  className="rounded-2xl border bg-gradient-to-r from-pink-50 to-blue-50 p-5 shadow-sm hover:shadow-pink-100 transition"
                >
                  <h4 className="text-lg font-semibold mb-3 text-pink-700 flex items-center">
                    {EmojiForTerm(s.title)}
                    {s.title}
                  </h4>
                  <CourseList items={s.items} />
                </div>
              ))}
            </div>
          )}

          {/* ===== Fallbacks ===== */}
          {!hasAnyContent && !error && curriculum === "Loading..." && (
            <div className="flex justify-center mt-8">
              <div className="w-12 h-12 border-4 border-pink-300 border-t-transparent rounded-full animate-spin" />
            </div>
          )}
          {!hasAnyContent &&
            !error &&
            curriculum !== "Not Selected" &&
            curriculum !== "Loading..." && (
              <div className="mt-8 bg-gradient-to-l from-blue-50 via-purple-50 to-pink-50 shadow-md rounded-2xl p-6 w-full text-left max-w-5xl border">
                <h3 className="text-xl font-bold text-blue-700 mb-4">
                  Curriculum for <span className="text-pink-600">{school || "Selected School"}</span>
                </h3>
                <div className="text-gray-700 leading-relaxed whitespace-pre-wrap">
                  {curriculum}
                </div>
              </div>
            )}
          {curriculum === "Not Selected" && !error && (
            <div className="text-gray-400 mt-8 tracking-normal text-lg">
              <span className="block mb-2 text-3xl animate-fadein">🎓</span>
              <span>
                No curriculum selected yet. Enter your school and click{" "}
                <b className="text-blue-700">Get Curriculum</b>.
              </span>
            </div>
          )}
        </section>
      </Dashboard>
    </div>
  );
}
