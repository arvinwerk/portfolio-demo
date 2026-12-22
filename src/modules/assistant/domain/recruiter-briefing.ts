import { formatDutchDate, fullYearsBetween } from "./iso-date";
import type { RecruiterFacts } from "./recruiter-facts";

export function recruiterBriefing(facts: RecruiterFacts, now: Date): string {
  const projects = facts.projects
    .map((project) => `${project.client}, ${project.title}. Stack: ${project.stack.join(", ")}.`)
    .join("\n");

  const lines = [
    `Feiten op ${formatDutchDate(now)}:`,
    `Naam: ${facts.name}`,
    `Rol: ${facts.role}`,
    `Woonplaats: ${facts.residence}`,
  ];
  if (facts.education) {
    lines.push(`Opleiding: ${facts.education}`);
  }
  if (facts.bornOn) {
    lines.push(`Geboren: ${formatDutchDate(facts.bornOn)}`, `Leeftijd: ${fullYearsBetween(now, facts.bornOn)} jaar`);
  }
  lines.push(
    `Interfaces sinds: ${formatDutchDate(facts.interfacesSince)}`,
    `Jaren interfaces: ${fullYearsBetween(now, facts.interfacesSince)}`,
    `Werk nu: ${facts.currentWork}`,
  );
  if (facts.employers.length > 0) {
    lines.push("Werkgevers:");
    for (const employer of facts.employers) {
      lines.push(`${employer.name}, ${employer.period}. ${employer.role}.`);
    }
  }
  lines.push(
    `Vaardigheden: ${facts.skills.join(", ")}`,
    "Projecten:",
    projects,
    `Contact: ${facts.contact}`,
    `GitHub: ${facts.github}`,
    "Niet aanwezig: salaris, tarief, loon, beschikbaarheid, opzegtermijn, ingangsdatum.",
  );

  return lines.join("\n");
}
