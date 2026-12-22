import { expect, type Page, test } from "@playwright/test";
import { givenName, visitorDoors } from "../src/modules/assistant/domain/visitor-door";
import {
  assistantText,
  mockChat,
  openChat,
  postedTexts,
  sendChat,
  ACQUAINTANCE_PROMPT,
  ACQUAINTANCE_QUESTION,
  RECRUITER_PLACEHOLDER,
  RECRUITER_PROMPT,
  STREAM_HEADERS,
  WAIT_PLACEHOLDER,
  WAIT_REPLY,
  WINDOW_INTRO,
  WINDOW_TITLE,
  strangerPrompt,
  streamError,
} from "./helpers/chat";
import { portfolio } from "./helpers/content";
import { gotoPortfolio } from "./helpers/page";

const serverSentences = [
  { status: 400, error: "Een bericht is te lang." },
  { status: 400, error: "Dit gesprek is te lang. Begin opnieuw." },
  { status: 400, error: "Stuur een vraag." },
  { status: 400, error: "Ongeldig verzoek." },
  { status: 429, error: "Te veel berichten. Wacht even en probeer het opnieuw." },
  { status: 502, error: "Het antwoord lukte niet. Probeer het opnieuw." },
  { status: 413, error: "Het verzoek is te groot." },
] as const;

const firstName = givenName(portfolio.personal.fullName);

async function expectNoRequest(page: Page, action: () => Promise<void>) {
  const seen = page
    .waitForRequest((request) => request.url().includes("/api/chat") && request.method() === "POST", { timeout: 400 })
    .then(() => true, () => false);
  await action();
  expect(await seen).toBe(false);
}

