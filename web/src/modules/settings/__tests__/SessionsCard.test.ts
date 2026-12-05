import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SessionsCard from "../components/SessionsCard.vue";
import type { Session } from "../api";
import { setTestLocale } from "@/test/i18n";

const { get, del } = vi.hoisted(() => ({ get: vi.fn(), del: vi.fn() }));
vi.mock("@/shared/http", () => ({ default: { get, delete: del } }));

const CHROME = "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) Version/18.5 Mobile/15E148 Safari/604.1";

const session = (id: number, user_agent: string | null, is_current = false): Session => ({
  id,
  user_agent,
  is_current,
  created_at: "2026-12-01T15:30:00+00:00",
  last_used_at: "2026-12-03T12:00:00+00:00",
});

const [current, phone, unknown] = [session(1, CHROME, true), session(2, IPHONE), session(3, null)];
const answer = (...sessions: Session[]) => get.mockResolvedValueOnce({ data: { data: sessions } });

async function open(...sessions: Session[]) {
  answer(...sessions);
  const wrapper = mount(SessionsCard);
  await flushPromises();
  return wrapper;
}

const rows = (wrapper: VueWrapper) => wrapper.findAll("li").map((row) => row.attributes("data-test"));
async function click(wrapper: VueWrapper, name: string) {
  await wrapper.get(`[data-test='${name}']`).trigger("click");
  await flushPromises();
}

describe("sessions card", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    del.mockResolvedValue({ data: {} });
  });

  it("names each device, shows the dates and marks the current one", async () => {
    const wrapper = await open(current, phone, unknown);

    expect(get).toHaveBeenCalledWith("/me/sessions");
    expect(wrapper.get("[data-test='session-1']").text()).toContain("Chrome no Windows");
    expect(wrapper.get("[data-test='session-1']").text()).toContain("Este dispositivo");
    expect(wrapper.get("[data-test='session-2']").text()).toContain("Safari no iPhone");
    expect(wrapper.get("[data-test='session-2']").text()).toMatch(/Entrou em 01\/12\/2026.*Último uso em 03\/12\/2026/);
    expect(wrapper.get("[data-test='session-3']").text()).toContain("Dispositivo não identificado");
    expect(wrapper.findAll("[data-test='current-session']")).toHaveLength(1);
    expect(wrapper.find("[data-test='end-session-1']").exists()).toBe(false);
  });

  it("ends one session only after the confirmation that names it", async () => {
    const wrapper = await open(current, phone, unknown);
    await click(wrapper, "end-session-2");
    expect(wrapper.get("[role='dialog']").text()).toMatch(/Safari no iPhone, que entrou em 01\/12\/2026/);

    await click(wrapper, "cancel-action");
    expect(del).not.toHaveBeenCalled();

    await click(wrapper, "end-session-2");
    answer(current, unknown);
    await click(wrapper, "confirm-action");

    expect(del.mock.calls).toEqual([["/me/sessions/2"]]);
    expect(wrapper.get("[data-test='sessions-ended']").text()).toBe("Sessão encerrada.");
    expect(rows(wrapper)).toEqual(["session-1", "session-3"]);
  });

  it("ends all the others only after the confirmation, which promises no exact number", async () => {
    const wrapper = await open(current, phone, unknown);
    await click(wrapper, "end-other-sessions");
    const dialog = wrapper.get("[role='dialog'] p").text();
    expect(dialog).toContain("Todas as outras sessões da sua conta serão desconectadas");
    expect(dialog).not.toMatch(/\d/);
    expect(del).not.toHaveBeenCalled();

    answer(current);
    await click(wrapper, "confirm-action");

    expect(del.mock.calls).toEqual([["/me/sessions"]]);
    expect(rows(wrapper)).toEqual(["session-1"]);
    expect(wrapper.find("[data-test='end-other-sessions']").exists()).toBe(false);
  });

  it("treats a session that had already ended as done", async () => {
    const wrapper = await open(current, phone);
    del.mockRejectedValueOnce({ response: { status: 404, data: { message: "Resource not found." } } });
    await click(wrapper, "end-session-2");
    answer(current);
    await click(wrapper, "confirm-action");

    expect(wrapper.find("[data-test='sessions-error']").exists()).toBe(false);
    expect(rows(wrapper)).toEqual(["session-1"]);
  });

  it("keeps the list and explains when ending fails", async () => {
    const wrapper = await open(current, phone);
    del.mockRejectedValueOnce(new Error("network"));
    await click(wrapper, "end-session-2");
    await click(wrapper, "confirm-action");

    expect(wrapper.get("[data-test='sessions-error']").text()).toContain("Não foi possível encerrar");
    expect(wrapper.find("[data-test='sessions-ended']").exists()).toBe(false);
    expect(rows(wrapper)).toEqual(["session-1", "session-2"]);
    expect(wrapper.get<HTMLButtonElement>("[data-test='end-session-2']").element.disabled).toBe(false);
  });

  it("does not bring an ended session back when the refresh fails", async () => {
    const wrapper = await open(current, phone);
    await click(wrapper, "end-session-2");
    get.mockRejectedValueOnce(new Error("network"));
    await click(wrapper, "confirm-action");

    expect(rows(wrapper)).toEqual(["session-1"]);
  });

  it.each(["answer", "failure"])("ignores the late %s of a load replaced by a newer one", async (outcome) => {
    let finishFirst = () => {};
    get.mockReturnValueOnce(
      new Promise((resolve, reject) => {
        finishFirst = () =>
          outcome === "answer" ? resolve({ data: { data: [current, phone] } }) : reject(new Error("network"));
      }),
    );
    const wrapper = mount(SessionsCard);
    answer(current);
    await wrapper.vm.reload();

    finishFirst();
    await flushPromises();

    expect(rows(wrapper)).toEqual(["session-1"]);
    expect(wrapper.find("[data-test='sessions-error']").exists()).toBe(false);
  });

  it("offers another try when loading fails", async () => {
    get.mockRejectedValueOnce(new Error("network"));
    const wrapper = mount(SessionsCard);
    await flushPromises();
    expect(wrapper.get("[data-test='sessions-error']").text()).toContain("Não foi possível carregar");

    answer(current);
    await click(wrapper, "sessions-retry");
    expect(wrapper.find("[data-test='sessions-error']").exists()).toBe(false);
    expect(rows(wrapper)).toEqual(["session-1"]);
  });

  it("speaks English when that is the language", async () => {
    setTestLocale("en");
    const wrapper = await open(current, phone);

    expect(wrapper.get("h2").text()).toBe("Active sessions");
    expect(wrapper.get("[data-test='session-2']").text()).toContain("Safari on iPhone");
  });
});
