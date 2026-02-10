const UNSAFE_CHARS = /[\\/:*?"<>|#^[\]]/g;

export function sanitizeFilename(name: string): string {
  return name.replace(UNSAFE_CHARS, "_").replace(/\s+/g, " ").trim();
}

export function fuzzyMatch(query: string, target: string): boolean {
  const q = query.toLowerCase();
  const t = target.toLowerCase();
  let qi = 0;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      qi++;
    }
  }
  return qi === q.length;
}

export function fuzzyScore(query: string, target: string): number {
  const q = query.toLowerCase();
  const t = target.toLowerCase();

  if (t === q) return 100;
  if (t.startsWith(q)) return 90;
  if (t.includes(q)) return 70;

  let score = 0;
  let qi = 0;
  let prevMatchIndex = -2;

  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      score += 10;
      if (ti === prevMatchIndex + 1) {
        score += 5;
      }
      if (ti === 0 || t[ti - 1] === " " || t[ti - 1] === "-") {
        score += 3;
      }
      prevMatchIndex = ti;
      qi++;
    }
  }

  if (qi < q.length) return 0;
  return score;
}
