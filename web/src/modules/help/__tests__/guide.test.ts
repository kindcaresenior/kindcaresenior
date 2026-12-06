// Every area of the guide goes through these checks, so a new one (TASK-755c)
// only needs to be added to GUIDE_AREAS and to the help messages.
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { messages as en } from "@/i18n/catalogs/en";
import { messages as ptBR } from "@/i18n/catalogs/pt-BR";
import { routes } from "@/router";
import { GUIDE_AREAS } from "../guide";

interface TopicTexts { title: string; steps: string[]; tip?: string; imageAlt?: string }
interface AreaTexts { title: string; summary: string; topics: Record<string, TopicTexts> }

const catalogs = {
  "pt-BR": ptBR.help.guide.areas as Record<string, AreaTexts>,
  en: en.help.guide.areas as Record<string, AreaTexts>,
};
const routeByName = new Map(routes.map((route) => [route.name, route]));

describe("guide structure", () => {
  it("uses each area and each anchor once", () => {
    expect(new Set(GUIDE_AREAS.map((area) => area.key)).size).toBe(GUIDE_AREAS.length);
    expect(new Set(GUIDE_AREAS.map((area) => area.id)).size).toBe(GUIDE_AREAS.length);
  });

  it.each(Object.entries(catalogs))("has no text without an area in %s", (_locale, areas) => {
    expect(Object.keys(areas).sort()).toEqual(GUIDE_AREAS.map((area) => area.key).sort());
  });

  describe.each(GUIDE_AREAS)("area $key", (area) => {
    it("points every topic to an existing screen", () => {
      for (const topic of area.topics) {
        const route = routeByName.get(topic.route);
        expect(route, topic.route).toBeDefined();
        // A narrower list can only hold roles that open the screen.
        if (topic.roles && route?.meta?.roles) {
          expect([route.meta.roles].flat(), topic.key).toEqual(expect.arrayContaining(topic.roles));
        }
      }
    });

    it.each(Object.entries(catalogs))("has all its texts in %s", (_locale, areas) => {
      const texts = areas[area.key];
      expect(texts?.title).toBeTruthy();
      expect(texts?.summary).toBeTruthy();
      expect(Object.keys(texts.topics).sort()).toEqual(area.topics.map((topic) => topic.key).sort());

      for (const topic of area.topics) {
        const topicTexts = texts.topics[topic.key];
        expect(topicTexts.title, topic.key).toBeTruthy();
        expect(topicTexts.steps.length, topic.key).toBeGreaterThanOrEqual(2);
        expect(topicTexts.steps.length, topic.key).toBeLessThanOrEqual(6);
        expect(topicTexts.steps.every((step) => step.trim() !== ""), topic.key).toBe(true);
        expect(Boolean(topicTexts.imageAlt), `${topic.key}: image and imageAlt go together`).toBe(Boolean(topic.image));
      }
    });

    it("only uses images that exist", () => {
      for (const { image } of area.topics) {
        if (!image) continue;
        expect(existsSync(`.${image.src}`) || existsSync(`public${image.src}`), image.src).toBe(true);
      }
    });
  });
});
