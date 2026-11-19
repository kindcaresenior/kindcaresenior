import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import AutocompleteInput from "../AutocompleteInput.vue";

type Option = { id: number; name: string };

function deferred() {
  let resolve!: (value: Option[]) => void;
  const promise = new Promise<Option[]>((res) => { resolve = res; });
  return { promise, resolve };
}

const options = (wrapper: ReturnType<typeof mount>) => wrapper.findAll("[role='option']").map((item) => item.text());

describe("AutocompleteInput async search", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("drops previous options while the new text waits and loads", async () => {
    const mar = [{ id: 1, name: "Maria" }];
    const joa = deferred();
    const search = vi.fn((query: string) => (query === "Mar" ? Promise.resolve(mar) : joa.promise));
    const wrapper = mount(AutocompleteInput, { props: { search, minChars: 3, optionKey: "id" }, attachTo: document.body });
    const input = wrapper.get("[role='combobox']");

    await input.setValue("Mar");
    await vi.advanceTimersByTimeAsync(200);
    await flushPromises();
    expect(options(wrapper)).toEqual(["Maria"]);

    await input.setValue("Joã");
    expect(options(wrapper)).toEqual([]);
    await vi.advanceTimersByTimeAsync(200);
    expect(search).toHaveBeenLastCalledWith("Joã");
    expect(options(wrapper)).toEqual([]);

    await input.trigger("keydown", { key: "ArrowDown" });
    await input.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("select")).toBeUndefined();

    joa.resolve([{ id: 2, name: "João" }]);
    await flushPromises();
    expect(options(wrapper)).toEqual(["João"]);
    wrapper.unmount();
  });

  it("ignores an old response after the text changes or is cleared", async () => {
    const pending = deferred();
    const search = vi.fn(() => pending.promise);
    const wrapper = mount(AutocompleteInput, { props: { search, minChars: 3 }, attachTo: document.body });
    const input = wrapper.get("[role='combobox']");

    await input.setValue("Mar");
    await vi.advanceTimersByTimeAsync(200);
    await input.setValue("");
    pending.resolve([{ id: 1, name: "Maria" }]);
    await flushPromises();
    expect(options(wrapper)).toEqual([]);
    wrapper.unmount();
  });

  it("cancels a pending debounce when the text is cleared", async () => {
    const search = vi.fn(() => Promise.resolve([{ id: 1, name: "Maria" }]));
    const wrapper = mount(AutocompleteInput, { props: { search, minChars: 3 }, attachTo: document.body });
    const input = wrapper.get("[role='combobox']");

    await input.setValue("Mar");
    await input.setValue("");
    await vi.advanceTimersByTimeAsync(200);
    expect(search).not.toHaveBeenCalled();
    expect(options(wrapper)).toEqual([]);
    wrapper.unmount();
  });
});
