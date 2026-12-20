import { describe, expect, it } from "vitest";
import {
  ACQUAINTANCE_PROMPT,
  ACQUAINTANCE_QUESTION,
  DOOR_QUESTION,
  RECRUITER_PROMPT,
  WAIT_PLACEHOLDER,
  WAIT_REPLY,
  WINDOW_INTRO,
  WINDOW_TITLE,
  givenName,
  recruiterQuestion,
  strangerPrompt,
  visitorDoors,
} from "./visitor-door";

describe("visitorDoors", () => {
  const doors = visitorDoors("Noor Linden");

  it("zet de voornaam in de ingang van iemand die de persoon kent", () => {
    expect(givenName("Noor Linden")).toBe("Noor");
    expect(givenName("Noor")).toBe("Noor");
    expect(givenName("  ")).toBe("deze developer");
    expect(doors.map((door) => door.label)).toEqual(["Ik zoek een developer", "Ik ken Noor al", "Ik kijk rond"]);
    expect(doors.map((door) => door.line)).toEqual([
      "Noem de vaardigheden. Ik zeg of ze in het profiel staan.",
      "Vraag waar ik nu werk en wat ik doe.",
      "Lees een korte groet en stel daarna zelf een vraag.",
    ]);
  });

  it("houdt de venstertitel en de openingsvraag in gewone zinnen", () => {
    expect(WINDOW_TITLE).toBe("Stel een vraag");
    expect(WINDOW_INTRO).toBe("Antwoorden gaan over dit demoprofiel.");
    expect(DOOR_QUESTION).toBe("Hoe wil je beginnen?");
    expect(WAIT_REPLY).toBe("Ik zoek het antwoord.");
    expect(WAIT_PLACEHOLDER).toBe("Even geduld…");
  });

  it("geeft een recruiter de voorzet en wacht op het antwoord", () => {
    const recruiter = doors[0];
    expect(recruiter?.prompt).toBe(RECRUITER_PROMPT);
    expect(recruiter?.question).toBeUndefined();
  });

  it("vraagt voor een bekende naar het huidige werk", () => {
    expect(doors[1]?.prompt).toBe(ACQUAINTANCE_PROMPT);
    expect(doors[1]?.question).toBe(ACQUAINTANCE_QUESTION);
  });

  it("groet een onbekende met een vraag zonder verzoek aan de server", () => {
    const stranger = doors[2];
    expect(stranger?.prompt).toBe(strangerPrompt("Noor"));
    expect(stranger?.prompt).toBe("Hoi, ik ben Noor. Waar kan ik je mee helpen?");
    expect(stranger?.question).toBeUndefined();
  });

  it("maakt van een losse recruiterzin een vaardigheidsvraag", () => {
    expect(recruiterQuestion("Angular en Laravel")).toBe("Kun je ook Angular en Laravel?");
    expect(recruiterQuestion("  TypeScript  ")).toBe("Kun je ook TypeScript?");
    expect(recruiterQuestion("Kun je Vue?")).toBe("Kun je Vue?");
    expect(recruiterQuestion("Wie ben je?")).toBe("Wie ben je?");
  });
});
