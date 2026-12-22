import type { RecruiterEmployer } from "./recruiter-facts";

const WORKPLACE_TOPIC = /\b(werkervaring|werkverleden|loopbaan|carriere|carrière|werkgevers?)\b/i;
const WORKED_WHERE = /\b(waar|bij wie)\b/i;
const WORKED = /\bgewerkt\b/i;

export function asksAboutWorkplaces(question: string): boolean {
  const text = question.trim().toLowerCase();
  if (text.length === 0) {
    return false;
  }
  if (WORKPLACE_TOPIC.test(text)) {
    return true;
  }
  return WORKED_WHERE.test(text) && WORKED.test(text);
}

export function workHistoryAnswer(employers: readonly RecruiterEmployer[]): string | null {
  const [current, ...earlier] = employers;
  if (!current) {
    return null;
  }

  const sentences = [`Ik werk ${spokenPeriod(current.period)} bij ${current.name}, als ${current.role}.`];
  for (const job of earlier) {
    sentences.push(`Daarvoor zat ik bij ${job.name}, ${spokenEarlierPeriod(job.period)}, als ${job.role}.`);
  }
  return sentences.join(" ");
}

function spokenPeriod(period: string): string {
  return /^(sinds|vanaf)\b/i.test(period) ? period : `sinds ${period}`;
}

function spokenEarlierPeriod(period: string): string {
  return /^(van|vanaf|sinds)\b/i.test(period) ? period : `van ${period}`;
}
