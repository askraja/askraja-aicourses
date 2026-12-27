// Addresses and data shared by the page, the Atom feed and the JSON export.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { getCollection } from 'astro:content';
import yaml from 'js-yaml';

export const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');

// One public address when the site is served from more than one place:
// CANONICAL_URL=https://www.organokov.com/projects/openunivcourses/ (defaults to this build's own address).
export const homeUrl = (site: URL | undefined) =>
  (import.meta.env.CANONICAL_URL ?? process.env.CANONICAL_URL ?? new URL(base, site).href).replace(/\/?$/, '/');

// getCollection() returns entries sorted by id; the lists are curated, so restore the file order.
// Paths are relative to the project root, where `astro build` runs.
const fileOrder = (path: string) =>
  new Map((yaml.load(readFileSync(path, 'utf8')) as { id: string }[]).map((e, i) => [e.id, i]));
const inFileOrder = <T extends { id: string }>(entries: T[], path: string) => {
  const order = fileOrder(path);
  return entries.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
};

export async function loadData() {
  const universities = inFileOrder(await getCollection('universities'), 'src/data/universities.yaml').map((u) => u.data);
  const courses = inFileOrder(await getCollection('courses'), 'src/data/courses.yaml').map((c) => c.data);
  const paths = inFileOrder(await getCollection('paths'), 'src/data/paths.yaml').map((p) => p.data);
  return { universities, courses, paths };
}

export type Course = Awaited<ReturnType<typeof loadData>>['courses'][number];
export const heading = (c: Course) => (c.code ? `${c.code}: ${c.title}` : c.title);

const TERM: Record<string, string> = { S: 'Spring', F: 'Fall', W: 'Winter', U: 'Summer' };

// New courses, and new editions of courses already listed, newest first: the "Recently added"
// list and the feed.
// When each course id first appeared in courses.yaml, from git history (seconds, plus a fraction
// that keeps the order inside one commit). Empty when git or its history is not available.
let addedAt: Map<string, number> | null = null;
function commitOrder() {
  if (addedAt) return addedAt;
  addedAt = new Map();
  try {
    const log = execFileSync('git', ['log', '--reverse', '--format=@@@%ct', '-p', '--unified=0', '--', 'src/data/courses.yaml'],
      { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
    let ts = 0, n = 0;
    for (const line of log.split('\n')) {
      if (line.startsWith('@@@')) { ts = Number(line.slice(3)); n = 0; continue; }
      const m = /^\+- id: (\S+)/.exec(line);
      if (m && !addedAt.has(m[1])) addedAt.set(m[1], ts + ++n / 1e6);
    }
  } catch { /* no git: same-day additions keep the order of courses.yaml */ }
  return addedAt;
}

export async function additions() {
  const { universities, courses } = await loadData();
  const short = new Map(universities.map((u) => [u.id, u.short]));
  const out: { date: string; key: string; course: string; title: string; summary: string }[] = [];
  for (const c of courses) {
    const uni = short.get(c.university.id);
    if (c.added) out.push({ date: c.added, key: c.id, course: c.id, title: `${uni} ${heading(c)}`, summary: c.description });
    for (const e of c.editions) {
      if (!e.added || c.added) continue;
      const when = e.term ? `${TERM[e.term]} ${e.year}` : `${e.year}`;
      const kind = e.video ? 'lecture videos' : 'course page';
      out.push({ date: e.added, key: `${c.id}-${e.video ? 'videos' : 'page'}-${e.year}${e.term ?? ''}`, course: c.id,
                 title: `${uni} ${heading(c)}: ${kind}, ${when}`, summary: `New ${kind} for ${when}.` });
    }
  }
  // Newest first; on the same day, the course committed last comes first (Raja, 2026-12-27).
  const at = commitOrder();
  return out.sort((a, b) => b.date.localeCompare(a.date) || (at.get(b.course) ?? 0) - (at.get(a.course) ?? 0));
}
