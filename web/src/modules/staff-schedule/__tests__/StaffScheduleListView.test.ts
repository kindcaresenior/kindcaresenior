import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { testI18n } from "@/test/i18n";
import type { StaffMember } from "../types";

const push = vi.fn();

vi.mock("../api", () => ({
  fetchStaffMembers: vi.fn(),
}));

vi.mock("vue-router", () => ({
  useRouter: () => ({ push }),
}));

import * as api from "../api";
import StaffScheduleListView from "../views/StaffScheduleListView.vue";

const t = (key: string) => testI18n.global.t(key);

function member(id: number, name: string, overrides: Partial<StaffMember> = {}): StaffMember {
  return {
    id,
    name,
    photo_url: null,
    roles: ["caregiver"],
    employee: { id: id + 100, position: "Cuidadora", registry: null },
    ...overrides,
  };
}

async function mountList(members: StaffMember[] = []) {
  vi.mocked(api.fetchStaffMembers).mockResolvedValue(members);
  const wrapper = mount(StaffScheduleListView);
  await flushPromises();
  return wrapper;
}

const names = (wrapper: ReturnType<typeof mount>) =>
  wrapper.findAll("[data-test='member-name']").map((el) => el.text());

describe("StaffScheduleListView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mostra o esqueleto enquanto carrega", () => {
    vi.mocked(api.fetchStaffMembers).mockReturnValue(new Promise(() => {}));
    const wrapper = mount(StaffScheduleListView);

    expect(wrapper.find("[data-test='loading']").exists()).toBe(true);
    expect(wrapper.find("[data-test='member-card']").exists()).toBe(false);
  });

  it("lista os profissionais em ordem alfabética", async () => {
    const wrapper = await mountList([member(3, "Zélia Souza"), member(1, "Ana Lima"), member(2, "Bruno Dias")]);

    expect(names(wrapper)).toEqual(["Ana Lima", "Bruno Dias", "Zélia Souza"]);
    expect(wrapper.find("[data-test='count']").text()).toBe("3 profissionais");
  });

  it("lista também quem não tem cadastro de funcionário, como o admin", async () => {
    const wrapper = await mountList([
      member(1, "Admin Geral", { roles: ["admin"], employee: null }),
      member(2, "Ana Lima", { roles: ["nurse"], employee: null }),
    ]);

    expect(names(wrapper)).toEqual(["Admin Geral", "Ana Lima"]);
    // Sem cargo de RH, mostra o papel de acesso.
    const roles = wrapper.findAll("[data-test='member-role']").map((el) => el.text());
    expect(roles).toEqual(["Administrador", "Enfermeiro"]);
    expect(wrapper.findAll("[data-test='open-schedule']")).toHaveLength(2);
  });

  it("mostra o cargo e o registro quando há cadastro de funcionário", async () => {
    const wrapper = await mountList([
      member(1, "Ana Lima", { employee: { id: 9, position: "Enfermeira", registry: "COREN 123" } }),
    ]);

    expect(wrapper.find("[data-test='member-role']").text()).toBe("Enfermeira");
    expect(wrapper.text()).toContain("COREN 123");
  });

  it("abre a escala pelo id do USUÁRIO", async () => {
    const wrapper = await mountList([member(12, "Joana Souza")]);

    await wrapper.find("[data-test='open-schedule']").trigger("click");

    expect(push).toHaveBeenCalledWith({ name: "staff-schedule", params: { userId: 12 } });
  });

  it("busca por nome sem diferenciar acento e maiúsculas, e por cargo", async () => {
    const wrapper = await mountList([
      member(1, "José Almeida", { employee: { id: 11, position: "Cuidador", registry: null } }),
      member(2, "Maria Clara", { employee: { id: 12, position: "Enfermeira", registry: null } }),
    ]);

    await wrapper.find("[data-test='search']").setValue("JOSE");
    expect(names(wrapper)).toEqual(["José Almeida"]);
    expect(wrapper.find("[data-test='count']").text()).toBe("1 profissional");

    await wrapper.find("[data-test='search']").setValue("enfermeira");
    expect(names(wrapper)).toEqual(["Maria Clara"]);
  });

  it("avisa quando a busca não acha ninguém", async () => {
    const wrapper = await mountList([member(1, "Ana Lima")]);

    await wrapper.find("[data-test='search']").setValue("xyz");

    expect(wrapper.find("[data-test='empty']").text()).toBe(t("staff.schedule.list.emptySearch"));
  });

  it("avisa quando não há nenhum profissional", async () => {
    const wrapper = await mountList([]);

    expect(wrapper.find("[data-test='empty']").text()).toBe(t("staff.schedule.list.empty"));
  });

  it("explica por que funcionários sem acesso ao sistema não aparecem", async () => {
    const wrapper = await mountList([member(1, "Ana Lima")]);

    expect(wrapper.find("[data-test='hint']").text()).toBe(t("staff.schedule.list.hint"));
  });

  it("mostra o erro traduzido e permite tentar de novo", async () => {
    vi.mocked(api.fetchStaffMembers).mockRejectedValueOnce({ response: { data: { message: "Server error." } } });
    const wrapper = mount(StaffScheduleListView);
    await flushPromises();

    expect(wrapper.find("[data-test='load-error']").text()).toContain(t("errors.api.serverError"));

    vi.mocked(api.fetchStaffMembers).mockResolvedValue([member(1, "Ana Lima")]);
    await wrapper.find("[data-test='retry']").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='load-error']").exists()).toBe(false);
    expect(names(wrapper)).toEqual(["Ana Lima"]);
  });
});
