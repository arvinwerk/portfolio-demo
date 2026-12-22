import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseRecruiterSheet, RecruiterSheetError } from "./recruiter-sheet";

const sheet = `naam: Noor Linden
rol: frontend developer
woonplaats: Kadewijk
opleiding: informatica aan de Voorbeeld Hogeschool, afgerond in 2015
geboren: 1993-04-18
interfaces-sinds: 2015-08-03
nu: sinds 2023 onder de naam Atelier Linden
werkgever: Atelier Linden | sinds 2023 | frontend developer
vaardigheid: Angular
vaardigheid: Laravel
project: Circuit Meridiaan | Baan VIP | Angular, Laravel
contact: noor.linden@example.com
github: example.com/demo/noor-linden
`;

describe("parseRecruiterSheet", () => {
  it("leest het blad uit de checkout", () => {
    const facts = parseRecruiterSheet(readFileSync(path.join(process.cwd(), "content/rag/recruiter.txt"), "utf8"));
    expect(facts.name).toBe("Arvin Sokarijo");
    expect(facts.residence).toBe("Oranjewoud, in de buurt van Heerenveen");
    expect(facts.projects.find((project) => project.client === "We-Invite")?.stack).toEqual(["Laravel", "Angular"]);
    expect(facts.employers.map((employer) => employer.name)).toEqual([
      "Van Meijel Automatisering",
      "Achmea",
      "Webavance",
      "One-stop-webshop",
    ]);
  });

  it("weigert een onvolledig blad", () => {
    expect(parseRecruiterSheet(sheet.replace("geboren: 1993-04-18\n", "")).bornOn).toBeNull();
    expect(() => parseRecruiterSheet(sheet.replace("1993-04-18", "1993-13-40"))).toThrow(RecruiterSheetError);
    expect(() => parseRecruiterSheet(`${sheet}project: Alleen een naam\n`)).toThrow(RecruiterSheetError);
    expect(() => parseRecruiterSheet(`${sheet}werkgever: Alleen een naam\n`)).toThrow(RecruiterSheetError);
    expect(() => parseRecruiterSheet(`${sheet}onbekend: iets\n`)).toThrow(RecruiterSheetError);
  });

  it("slaat commentaar en lege regels over", () => {
    const facts = parseRecruiterSheet(`# demo\n\n${sheet}`);
    expect(facts.name).toBe("Noor Linden");
    expect(facts.skills).toEqual(["Angular", "Laravel"]);
    expect(facts.employers).toEqual([{ name: "Atelier Linden", period: "sinds 2023", role: "frontend developer" }]);
  });

  it("houdt een blad zonder werkgever leesbaar", () => {
    const facts = parseRecruiterSheet(sheet.replace("werkgever: Atelier Linden | sinds 2023 | frontend developer\n", ""));
    expect(facts.employers).toEqual([]);
  });
});
