import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import HelpView from "../views/HelpView.vue";

describe("HelpView", () => {
  it("shows the help page as in development", () => {
    const wrapper = mount(HelpView);
    expect(wrapper.find("h1").text()).toBe("Ajuda");
    expect(wrapper.find("[data-test='help-badge']").text()).toBe("Em desenvolvimento");
  });
});
