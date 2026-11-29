import { paragraphs, type Finding } from "./models";

type LocatedFinding = {
  finding: Finding;
  paragraph: number;
  start: number;
  end: number;
  proofreading: boolean;
};

export function locateReportFindings(essay: string, findings: Finding[], proofreading: Finding[] = []) {
  const blocks = paragraphs(essay);
  const located: LocatedFinding[] = [];
  for (const [group, notes] of [findings, proofreading].entries()) {
    for (const finding of notes) {
      if (!finding.evidence.trim()) continue;
      const candidates = blocks.flatMap((block, index) => {
        const paragraph = index + 1;
        if (finding.paragraph && finding.paragraph !== paragraph) return [];
        const start = finding.offset ?? block.indexOf(finding.evidence);
        const end = start + finding.evidence.length;
        if (start < 0 || block.slice(start, end) !== finding.evidence) return [];
        if (finding.offset === undefined && block.lastIndexOf(finding.evidence) !== start) return [];
        return [{ finding, paragraph, start, end, proofreading: group === 1 }];
      });
      if (candidates.length === 1) located.push(candidates[0]);
    }
  }
  located.sort((a, b) => a.paragraph - b.paragraph || a.start - b.start || a.end - b.end);
  return located.map((item, index) => ({ ...item, number: index + 1 }));
}

export type ReportAnnotation = ReturnType<typeof locateReportFindings>[number];

export function splitAnnotatedText(text: string, notes: ReportAnnotation[]) {
  const boundaries = [...new Set([0, text.length, ...notes.flatMap(({ start, end }) => [start, end])])].sort((a, b) => a - b);
  return boundaries.slice(1).map((end, i) => ({
    start: boundaries[i],
    text: text.slice(boundaries[i], end),
    active: notes.filter((note) => note.start < end && note.end >= end)
      .sort((a, b) => (a.end - a.start) - (b.end - b.start) || Number(b.proofreading) - Number(a.proofreading)),
    ending: notes.filter((note) => note.end === end),
  }));
}

const transitions = /\b(?:on the other hand|on the one hand|in addition|in contrast|for (?:example|instance)|as a result|in (?:conclusion|summary)|in other words|even though|in spite of|similarly|nevertheless|nonetheless|consequently|furthermore|moreover|therefore|however|although|whereas|despite|instead|finally|firstly|secondly)\b/gi;
const common = new Set("about after also another because been before being between both could does each from have here into just many might more most much must only other ours over same should some such than that their them then there these they this those through very want well were what when where which while whom will with would your".split(" "));

export function reportTextMetrics(essay: string) {
  const linking = essay.match(transitions) ?? [];
  const frequency = new Map<string, number>();
  for (const word of essay.toLowerCase().match(/\b[a-z]{4,}\b/g) ?? []) {
    if (!common.has(word)) frequency.set(word, (frequency.get(word) ?? 0) + 1);
  }
  const repetition = [...frequency].filter(([, count]) => count >= 3).sort((a, b) => b[1] - a[1]);
  return { linking, repetition };
}
