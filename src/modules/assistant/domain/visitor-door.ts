export type VisitorDoor = "recruiter" | "acquaintance" | "stranger";

export type DoorOpening = {
  id: VisitorDoor;
  label: string;
  hint: string;
  line: string;
  prompt: string;
  placeholder: string;
  question?: string;
};

export const WINDOW_TITLE = "Stel een vraag";

export const WINDOW_INTRO = "Antwoorden gaan over dit demoprofiel.";

export const DOOR_QUESTION = "Hoe wil je beginnen?";

export const WAIT_REPLY = "Ik zoek het antwoord.";

export const WAIT_PLACEHOLDER = "Even geduld…";

export const RECRUITER_PROMPT = "Welke vaardigheden of welk soort werk zoek je?";

export const RECRUITER_PLACEHOLDER = "Bijvoorbeeld Angular";

export const ACQUAINTANCE_PROMPT = "Ik vertel waar ik nu werk en wat ik doe.";

export const ACQUAINTANCE_QUESTION = "Waar werk je nu en wat doe je?";

const SKILL_ASK = /\b(kun je|kan je|ken je|beheers je|ervaring met|werk je met|programmeren)\b/i;

export function recruiterQuestion(text: string): string {
  const trimmed = text.trim();
  if (trimmed.endsWith("?") || SKILL_ASK.test(trimmed)) {
    return trimmed;
  }
  return `Kun je ook ${trimmed}?`;
}

export function strangerPrompt(name: string): string {
  return `Hoi, ik ben ${name}. Waar kan ik je mee helpen?`;
}

export function givenName(fullName: string): string {
  const [name] = fullName.trim().split(/\s+/);
  return name && name.length > 0 ? name : "deze developer";
}

export function visitorDoors(fullName: string): readonly DoorOpening[] {
  const name = givenName(fullName);
  return [
    {
      id: "recruiter",
      label: "Ik zoek een developer",
      hint: "Voor een rol",
      line: "Noem de vaardigheden. Ik zeg of ze in het profiel staan.",
      prompt: RECRUITER_PROMPT,
      placeholder: RECRUITER_PLACEHOLDER,
    },
    {
      id: "acquaintance",
      label: `Ik ken ${name} al`,
      hint: "Bijpraten",
      line: "Vraag waar ik nu werk en wat ik doe.",
      prompt: ACQUAINTANCE_PROMPT,
      placeholder: "Stel gerust nog een vraag",
      question: ACQUAINTANCE_QUESTION,
    },
    {
      id: "stranger",
      label: "Ik kijk rond",
      hint: "Eerste indruk",
      line: "Lees een korte groet en stel daarna zelf een vraag.",
      prompt: strangerPrompt(name),
      placeholder: "Typ je vraag",
    },
  ];
}
