import { beforeEach, describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { createAppTestRouter } from "@/test/appRouter";
import LandingView from "../views/LandingView.vue";

const guide = vi.hoisted(() => ({ published: false }));
vi.mock("@/modules/help/guide/published", () => ({
  get GUIDE_PUBLISHED() {
    return guide.published;
  },
}));

async function guideLinks() {
  const router = createAppTestRouter();
  await router.push("/");
  const wrapper = mount(LandingView, { global: { plugins: [router] } });
  return wrapper.findAll("a[href='/documentacao']");
}

describe("landing links to the guide", () => {
  beforeEach(() => {
    guide.published = false;
  });

  it("stay hidden while the guide is not published", async () => {
    expect(await guideLinks()).toHaveLength(0);
  });

  it("appear in the menu and in the footer once it is published", async () => {
    guide.published = true;
    const links = await guideLinks();
    expect(links.map((link) => link.text())).toEqual(["Documentação", "Documentação"]);
    expect(links.map((link) => link.classes()[0])).toEqual(["nav-link", "footer-link"]);
  });
});
