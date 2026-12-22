import { describe, expect, it } from "vitest";
import { asksAboutWorkplaces, workHistoryAnswer } from "./work-history";

const employers = [
  {
    name: "Van Meijel Automatisering",
    period: "sinds januari 2025",
    role: "senior Angular developer aan Metacom Calculatie",
  },
  {
    name: "Achmea",
    period: "oktober 2023 tot januari 2025",
    role: "lead frontend bij FBTO in Leeuwarden",
  },
  {
    name: "Webavance",
    period: "maart 2013 tot oktober 2023",
    role: "Full Stack Developer voor opdrachtgevers als Ziggo, Sanoma, We-Invite en Meander",
  },
] as const;

describe("asksAboutWorkplaces", () => {
  it("herkent een vraag naar werkplekken", () => {
    expect(asksAboutWorkplaces("waar heb je gewerkt")).toBe(true);
    expect(asksAboutWorkplaces("Waar heb je gewerkt?")).toBe(true);
    expect(asksAboutWorkplaces("Bij wie heb je gewerkt?")).toBe(true);
    expect(asksAboutWorkplaces("Wat is je werkervaring?")).toBe(true);
    expect(asksAboutWorkplaces("Noem je werkgevers.")).toBe(true);
    expect(asksAboutWorkplaces("Hoe ziet je loopbaan eruit?")).toBe(true);
  });

  it("laat een andere vraag bij het model", () => {
    expect(asksAboutWorkplaces("Waar werk je nu en wat doe je?")).toBe(false);
    expect(asksAboutWorkplaces("Wat is je huidige functie?")).toBe(false);
    expect(asksAboutWorkplaces("Kun je ook Angular?")).toBe(false);
    expect(asksAboutWorkplaces("Waar woon je?")).toBe(false);
    expect(asksAboutWorkplaces("Wie ben je?")).toBe(false);
    expect(asksAboutWorkplaces("   ")).toBe(false);
  });
});

describe("workHistoryAnswer", () => {
  it("noemt de werkgevers uit het blad, van nu terug in de tijd", () => {
    expect(workHistoryAnswer(employers)).toBe(
      "Ik werk sinds januari 2025 bij Van Meijel Automatisering, als senior Angular developer aan Metacom Calculatie. Daarvoor zat ik bij Achmea, van oktober 2023 tot januari 2025, als lead frontend bij FBTO in Leeuwarden. Daarvoor zat ik bij Webavance, van maart 2013 tot oktober 2023, als Full Stack Developer voor opdrachtgevers als Ziggo, Sanoma, We-Invite en Meander.",
    );
  });

  it("houdt sinds en vanaf zoals ze op het blad staan", () => {
    expect(
      workHistoryAnswer([{ name: "One-stop-webshop", period: "vanaf januari 2009", role: "front-end developer" }]),
    ).toBe("Ik werk vanaf januari 2009 bij One-stop-webshop, als front-end developer.");
  });

  it("geeft niets terug zonder werkgever", () => {
    expect(workHistoryAnswer([])).toBeNull();
  });
});
