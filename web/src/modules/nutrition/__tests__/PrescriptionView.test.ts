import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter, RouterView } from "vue-router";
import { useToast } from "@/shared/composables/useToast";
import type { Resident } from "@/modules/residentes/api";
import type {
  NutritionalPrescription,
  PaginatedResult,
  listNutritionalPrescriptions,
} from "../api";
import PrescriptionView from "../views/PrescriptionView.vue";

const getResident = vi.fn();
const getPrescription = vi.fn();
const listPrescriptions = vi.fn();
const closePrescription = vi.fn();
const hasRole = vi.fn();

vi.mock("@/shared/composables/usePermission", () => ({
  usePermission: () => ({ hasRole }),
}));

vi.mock("@/modules/residentes/api", () => ({
  getResident: (...args: unknown[]) => getResident(...args),
}));

vi.mock("../api", () => ({
  closeNutritionalPrescription: (...args: unknown[]) => closePrescription(...args),
  getNutritionalPrescription: (...args: unknown[]) => getPrescription(...args),
  listNutritionalPrescriptions: (...args: unknown[]) => listPrescriptions(...args),
}));

enableAutoUnmount(afterEach);

type PrescriptionPage = PaginatedResult<NutritionalPrescription>;
type ListParams = NonNullable<Parameters<typeof listNutritionalPrescriptions>[0]>;

function makeResident(id: number): Resident {
  return {
    id,
    name: `Residente ${id}`,
    room: "204-A",
    birth_date: "1948-03-12",
    cpf: null,
    admission_date: "2025-06-01",
    discharge_date: null,
    status: "active",
    care_status: "stable",
    photo_url: null,
    emergency_contact_name: null,
    emergency_contact_phone: null,
  };
}

function makePrescription(id: number, residentId = 7): NutritionalPrescription {
  return {
    id,
    resident_id: residentId,
    facility_id: 1,
    dietitian_id: 3,
    dietitian: { id: 3, name: "Ana Martins", email: "ana@example.test" },
    diet_type: "soft",
    route: "oral",
    thickening_level: "level_2",
    caloric_target_kcal: 1800,
    hydration_target_ml: 0,
    valid_from: "2026-11-20T00:00:00.000000Z",
    valid_until: null,
    created_at: "2026-11-20T14:45:00.000000Z",
    is_active: true,
    notes: null,
  };
}

function page(items: NutritionalPrescription[], currentPage = 1, lastPage = 1): PrescriptionPage {
  return { items, currentPage, lastPage, perPage: 20, total: items.length };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => (resolve = done));
  return { promise, resolve };
}

const basePath = (residentId: number) =>
  `/nutrition/clinical/residents/${residentId}/prescriptions`;
const historySelector = "[data-test='prescription-history-row']";
const detailSelector = "[data-test='prescription-detail']";
const moreSelector = "[data-test='prescription-more']";
const emptySelector = "[data-test='prescription-empty']";
const detailErrorSelector = "[data-test='prescription-detail-error']";
const closeSelector = "[data-test='prescription-close']";
const dialogSelector = "[data-test='prescription-close-dialog']";
const confirmSelector = `${dialogSelector} [data-test='confirm-action']`;