test.describe("venster", () => {
  test.beforeEach(async ({ page }) => {
    await gotoPortfolio(page);
  });

  test("opent meteen met een vraag en sluit via knop, escape en de ronde knop", async ({ page }) => {
    const dialog = page.getByRole("dialog", { name: WINDOW_TITLE });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("aria-modal", "false");
    await expect(dialog.getByRole("heading", { name: WINDOW_TITLE })).toBeVisible();
    await expect(dialog.getByText(WINDOW_INTRO)).toBeVisible();
    await expect(dialog.getByText(strangerPrompt(firstName), { exact: true })).toBeVisible();
    await expect(dialog.getByRole("textbox", { name: "Bericht" })).toBeVisible();
    const greeting = await dialog.getByText(strangerPrompt(firstName), { exact: true }).boundingBox();
    const windowBox = await dialog.boundingBox();
    expect(greeting).not.toBeNull();
    expect(windowBox).not.toBeNull();
    expect(greeting!.y).toBeGreaterThanOrEqual(windowBox!.y);
    expect(greeting!.y + greeting!.height).toBeLessThanOrEqual(windowBox!.y + windowBox!.height + 1);
    await expect(dialog.getByRole("button", { name: "Ik zoek een developer" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: `Ik ken ${firstName} al` })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Ik kijk rond" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Chat sluiten" })).toHaveAttribute("aria-expanded", "true");

    await dialog.getByRole("button", { name: "Ik zoek een developer" }).click();
    await expect(dialog.getByText(RECRUITER_PROMPT, { exact: true })).toBeVisible();
    await expect(dialog.getByRole("textbox", { name: "Bericht" })).toHaveAttribute("placeholder", RECRUITER_PLACEHOLDER);
    await expect(dialog.getByRole("button", { name: "Ik zoek een developer" })).toHaveCount(0);
    await expect(dialog.getByText("Hoe wil je beginnen?")).toHaveCount(0);
    await expect(dialog.getByRole("textbox", { name: "Bericht" })).toBeFocused();

    await dialog.getByRole("button", { name: "Sluiten" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Stel een vraag over dit profiel.")).toBeVisible();

    await openChat(page);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await page.getByRole("button", { name: "Chat openen" }).click();
    await page.getByRole("button", { name: "Chat sluiten" }).click();
    await expect(page.getByRole("button", { name: "Chat openen" })).toHaveAttribute("aria-expanded", "false");
  });

  test("het venster blijft in de hoek en bedekt de pagina niet", async ({ page }) => {
    const doors = visitorDoors(portfolio.personal.fullName);
    const dialog = page.getByRole("dialog", { name: WINDOW_TITLE });
    const viewport = page.viewportSize();
    expect(viewport).not.toBeNull();
    await expect(dialog).toBeVisible();
    const box = await dialog.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeLessThan(viewport!.width - 24);
    expect(box!.height).toBeLessThan(viewport!.height - 24);
    expect(box!.x).toBeGreaterThan(8);
    await expect(page.locator("div.bg-ink\\/60")).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => document.body.style.position)).toBe("");
    expect(await page.evaluate(() => {
      window.scrollTo({ top: 600, behavior: "instant" });
      return window.scrollY;
    })).toBeGreaterThan(100);

    for (const door of doors) {
      await expect(dialog.getByRole("button", { name: door.label })).toBeVisible();
      await expect(dialog.getByText(door.line, { exact: true })).toHaveCount(door.id === "stranger" ? 1 : 0);
    }

    await dialog.getByRole("button", { name: doors[0]?.label ?? "Ik zoek een developer" }).click();
    await expect(dialog.getByText(doors[0]?.line ?? "", { exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: doors[0]?.label ?? "Ik zoek een developer" })).toHaveCount(0);
    const afterChoice = await dialog.boundingBox();
    expect(afterChoice).not.toBeNull();
    expect(afterChoice!.width).toBeLessThan(viewport!.width - 24);
    expect(afterChoice!.height).toBeLessThan(viewport!.height - 24);

    await dialog.getByRole("button", { name: "Sluiten" }).click();
    await expect(dialog).toBeHidden();
    expect(await page.evaluate(() => {
      window.scrollTo({ top: 600, behavior: "instant" });
      return window.scrollY;
    })).toBeGreaterThan(100);
  });

  test("wie de persoon kent krijgt het huidige werk als voorzet", async ({ page }) => {
    const bodies: { messages?: { parts?: { type?: string; text?: string }[] }[] }[] = [];
    await mockChat(page, async (route) => {
      bodies.push(route.request().postDataJSON());
      await route.fulfill({
        status: 200,
        headers: STREAM_HEADERS,
        body: assistantText("Ik werk sinds 2023 onder de naam Atelier Linden."),
      });
    });

    const dialog = page.getByRole("dialog", { name: WINDOW_TITLE });
    await dialog.getByRole("button", { name: `Ik ken ${firstName} al` }).click();

    await expect(dialog.getByText(ACQUAINTANCE_PROMPT, { exact: true })).toBeVisible();
    await expect(dialog.getByText(ACQUAINTANCE_QUESTION, { exact: true })).toBeVisible();
    await expect(dialog.getByText(ACQUAINTANCE_QUESTION, { exact: true })).toHaveClass(/ml-auto/);
    await expect(dialog.getByText("Ik werk sinds 2023 onder de naam Atelier Linden.", { exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: `Ik ken ${firstName} al` })).toHaveCount(0);
    expect(postedTexts(bodies[0] ?? {})).toEqual([ACQUAINTANCE_QUESTION]);
  });

  test("een recruiter houdt de eigen woorden als vaardigheidsvraag", async ({ page }) => {
    const bodies: { messages?: { parts?: { type?: string; text?: string }[] }[] }[] = [];
    await mockChat(page, async (route) => {
      bodies.push(route.request().postDataJSON());
      await route.fulfill({
        status: 200,
        headers: STREAM_HEADERS,
        body: assistantText("Ja. Angular staat bij de vaardigheden."),
      });
    });

    const dialog = page.getByRole("dialog", { name: WINDOW_TITLE });
    await dialog.getByRole("button", { name: "Ik zoek een developer" }).click();
    await sendChat(dialog, "Angular");

    await expect(dialog.getByText("Kun je ook Angular?", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Ja. Angular staat bij de vaardigheden.", { exact: true })).toBeVisible();
    expect(postedTexts(bodies[0] ?? {})).toEqual(["Kun je ook Angular?"]);
  });

  test("een bezoeker kan meteen een vraag typen zonder extra keuze", async ({ page }) => {
    await mockChat(page, async (route) => {
      await route.fulfill({
        status: 200,
        headers: STREAM_HEADERS,
        body: assistantText("Ik ben een frontend developer."),
      });
    });
    const dialog = page.getByRole("dialog", { name: WINDOW_TITLE });

    await expectNoRequest(page, async () => {
      await expect(dialog.getByText(strangerPrompt(firstName))).toBeVisible();
    });

    await sendChat(dialog, "Wie ben je?");
    await expect(dialog.getByText("Wie ben je?", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Ik ben een frontend developer.", { exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Ik zoek een developer" })).toHaveCount(0);
    await expect(dialog.getByText("Hoe wil je beginnen?")).toHaveCount(0);
  });

  test("een startkeuze maakt de volgende stap zichtbaar", async ({ page }) => {
    const dialog = page.getByRole("dialog", { name: WINDOW_TITLE });
    await dialog.getByRole("button", { name: "Ik zoek een developer" }).click();

    await expect(dialog.getByText(RECRUITER_PROMPT, { exact: true })).toBeVisible();
    await expect(dialog.getByText("Noem de vaardigheden. Ik zeg of ze in het profiel staan.", { exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Ik zoek een developer" })).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: `Ik ken ${firstName} al` })).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "Ik kijk rond" })).toHaveCount(0);
    await expect(dialog.getByText("Hoe wil je beginnen?")).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "Opnieuw beginnen" })).toBeVisible();
    await expect(dialog.getByRole("textbox", { name: "Bericht" })).toBeFocused();

    await dialog.getByRole("button", { name: "Opnieuw beginnen" }).click();
    await expect(dialog.getByText(strangerPrompt(firstName), { exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Ik zoek een developer" })).toBeVisible();
  });

  test("waar heb je gewerkt toont de werkgevers uit het profiel", async ({ page }) => {
    const answer =
      "Ik werk sinds januari 2025 bij Van Meijel Automatisering, als senior Angular developer aan Metacom Calculatie. Daarvoor zat ik bij Achmea, van oktober 2023 tot januari 2025, als lead frontend bij FBTO in Leeuwarden. Daarvoor zat ik bij Webavance, van maart 2013 tot oktober 2023, als Full Stack Developer voor opdrachtgevers als Ziggo, Sanoma, We-Invite en Meander.";
    await mockChat(page, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 800));
      await route.fulfill({
        status: 200,
        headers: STREAM_HEADERS,
        body: assistantText(answer),
      });
    });
    const dialog = await openChat(page);
    await sendChat(dialog, "waar heb je gewerkt");

    await expect(dialog.getByText("waar heb je gewerkt", { exact: true })).toBeVisible();
    await expect(dialog.getByText(WAIT_REPLY, { exact: true })).toBeVisible();
    await expect(dialog.getByText(answer, { exact: true })).toBeVisible();
    await expect(dialog.getByText("Ja, ik ben een Full stack developer.")).toHaveCount(0);
    await expect(dialog.getByText(WAIT_REPLY)).toHaveCount(0);
  });

  test("tijdens het wachten blijft de vraag in beeld met een bezig-bubbel", async ({ page }) => {
    await mockChat(page, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1_500));
      await route.fulfill({
        status: 200,
        headers: STREAM_HEADERS,
        body: assistantText("Ik ben een frontend developer."),
      });
    });
    const dialog = await openChat(page);
    await sendChat(dialog, "Wie ben je?");

    await expect(dialog.getByText("Wie ben je?", { exact: true })).toBeVisible();
    await expect(dialog.getByText(WAIT_REPLY, { exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Stop" })).toBeVisible();
    await expect(dialog.getByRole("textbox", { name: "Bericht" })).toBeDisabled();
    await expect(dialog.getByRole("textbox", { name: "Bericht" })).toHaveAttribute("placeholder", WAIT_PLACEHOLDER);
    await expect(dialog.getByRole("button", { name: "Ik zoek een developer" })).toHaveCount(0);

    await expect(dialog.getByText("Ik ben een frontend developer.", { exact: true })).toBeVisible();
    await expect(dialog.getByText(WAIT_REPLY)).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "Verstuur" })).toBeVisible();
  });

  test("een leeg of wit bericht gaat niet naar de server", async ({ page }) => {
    const dialog = await openChat(page);
    const field = dialog.getByRole("textbox", { name: "Bericht" });

    await expectNoRequest(page, async () => {
      await dialog.getByRole("button", { name: "Verstuur" }).click();
    });
    await expect(dialog.getByText(strangerPrompt(firstName))).toBeVisible();

    await field.fill("   ");
    await expectNoRequest(page, async () => {
      await dialog.getByRole("button", { name: "Verstuur" }).click();
    });
    await expect(field).toHaveValue("   ");
  });

  test("Shift+Enter voegt een regel toe en verstuurt niet", async ({ page }) => {
    const dialog = await openChat(page);
    const field = dialog.getByRole("textbox", { name: "Bericht" });
    await field.fill("eerste");
    await expectNoRequest(page, async () => {
      await field.press("Shift+Enter");
    });
    await expect(field).toHaveValue(/eerste\n/);
  });

  test("een vraag zonder configuratie toont de zin en niet de JSON", async ({ page }) => {
    let calls = 0;
    await mockChat(page, async (route) => {
      calls += 1;
      await route.continue();
    });
    const dialog = await openChat(page);
    await dialog.getByRole("textbox", { name: "Bericht" }).fill("Wie ben je?");
    await dialog.getByRole("button", { name: "Verstuur" }).click();

    await expect(dialog.getByText("Wie ben je?", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Wie ben je?", { exact: true })).toHaveClass(/ml-auto/);
    await expect(dialog.getByText("Zet AI_MODEL en AI_API_KEY.", { exact: true })).toBeVisible();
    await expect(dialog.getByText('{"error"')).toHaveCount(0);
    await expect(dialog.getByRole("textbox", { name: "Bericht" })).toHaveValue("");
    await expect(dialog.getByText(strangerPrompt(firstName))).toBeVisible();

    await sendChat(dialog, "En je opleiding?");
    await expect(dialog.getByText("En je opleiding?", { exact: true })).toBeVisible();
    expect(calls).toBe(2);
  });

  test("een antwoord blijft staan als het venster dicht en weer open gaat", async ({ page }) => {
    await mockChat(page, async (route) => {
      await route.fulfill({ status: 200, headers: STREAM_HEADERS, body: assistantText("Ik ben een demo.") });
    });
    const dialog = await openChat(page);
    await sendChat(dialog, "Wie ben je?");
    await expect(dialog.getByText("Ik ben een demo.", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Ik ben een demo.", { exact: true })).not.toHaveClass(/ml-auto/);

    await page.keyboard.press("Escape");
    await openChat(page);
    await expect(page.getByRole("dialog").getByText("Ik ben een demo.", { exact: true })).toBeVisible();
    await expect(page.getByRole("dialog").getByText("Wie ben je?", { exact: true })).toBeVisible();
  });

  test("een vervolgvraag stuurt het hele gesprek mee", async ({ page }) => {
    const bodies: { messages?: { parts?: { type?: string; text?: string }[] }[] }[] = [];
    await mockChat(page, async (route) => {
      bodies.push(route.request().postDataJSON());
      const text = bodies.length === 1 ? "Eerste antwoord." : "Tweede antwoord.";
      await route.fulfill({
        status: 200,
        headers: STREAM_HEADERS,
        body: assistantText(text, `antwoord-${bodies.length}`),
      });
    });
    const dialog = await openChat(page);
    await sendChat(dialog, "Eerste vraag");
    await expect(dialog.getByText("Eerste antwoord.", { exact: true })).toBeVisible();
    await sendChat(dialog, "Tweede vraag");
    await expect(dialog.getByText("Tweede antwoord.", { exact: true })).toBeVisible();

    expect(postedTexts(bodies[1] ?? {})).toEqual(["Eerste vraag", "Eerste antwoord.", "Tweede vraag"]);
  });

  test("een ruwe foutpagina wordt de vaste zin", async ({ page }) => {
    await mockChat(page, async (route) => {
      await route.fulfill({
        status: 502,
        contentType: "text/html",
        body: "<html><body>Error: secret stack at /home/ubuntu</body></html>",
      });
    });
    const dialog = await openChat(page);
    await sendChat(dialog, "Hoi");
    await expect(dialog.getByText("Het antwoord lukte niet. Probeer het opnieuw.", { exact: true })).toBeVisible();
    await expect(dialog.getByText(/secret stack/)).toHaveCount(0);
  });

  test("een fout in de stream toont de vaste zin", async ({ page }) => {
    await mockChat(page, async (route) => {
      await route.fulfill({
        status: 200,
        headers: STREAM_HEADERS,
        body: streamError("Het antwoord lukte niet. Probeer het opnieuw."),
      });
    });
    const dialog = await openChat(page);
    await sendChat(dialog, "Hoi");
    await expect(dialog.getByText("Het antwoord lukte niet. Probeer het opnieuw.", { exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Verstuur" })).toBeVisible();
  });

  for (const sentence of serverSentences) {
    test(`toont "${sentence.error}" bij status ${sentence.status}`, async ({ page }) => {
      await mockChat(page, async (route) => {
        await route.fulfill({
          status: sentence.status,
          contentType: "application/json",
          body: JSON.stringify({ error: sentence.error }),
        });
      });
      const dialog = await openChat(page);
      await sendChat(dialog, "Hoi");
      await expect(dialog.getByText(sentence.error, { exact: true })).toBeVisible();
      await expect(dialog.getByText('{"error"')).toHaveCount(0);
      await expect(dialog.getByText("Hoi", { exact: true })).toBeVisible();
      await expect(dialog.getByRole("button", { name: "Verstuur" })).toBeVisible();
    });
  }

  test("Stop breekt het antwoord af en een tweede enter wacht", async ({ page }) => {
    let calls = 0;
    let finish: () => void = () => undefined;
    const finished = new Promise<void>((resolve) => {
      finish = resolve;
    });
    await mockChat(page, async (route) => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 2_000));
      try {
        await route.fulfill({ status: 200, headers: STREAM_HEADERS, body: assistantText("Te laat.") });
      } catch {
        // Het verzoek is afgebroken.
      } finally {
        finish();
      }
    });

    const dialog = await openChat(page);
    const field = dialog.getByRole("textbox", { name: "Bericht" });
    await field.fill("Wie ben je?");
    await field.press("Enter");
    const stop = dialog.getByRole("button", { name: "Stop" });
    await expect(stop).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Verstuur" })).toHaveCount(0);
    await expect(dialog.getByText(WAIT_REPLY, { exact: true })).toBeVisible();
    await expect(field).toBeDisabled();
    await expect(field).toHaveAttribute("placeholder", WAIT_PLACEHOLDER);
    await field.press("Enter");
    await stop.click();
    await finished;
    expect(calls).toBe(1);
    await expect(field).toBeEnabled();
    await expect(dialog.getByText("Wie ben je?", { exact: true })).toBeVisible();
    await expect(dialog.getByText(WAIT_REPLY)).toHaveCount(0);
    await expect(dialog.getByText("Te laat.")).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "Verstuur" })).toBeVisible();
    await expect(dialog.getByText("Zet AI_MODEL en AI_API_KEY.")).toHaveCount(0);
  });
});