describe("PrescriptionView", () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: { template: "<div />" } },
      {
        path: "/nutrition/clinical",
        name: "nutrition-prescription-new",
        component: { template: "<div>clinical</div>" },
      },
      {
        path: "/nutrition/clinical/residents/:residentId/prescriptions/new",
        name: "nutrition-prescription-create",
        component: { template: "<div>create</div>" },
      },
      {
        path: "/nutrition/clinical/residents/:residentId/prescriptions/:prescriptionId(\\d+)?",
        name: "nutrition-prescription-view",
        component: PrescriptionView,
      },
    ],
  });

  beforeEach(async () => {
    useToast().toasts.value = [];
    hasRole.mockReset().mockReturnValue(true);
    closePrescription.mockReset();
    getResident.mockReset().mockImplementation(async (id: number) => makeResident(id));
    getPrescription.mockReset().mockImplementation(async (id: number) => makePrescription(id));
    listPrescriptions.mockReset().mockResolvedValue(page([]));
    await router.push("/");
  });

  async function mountAt(path = basePath(7)) {
    await router.push(path);
    const wrapper = mount(RouterView, { global: { plugins: [router] } });
    await flushPromises();
    return wrapper;
  }

  it.each(["admin", "nutritionist", "nurse", "caregiver", "kitchen", "familiar"])(
    "restringe o encerramento aos papéis de escrita para %s",
    async (role) => {
      hasRole.mockImplementation((roles: string[]) => roles.includes(role));
      const wrapper = await mountAt(`${basePath(7)}/12`);
      expect(wrapper.find(closeSelector).exists()).toBe(
        role === "admin" || role === "nutritionist"
      );
    }
  );

  it("não oferece encerramento para uma prescrição encerrada", async () => {
    getPrescription.mockResolvedValue({ ...makePrescription(12), is_active: false });
    const wrapper = await mountAt(`${basePath(7)}/12`);
    expect(wrapper.find(closeSelector).exists()).toBe(false);
  });

  it("cancelar a confirmação não encerra a prescrição", async () => {
    const wrapper = await mountAt(`${basePath(7)}/12`);
    await wrapper.get(closeSelector).trigger("click");
    expect(wrapper.get(dialogSelector).text()).toContain("produção da cozinha");
    await wrapper.get(`${dialogSelector} [data-test='cancel-action']`).trigger("click");

    expect(wrapper.find(dialogSelector).exists()).toBe(false);
    expect(closePrescription).not.toHaveBeenCalled();
    expect(wrapper.get(detailSelector).text()).toContain("Ativa");
  });

  it("envia uma vez, atualiza o detalhe pela resposta e recarrega o histórico", async () => {
    const active = makePrescription(12);
    const closed = { ...active, is_active: false, valid_until: "2026-11-30" };
    const response = deferred<NutritionalPrescription>();
    closePrescription.mockReturnValue(response.promise);
    listPrescriptions.mockResolvedValue(page([active]));
    const wrapper = await mountAt(`${basePath(7)}/12`);
    await wrapper.get(closeSelector).trigger("click");
    const button = wrapper.get(confirmSelector).element as HTMLButtonElement;
    button.click();
    button.click();
    await flushPromises();

    expect(closePrescription).toHaveBeenCalledExactlyOnceWith(12);
    expect(wrapper.get(closeSelector).attributes("disabled")).toBeDefined();
    expect(wrapper.find("[data-test='prescription-new-version-link']").exists()).toBe(false);

    listPrescriptions.mockResolvedValue(page([closed]));
    response.resolve(closed);
    await flushPromises();

    expect(getPrescription).toHaveBeenCalledExactlyOnceWith(12);
    expect(listPrescriptions.mock.calls).toEqual([
      [{ resident_id: 7, page: 1, per_page: 20 }],
      [{ resident_id: 7, page: 1, per_page: 20 }],
    ]);
    expect(wrapper.get(detailSelector).text()).toContain("Encerrada");
    expect(wrapper.get(historySelector).text()).toContain("Encerrada");
    expect(wrapper.find(closeSelector).exists()).toBe(false);
    expect(useToast().toasts.value).toContainEqual(
      expect.objectContaining({ message: "Prescrição encerrada.", type: "success" })
    );
  });

  it("traduz a rejeição da API e permite tentar novamente", async () => {
    closePrescription.mockRejectedValue({
      response: {
        status: 422,
        data: { errors: { is_active: ["This dietary prescription is already closed."] } },
      },
    });
    const wrapper = await mountAt(`${basePath(7)}/12`);
    await wrapper.get(closeSelector).trigger("click");
    await wrapper.get(confirmSelector).trigger("click");
    await flushPromises();

    expect(useToast().toasts.value).toContainEqual(
      expect.objectContaining({
        message: "Esta prescrição dietética já está encerrada.",
        type: "error",
      })
    );
    expect(wrapper.get(closeSelector).attributes("disabled")).toBeUndefined();
    expect(listPrescriptions).toHaveBeenCalledTimes(1);
  });

  it("descarta a atualização de detalhe e histórico após trocar de residente", async () => {
    const response = deferred<NutritionalPrescription>();
    closePrescription.mockReturnValue(response.promise);
    getPrescription.mockImplementation(async (id: number) =>
      id === 13
        ? { ...makePrescription(13, 8), notes: "Prescrição do residente 8." }
        : makePrescription(12)
    );
    listPrescriptions.mockImplementation(async ({ resident_id }: ListParams) =>
      page([resident_id === 8 ? makePrescription(13, 8) : makePrescription(12)])
    );
    const wrapper = await mountAt(`${basePath(7)}/12`);
    await wrapper.get(closeSelector).trigger("click");
    await wrapper.get(confirmSelector).trigger("click");
    await router.push(`${basePath(8)}/13`);
    await flushPromises();

    response.resolve({ ...makePrescription(12), is_active: false });
    await flushPromises();

    expect(wrapper.get(detailSelector).text()).toContain("Prescrição do residente 8.");
    expect(wrapper.get(historySelector).attributes("href")).toBe(`${basePath(8)}/13`);
    expect(listPrescriptions).toHaveBeenCalledTimes(2);
  });

  it("consulta a ativa por filtro próprio e exibe o detalhe auditável completo", async () => {
    const active = {
      ...makePrescription(12),
      notes: "Fracionar as refeições.",
      meals: [
        { meal_type: "dinner", scheduled_time: "18:30:00", caregiver_instructions: null },
        {
          meal_type: "lunch",
          scheduled_time: "12:30:00",
          caregiver_instructions: "Manter postura sentada.",
          items: [
            {
              item_description: "Purê de mandioquinha",
              preparation_notes: "Servir morno.",
              is_substitution: true,
            },
          ],
        },
      ],
    } satisfies NutritionalPrescription;
    listPrescriptions.mockImplementation(async (params: ListParams) =>
      page(params.is_active ? [active] : [makePrescription(99)])
    );
    getPrescription.mockResolvedValue(active);
    const wrapper = await mountAt();

    expect(listPrescriptions).toHaveBeenCalledWith({
      resident_id: 7,
      is_active: true,
      per_page: 1,
    });
    expect(getPrescription).toHaveBeenCalledExactlyOnceWith(12);
    expect(wrapper.get("[data-test='prescription-resident']").text()).toMatch(
      /Residente 7.*Quarto 204-A.*anos/
    );
    expect(wrapper.get("[data-test='prescription-create-link']").attributes("href")).toBe(
      `${basePath(7)}/new`
    );

    const detail = wrapper.get(detailSelector);
    expect(detail.text()).toContain("Ativa");
    expect(detail.text()).toContain("20/11/2026");
    expect(detail.text()).toContain("Ana Martins");
    expect(detail.text()).toContain("1.800 kcal");
    expect(detail.text()).toContain("0 ml");
    expect(detail.text()).toContain("Mole");
    expect(detail.text()).toContain("Nível 2");
    expect(detail.text()).toContain("Fracionar as refeições.");
    const meals = detail.findAll("[data-test='prescription-meal']");
    expect(meals.map((meal) => meal.get("h3").text())).toEqual([
      "Almoço · 12:30",
      "Jantar · 18:30",
    ]);
    expect(meals[0].text()).toContain("Manter postura sentada.");
    expect(meals[0].text()).toContain("Purê de mandioquinha");
    expect(meals[0].text()).toContain("Servir morno.");
    expect(meals[0].text()).toContain("Substituição do cardápio geral");
  });

  it("sem ativa, busca o detalhe da mais recente e marca sua linha", async () => {
    // Formato real do Resource (`toISO8601String`), à meia-noite UTC. No fuso
    // do Brasil a data com hora voltaria um dia: o fim também usa só a data.
    const previousTz = process.env.TZ;
    process.env.TZ = "America/Sao_Paulo";
    onTestFinished(() => {
      if (previousTz === undefined) delete process.env.TZ;
      else process.env.TZ = previousTz;
    });
    const recent = {
      ...makePrescription(21),
      is_active: false,
      valid_until: "2026-11-30T00:00:00+00:00",
    };
    listPrescriptions.mockImplementation(async (params: ListParams) =>
      page(params.is_active ? [] : [recent, makePrescription(20)])
    );
    getPrescription.mockResolvedValue(recent);

    const wrapper = await mountAt();
    expect(getPrescription).toHaveBeenCalledExactlyOnceWith(21);
    expect(wrapper.get(detailSelector).text()).toContain("Encerrada");
    expect(wrapper.get(detailSelector).text()).toContain("20/11/2026 a 30/11/2026");
    expect(wrapper.findAll(historySelector)[0].attributes("aria-current")).toBe("true");
  });

  it("mostra o estado vazio somente se as duas consultas retornarem vazias", async () => {
    const wrapper = await mountAt();
    expect(wrapper.get(emptySelector).text()).toContain("Nenhuma prescrição");
    expect(getPrescription).not.toHaveBeenCalled();
    expect(listPrescriptions).toHaveBeenCalledTimes(2);
  });

  it("retenta a página inicial sem confundir erro no histórico com estado vazio", async () => {
    const recent = makePrescription(20);
    listPrescriptions
      .mockImplementation(async (params: ListParams) => page(params.is_active ? [] : [recent]))
      .mockRejectedValueOnce(new Error("history failed"));

    const wrapper = await mountAt();
    expect(wrapper.find(emptySelector).exists()).toBe(false);
    expect(wrapper.find("[data-test='prescription-history-error']").exists()).toBe(true);
    await wrapper.get(moreSelector).trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='prescription-history-error']").exists()).toBe(false);
    expect(getPrescription).toHaveBeenCalledExactlyOnceWith(20);
    expect(wrapper.find(detailSelector).exists()).toBe(true);
  });

  it("troca a selecionada pelo histórico sem recarregar o residente ou a paginação", async () => {
    listPrescriptions.mockResolvedValue(page([makePrescription(12), makePrescription(11)]));
    const wrapper = await mountAt(`${basePath(7)}/12`);

    await wrapper.findAll(historySelector)[1].trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.path).toBe(`${basePath(7)}/11`);
    expect(getPrescription.mock.calls).toEqual([[12], [11]]);
    expect(getResident).toHaveBeenCalledTimes(1);
    expect(listPrescriptions).toHaveBeenCalledTimes(1);
    expect(wrapper.findAll(historySelector)[0].attributes("aria-current")).toBeUndefined();
    expect(wrapper.findAll(historySelector)[1].attributes("aria-current")).toBe("true");
  });

  it("recusa uma prescrição de outro residente da mesma unidade mesmo com resposta 200", async () => {
    getPrescription.mockResolvedValue({
      ...makePrescription(12, 8),
      notes: "Dados do residente 8",
    });
    const wrapper = await mountAt(`${basePath(7)}/12`);

    expect(wrapper.get(detailErrorSelector).text()).toContain(
      "Esta prescrição não pertence a este residente."
    );
    expect(wrapper.get(`${detailErrorSelector} a`).attributes("href")).toBe(basePath(7));
    expect(wrapper.find(detailSelector).exists()).toBe(false);
    expect(wrapper.text()).not.toContain("Dados do residente 8");
  });

  it("mostra o erro de acesso da API para uma prescrição de outra unidade", async () => {
    getPrescription.mockRejectedValue({
      response: { status: 403, data: { message: "This action is unauthorized." } },
    });
    const wrapper = await mountAt(`${basePath(7)}/12`);

    expect(wrapper.get(detailErrorSelector).text()).toContain("Você não tem permissão");
    expect(wrapper.find(detailSelector).exists()).toBe(false);
  });

  it("carrega mais de 50 registros e retenta a página que falhou sem perder as outras", async () => {
    const rows = Array.from({ length: 55 }, (_, index) => ({
      ...makePrescription(65 - index),
      is_active: index === 54,
    }));
    let shouldFailSecondPage = true;
    listPrescriptions.mockImplementation(async (params: ListParams) => {
      if (params.is_active) return page([rows[54]]);
      const current = params.page ?? 1;
      if (current === 2 && shouldFailSecondPage) {
        shouldFailSecondPage = false;
        throw new Error("page 2 failed");
      }
      return page(rows.slice((current - 1) * 20, current * 20), current, 3);
    });
    const wrapper = await mountAt();
    expect(getPrescription).toHaveBeenCalledExactlyOnceWith(11);
    expect(wrapper.findAll(historySelector)).toHaveLength(20);

    await wrapper.get(moreSelector).trigger("click");
    await flushPromises();
    expect(wrapper.findAll(historySelector)).toHaveLength(20);
    expect(wrapper.find("[data-test='prescription-history-error']").exists()).toBe(true);

    await wrapper.get(moreSelector).trigger("click");
    await flushPromises();
    expect(wrapper.findAll(historySelector)).toHaveLength(40);
    await wrapper.get(moreSelector).trigger("click");
    await flushPromises();
    expect(wrapper.findAll(historySelector)).toHaveLength(55);
    expect(wrapper.find(moreSelector).exists()).toBe(false);
    expect(wrapper.findAll(historySelector).at(-1)?.attributes("aria-current")).toBe("true");
  });

  it("retenta erro do residente antes de solicitar detalhe ou histórico", async () => {
    getResident.mockRejectedValueOnce(new Error("resident load failed"));
    const wrapper = await mountAt(`${basePath(7)}/12`);
    expect(wrapper.text()).toContain("Não foi possível carregar o residente.");
    expect(listPrescriptions).not.toHaveBeenCalled();
    expect(getPrescription).not.toHaveBeenCalled();

    await wrapper.get("[data-test='prescription-retry-resident']").trigger("click");
    await flushPromises();
    expect(wrapper.find(detailSelector).exists()).toBe(true);
  });

  it("retenta o detalhe sem refazer a carga do histórico", async () => {
    getPrescription.mockRejectedValueOnce(new Error("detail load failed"));
    const wrapper = await mountAt(`${basePath(7)}/12`);
    expect(wrapper.find(detailErrorSelector).exists()).toBe(true);

    await wrapper.get("[data-test='prescription-retry-detail']").trigger("click");
    await flushPromises();
    expect(wrapper.find(detailSelector).exists()).toBe(true);
    expect(getPrescription.mock.calls).toEqual([[12], [12]]);
    expect(listPrescriptions).toHaveBeenCalledTimes(1);
  });

  it("ignora um detalhe atrasado depois de trocar a prescrição do mesmo residente", async () => {
    const old = deferred<NutritionalPrescription>();
    getPrescription.mockReturnValueOnce(old.promise);
    const wrapper = await mountAt(`${basePath(7)}/12`);
    await router.push(`${basePath(7)}/13`);
    await flushPromises();

    old.resolve({ ...makePrescription(12), notes: "Detalhe antigo" });
    await flushPromises();
    expect(wrapper.find(detailSelector).exists()).toBe(true);
    expect(wrapper.text()).not.toContain("Detalhe antigo");
    expect(listPrescriptions).toHaveBeenCalledTimes(1);
  });

  it("ignora tanto o detalhe quanto a página adicional do residente anterior", async () => {
    const oldDetail = deferred<NutritionalPrescription>();
    const oldPage = deferred<PrescriptionPage>();
    getPrescription
      .mockReturnValueOnce(oldDetail.promise)
      .mockResolvedValueOnce({ ...makePrescription(22, 8), notes: "Detalhe do residente 8" });
    listPrescriptions.mockImplementation(async (params: ListParams) => {
      if (params.resident_id === 8) return page([makePrescription(22, 8)]);
      return params.page === 2 ? oldPage.promise : page([makePrescription(12)], 1, 2);
    });

    const wrapper = await mountAt(`${basePath(7)}/12`);
    await wrapper.get(moreSelector).trigger("click");
    await router.push(`${basePath(8)}/22`);
    await flushPromises();
    oldDetail.resolve({ ...makePrescription(12), notes: "Detalhe do residente 7" });
    oldPage.resolve(page([makePrescription(11)], 2, 2));
    await flushPromises();

    expect(wrapper.get(detailSelector).text()).toContain("Detalhe do residente 8");
    expect(wrapper.get(detailSelector).text()).not.toContain("Detalhe do residente 7");
    expect(wrapper.findAll(historySelector).map((row) => row.attributes("href"))).toEqual([
      `${basePath(8)}/22`,
    ]);
  });

  it("oferece Nova versão só quando a selecionada é a ativa", async () => {
    const closed = {
      ...makePrescription(11),
      is_active: false,
      valid_until: "2026-11-25T10:00:00+00:00",
    };
    listPrescriptions.mockResolvedValue(page([makePrescription(12), closed]));
    getPrescription.mockImplementation(async (id: number) =>
      id === 11 ? closed : makePrescription(12)
    );
    const wrapper = await mountAt(`${basePath(7)}/12`);
    const link = "[data-test='prescription-new-version-link']";
    expect(wrapper.get(link).attributes("href")).toBe(`${basePath(7)}/new?from=12`);

    await router.push(`${basePath(7)}/11`);
    await flushPromises();
    expect(wrapper.find(detailSelector).text()).toContain("Encerrada");
    expect(wrapper.find(link).exists()).toBe(false);
    expect(wrapper.find("[data-test='prescription-create-link']").exists()).toBe(true);
  });
});