test.describe("onder de sm-grens", () => {
  test.use({ viewport: { width: 639, height: 844 } });

  test("het venster blijft in beeld en bedekt het smalle scherm niet", async ({ page }) => {
    await gotoPortfolio(page);
    const dialog = page.getByRole("dialog", { name: WINDOW_TITLE });
    const viewport = page.viewportSize();
    const box = await dialog.boundingBox();
    expect(viewport).not.toBeNull();
    expect(box).not.toBeNull();
    expect(box!.width).toBeLessThan(viewport!.width);
    expect(box!.height).toBeLessThan(viewport!.height);
    await expect(dialog.getByText(strangerPrompt(firstName), { exact: true })).toBeVisible();
    const greeting = await dialog.getByText(strangerPrompt(firstName), { exact: true }).boundingBox();
    const windowBox = await dialog.boundingBox();
    expect(greeting).not.toBeNull();
    expect(windowBox).not.toBeNull();
    expect(greeting!.y).toBeGreaterThanOrEqual(windowBox!.y - 1);
    expect(greeting!.y + greeting!.height).toBeLessThanOrEqual(windowBox!.y + windowBox!.height + 1);
    await expect.poll(() => page.evaluate(() => document.body.style.position)).toBe("");
  });

  test("tijdens het wachten blijven de vraag en de bezig-bubbel in beeld", async ({ page }) => {
    await mockChat(page, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1_500));
      await route.fulfill({
        status: 200,
        headers: STREAM_HEADERS,
        body: assistantText("Ik ben een frontend developer."),
      });
    });
    await gotoPortfolio(page);
    const dialog = page.getByRole("dialog", { name: WINDOW_TITLE });
    await sendChat(dialog, "Wie ben je?");

    const question = dialog.getByText("Wie ben je?", { exact: true });
    const waiting = dialog.getByText(WAIT_REPLY, { exact: true });
    await expect(question).toBeVisible();
    await expect(waiting).toBeVisible();
    const windowBox = await dialog.boundingBox();
    const questionBox = await question.boundingBox();
    const waitingBox = await waiting.boundingBox();
    expect(windowBox).not.toBeNull();
    expect(questionBox).not.toBeNull();
    expect(waitingBox).not.toBeNull();
    expect(questionBox!.y).toBeGreaterThanOrEqual(windowBox!.y);
    expect(waitingBox!.y + waitingBox!.height).toBeLessThanOrEqual(windowBox!.y + windowBox!.height + 1);
    await expect(dialog.getByRole("button", { name: "Ik kijk rond" })).toHaveCount(0);

    await expect(dialog.getByText("Ik ben een frontend developer.", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Ik ben een frontend developer.", { exact: true })).toBeVisible();
  });

  test("de kop opent de chat opnieuw en de ronde knop blijft bereikbaar", async ({ page }) => {
    await gotoPortfolio(page);
    const dialog = page.getByRole("dialog", { name: WINDOW_TITLE });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Sluiten" }).click();
    await expect(dialog).toBeHidden();

    const header = page.getByRole("button", { name: "Stel een vraag", exact: true });
    await expect(header).toBeVisible();
    await header.click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("textbox", { name: "Bericht" })).toBeFocused();

    const box = await dialog.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.width).toBeLessThanOrEqual(639);

    await sendChat(dialog, "Hoi");
    await expect(dialog.getByText("Zet AI_MODEL en AI_API_KEY.", { exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Chat openen" })).toBeVisible();
  });
});

test.describe("vanaf de sm-grens", () => {
  test.use({ viewport: { width: 640, height: 800 } });

  test("de ronde knop neemt het over van de kop", async ({ page }) => {
    await gotoPortfolio(page);
    await expect(page.getByRole("button", { name: "Stel een vraag", exact: true })).toBeHidden();
    await expect(page.getByRole("dialog", { name: WINDOW_TITLE })).toBeVisible();
    await page.getByRole("button", { name: "Sluiten", exact: true }).click();
    await openChat(page);
    await expect(page.getByRole("dialog", { name: WINDOW_TITLE })).toBeVisible();
  });
});
