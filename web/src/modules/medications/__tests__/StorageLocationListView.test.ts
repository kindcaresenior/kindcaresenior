import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises, enableAutoUnmount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import { setUser } from "@/shared/stores/auth";

const listStorageLocations = vi.fn();
const createStorageLocation = vi.fn();
const updateStorageLocation = vi.fn();
const deleteStorageLocation = vi.fn();
const listLinkedMedications = vi.fn();
const reassignStorageLocation = vi.fn();
enableAutoUnmount(afterEach);

vi.mock("../api", () => ({
  listStorageLocations: (...args: unknown[]) => listStorageLocations(...args),
  createStorageLocation: (...args: unknown[]) => createStorageLocation(...args),
  updateStorageLocation: (...args: unknown[]) => updateStorageLocation(...args),
  deleteStorageLocation: (...args: unknown[]) => deleteStorageLocation(...args),
  listLinkedMedications: (...args: unknown[]) => listLinkedMedications(...args),
  reassignStorageLocation: (...args: unknown[]) => reassignStorageLocation(...args),
}));

vi.mock("@/shared/stores/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/stores/auth")>();
  return {
    ...actual,
    setUser: (user: Parameters<typeof actual.setUser>[0]) =>
      actual.setUser(user),
  };
});

import StorageLocationListView from "../views/StorageLocationListView.vue";

function buildRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", name: "home", component: { template: "<div />" } },
      { path: "/medicamentos/locais-armazenamento", name: "storage-locations", component: { template: "<div />" } },
    ],
  });
}

const storageLocationsData = [
  {
    id: 1, facility_id: 1, name: "Armário A1", code: "cabinet_a1",
    description: "Medicamentos Orais", icon: "shelves", is_active: true, linked_medications_count: 0,
    created_at: null, updated_at: null, deleted_at: null,
  },
  {
    id: 2, facility_id: 1, name: "Geladeira 01", code: "fridge_01",
    description: null, icon: "kitchen", is_active: true, linked_medications_count: 0,
    created_at: null, updated_at: null, deleted_at: null,
  },
];

const inactiveLocation = { ...storageLocationsData[1], name: "Armário inativo", id: 3, is_active: false };
const linkedMedications = [
  { id: 10, name: "Dipirona", stock_quantity: 2.5, stock_unit: "ml", status: "active" },
  { id: 11, name: "Medicamento descontinuado", stock_quantity: 0, stock_unit: "tablet", status: "discontinued" },
];
const lastActiveReason = "É preciso ter pelo menos um armário ativo. Cadastre ou ative outro armário antes de desativar ou excluir este.";
const linkedReason = "Este armário tem medicamentos vinculados. Mova-os para outro armário antes de desativá-lo.";

function locationsWithLinks(sourceCount: number, destinationCount = 0, destinationActive = true) {
  return [
    { ...storageLocationsData[0], linked_medications_count: sourceCount },
    { ...storageLocationsData[1], linked_medications_count: destinationCount, is_active: destinationActive },
    inactiveLocation,
  ];
}

function mockLinkedLocation(destinationActive = true) {
  listStorageLocations.mockResolvedValue(locationsWithLinks(2, 0, destinationActive));
  listLinkedMedications.mockResolvedValue(linkedMedications);
}

function apiError(status: number, data: object) {
  return { response: { status, data } };
}

async function mountView(roles: string[] = ["admin"]) {
  const pinia = createPinia();
  setActivePinia(pinia);
  setUser({
    id: 1, name: "User", email: "user@test.com",
    facility_id: 1, status: "active", roles,
  });
  const router = buildRouter();
  const wrapper = mount(StorageLocationListView, {
    global: { plugins: [pinia, router] },
    attachTo: document.body,
  });
  await router.isReady();
  await flushPromises();
  return { wrapper, router };
}

describe("StorageLocationListView", () => {
  beforeEach(() => {
    listStorageLocations.mockReset();
    listStorageLocations.mockResolvedValue(storageLocationsData);
    createStorageLocation.mockReset();
    updateStorageLocation.mockReset();
    deleteStorageLocation.mockReset();
    deleteStorageLocation.mockResolvedValue({ id: 1, message: "ok" });
    listLinkedMedications.mockReset().mockResolvedValue([]);
    reassignStorageLocation.mockReset();
  });

  it("mostra a lixeira só ao administrador; a enfermagem continua criando, editando e movendo", async () => {
    mockLinkedLocation();
    const { wrapper } = await mountView(["nurse"]);

    expect(wrapper.find("[data-test='delete-1']").exists()).toBe(false);
    expect(wrapper.find("[data-test='delete-3']").exists()).toBe(false);
    expect(wrapper.find("[data-test='edit-1']").exists()).toBe(true);
    expect(wrapper.find("[data-test='move-1']").exists()).toBe(true);
    expect(wrapper.text()).toContain("Novo Local");
    wrapper.unmount();
  });

  it("renderiza título e botão de adicionar", async () => {
    const { wrapper } = await mountView();
    await flushPromises();

    expect(wrapper.find("[data-test='page-title']").text()).toContain("Locais de Armazenamento");
    expect(wrapper.find("[data-test='btn-add']").text()).toContain("Novo Local");
  });

  it("carrega e exibe a lista de locais de armazenamento", async () => {
    const { wrapper } = await mountView();
    await flushPromises();

    expect(listStorageLocations).toHaveBeenCalledTimes(1);
    expect(wrapper.findAll("[data-test^='location-row-']")).toHaveLength(2);
  });

  it("abre o diálogo de criação ao clicar em Novo Local", async () => {
    const { wrapper } = await mountView();
    await flushPromises();

    await wrapper.find("[data-test='btn-add']").trigger("click");
    expect(wrapper.find("[data-test='storage-location-dialog']").exists()).toBe(true);
  });

  it("cria um novo local enviando os dados do formulário", async () => {
    const { wrapper } = await mountView();
    await flushPromises();

    await wrapper.find("[data-test='btn-add']").trigger("click");
    await wrapper.find("[data-test='field-name']").setValue("Novo Armário");
    await wrapper.find("[data-test='field-code']").setValue("cabinet_novo");
    await wrapper.find("[data-test='btn-save']").trigger("click");
    await flushPromises();

    expect(createStorageLocation).toHaveBeenCalledWith({
      name: "Novo Armário",
      code: "cabinet_novo",
      description: null,
      icon: "shelves",
      is_active: true,
    });
  });

  it("cancela a criação e fecha o diálogo", async () => {
    const { wrapper } = await mountView();
    await flushPromises();

    await wrapper.find("[data-test='btn-add']").trigger("click");
    await wrapper.find("[data-test='field-name']").setValue("Teste");
    await wrapper.find("[data-test='btn-cancel']").trigger("click");

    expect(wrapper.find("[data-test='storage-location-dialog']").exists()).toBe(false);
  });

  it("abre o diálogo de edição e envia os dados atualizados", async () => {
    const { wrapper } = await mountView();
    await flushPromises();

    await wrapper.find("[data-test='edit-1']").trigger("click");
    expect(wrapper.find("[data-test='storage-location-dialog']").exists()).toBe(true);

    await wrapper.find("[data-test='field-name']").setValue("Armário A1 Editado");
    await wrapper.find("[data-test='btn-save']").trigger("click");
    await flushPromises();

    expect(updateStorageLocation).toHaveBeenCalledWith(1, expect.objectContaining({
      name: "Armário A1 Editado",
    }));
  });

  it("confirma a exclusão do armário vazio sem enviar duas vezes", async () => {
    let finishDelete!: () => void;
    deleteStorageLocation.mockReturnValueOnce(new Promise<void>((resolve) => { finishDelete = resolve; }));
    listStorageLocations.mockResolvedValueOnce(storageLocationsData).mockResolvedValueOnce([storageLocationsData[1]]);
    const { wrapper } = await mountView();

    await wrapper.get("[data-test='delete-1']").trigger("click");
    const dialog = wrapper.get("[role='dialog']");
    expect(dialog.attributes("aria-label")).toBe("Excluir Armário A1");
    expect(dialog.text()).toContain("Tem certeza que deseja excluir Armário A1?");
    expect(deleteStorageLocation).not.toHaveBeenCalled();
    expect(listLinkedMedications).not.toHaveBeenCalled();

    const confirm = dialog.get<HTMLButtonElement>("[data-test='confirm-delete']");
    await confirm.trigger("click");
    expect(confirm.element.disabled).toBe(true);
    await confirm.trigger("click");
    expect(deleteStorageLocation).toHaveBeenCalledExactlyOnceWith(1);

    finishDelete();
    await flushPromises();
    expect(wrapper.find("[role='dialog']").exists()).toBe(false);
    expect(wrapper.find("[data-test='location-row-1']").exists()).toBe(false);
    expect(wrapper.get("[data-test='location-row-2']").text()).toContain("Geladeira 01");
    expect(listStorageLocations).toHaveBeenCalledTimes(2);
  });

  it("move só os selecionados pela ação da lista e atualiza a origem e o destino", async () => {
    mockLinkedLocation();
    const { wrapper } = await mountView();
    expect(wrapper.get("[data-test='move-1']").attributes("aria-label")).toBe("Mover medicamentos");
    expect(wrapper.find("[data-test='move-2']").exists()).toBe(false);
    expect(wrapper.get("[data-test='linked-count-1']").text()).toBe("2");
    expect(wrapper.get("[data-test='linked-count-2']").text()).toBe("0");

    await wrapper.get("[data-test='move-1']").trigger("click");
    await flushPromises();
    const dialog = wrapper.get("[role='dialog']");
    const checkboxes = dialog.findAll<HTMLInputElement>("input[type='checkbox']");
    expect(checkboxes.map((checkbox) => checkbox.element.checked)).toEqual([true, true]);
    await dialog.get("[data-test='move-destination']").setValue("2");
    for (const checkbox of checkboxes) await checkbox.setValue(false);
    expect(dialog.get<HTMLButtonElement>("[data-test='confirm-move']").element.disabled).toBe(true);
    await checkboxes[0].setValue(true);

    reassignStorageLocation.mockResolvedValueOnce({ moved_count: 1, linked_medications_count: 1 });
    listLinkedMedications.mockResolvedValueOnce([linkedMedications[1]]);
    listStorageLocations.mockResolvedValueOnce(locationsWithLinks(1, 1));
    await dialog.get("[data-test='confirm-move']").trigger("click");
    await flushPromises();

    expect(reassignStorageLocation).toHaveBeenCalledExactlyOnceWith(1, {
      target_storage_location_id: 2, medication_ids: [10],
    });
    expect(dialog.text()).not.toContain("Dipirona");
    expect(dialog.text()).toContain("1 medicamento vinculado");
    expect(wrapper.get("[data-test='linked-count-1']").text()).toBe("1");
    expect(wrapper.get("[data-test='linked-count-2']").text()).toBe("1");
    expect(deleteStorageLocation).not.toHaveBeenCalled();

    reassignStorageLocation.mockResolvedValueOnce({ moved_count: 1, linked_medications_count: 0 });
    listLinkedMedications.mockResolvedValueOnce([]);
    listStorageLocations.mockResolvedValueOnce(locationsWithLinks(0, 2));
    await dialog.get("[data-test='confirm-move']").trigger("click");
    await flushPromises();
    expect(wrapper.find("[role='dialog']").exists()).toBe(false);
    expect(wrapper.find("[data-test='move-1']").exists()).toBe(false);
    expect(deleteStorageLocation).not.toHaveBeenCalled();
  });

  it("realoca todos os vínculos no fluxo de exclusão e pede uma confirmação separada", async () => {
    mockLinkedLocation();
    const { wrapper } = await mountView();
    await wrapper.get("[data-test='delete-1']").trigger("click");
    await flushPromises();
    const dialog = wrapper.get("[role='dialog']");
    expect(dialog.text()).toContain("Este armário tem medicamentos vinculados. Para excluí-lo");
    expect(dialog.text()).toContain("2 medicamentos vinculados");
    expect(dialog.text()).toContain("Dipirona");
    expect(dialog.text()).toContain("2,5");
    expect(dialog.text()).toContain("Medicamento descontinuado");
    expect(dialog.text()).toContain("0 Comprimidos");
    expect(dialog.find("[data-test='confirm-delete']").exists()).toBe(false);
    const destination = dialog.get("[data-test='move-destination']");
    expect(destination.findAll("option").map((option) => option.attributes("value"))).toEqual(["", "2"]);
    await destination.setValue("2");
    reassignStorageLocation.mockResolvedValueOnce({ moved_count: 2, linked_medications_count: 0 });
    listLinkedMedications.mockResolvedValueOnce([]);
    listStorageLocations.mockResolvedValueOnce(locationsWithLinks(0, 2));
    await dialog.get("[data-test='confirm-move']").trigger("click");
    await flushPromises();

    expect(reassignStorageLocation).toHaveBeenCalledExactlyOnceWith(1, {
      target_storage_location_id: 2, medication_ids: [10, 11],
    });
    expect(dialog.find("[data-test='confirm-delete']").exists()).toBe(true);
    expect(deleteStorageLocation).not.toHaveBeenCalled();
  });

  it("oferece cadastrar um destino quando só há um armário ativo", async () => {
    mockLinkedLocation(false);
    const { wrapper } = await mountView();

    await wrapper.get("[data-test='edit-1']").trigger("click");
    await wrapper.get("[data-test='field-name']").setValue("Nome em edição");
    await wrapper.get("[data-test='move-from-edit']").trigger("click");
    await flushPromises();
    const dialog = wrapper.get("[role='dialog']");
    expect(dialog.text()).toContain("Não há outro armário ativo para receber os medicamentos.");
    expect(dialog.find("[data-test='move-destination']").exists()).toBe(false);
    await dialog.get("a").trigger("click");
    expect(wrapper.find("[role='dialog']").exists()).toBe(false);
    expect(wrapper.get("[data-test='storage-location-dialog']").text()).toContain("Novo Local");
    await wrapper.get("[data-test='field-name']").setValue("Novo destino");
    await wrapper.get("[data-test='field-code']").setValue("novo");
    listStorageLocations.mockResolvedValueOnce(locationsWithLinks(2));
    await wrapper.get("[data-test='btn-save']").trigger("click");
    await flushPromises();
    const moveDialog = wrapper.get("[role='dialog']");
    expect(moveDialog.get("[data-test='move-destination']").text()).toContain("Geladeira 01");
    await moveDialog.trigger("keydown", { key: "Escape" });
    expect(wrapper.get<HTMLInputElement>("[data-test='field-name']").element.value).toBe("Nome em edição");
  });

  it("mostra a restrição e o atalho para mover ao editar um armário com vínculos", async () => {
    mockLinkedLocation();
    const { wrapper } = await mountView();
    await wrapper.get("[data-test='edit-1']").trigger("click");
    const active = wrapper.get<HTMLInputElement>("[data-test='field-active']");
    expect(active.element.disabled).toBe(true);
    expect(active.element.checked).toBe(true);
    expect(wrapper.get("#active-restrictions").text()).toContain(linkedReason);
    await wrapper.get("[data-test='move-from-edit']").trigger("click");
    await flushPromises();
    expect(wrapper.get("[role='dialog']").attributes("aria-label")).toBe("Mover medicamentos de Armário A1");
  });

  it("desativa um armário vazio quando há outro ativo", async () => {
    const { wrapper } = await mountView();
    await wrapper.get("[data-test='edit-1']").trigger("click");
    await wrapper.get("[data-test='field-active']").setValue(false);
    listStorageLocations.mockResolvedValueOnce([{ ...storageLocationsData[0], is_active: false }, storageLocationsData[1]]);
    await wrapper.get("[data-test='btn-save']").trigger("click");
    await flushPromises();
    expect(updateStorageLocation).toHaveBeenCalledExactlyOnceWith(1, expect.objectContaining({ is_active: false }));
    expect(wrapper.get("[data-test='location-row-1']").text()).toContain("Inativo");
  });

  it("bloqueia a desativação e exclusão do último ativo até ativar outro", async () => {
    listStorageLocations.mockResolvedValueOnce([storageLocationsData[0], inactiveLocation]);
    const { wrapper } = await mountView();
    expect(wrapper.get<HTMLButtonElement>("[data-test='delete-1']").element.disabled).toBe(true);
    expect(wrapper.get<HTMLButtonElement>("[data-test='delete-3']").element.disabled).toBe(false);
    await wrapper.get("[data-test='edit-1']").trigger("click");
    expect(wrapper.get<HTMLInputElement>("[data-test='field-active']").element.disabled).toBe(true);
    expect(wrapper.get("#active-restrictions").text()).toContain(lastActiveReason);
    await wrapper.get("[data-test='btn-cancel']").trigger("click");

    await wrapper.get("[data-test='edit-3']").trigger("click");
    await wrapper.get("[data-test='field-active']").setValue(true);
    listStorageLocations.mockResolvedValueOnce([storageLocationsData[0], { ...inactiveLocation, is_active: true }]);
    await wrapper.get("[data-test='btn-save']").trigger("click");
    await flushPromises();
    expect(wrapper.get<HTMLButtonElement>("[data-test='delete-1']").element.disabled).toBe(false);
    await wrapper.get("[data-test='edit-1']").trigger("click");
    expect(wrapper.get<HTMLInputElement>("[data-test='field-active']").element.disabled).toBe(false);
  });

  it.each([
    ["STORAGE_LOCATION_HAS_MEDICATIONS", linkedReason, locationsWithLinks(2)],
    ["STORAGE_LOCATION_LAST_ACTIVE", lastActiveReason, [storageLocationsData[0], inactiveLocation]],
  ])("mantém o armário ativo e mostra o motivo após 409 %s na desativação", async (code, reason, refreshed) => {
    const { wrapper } = await mountView();
    await wrapper.get("[data-test='edit-1']").trigger("click");
    await wrapper.get("[data-test='field-active']").setValue(false);
    updateStorageLocation.mockRejectedValueOnce(apiError(409, { code }));
    listStorageLocations.mockResolvedValueOnce(refreshed);
    await wrapper.get("[data-test='btn-save']").trigger("click");
    await flushPromises();
    const active = wrapper.get<HTMLInputElement>("[data-test='field-active']");
    expect(active.element.checked).toBe(true);
    expect(active.element.disabled).toBe(true);
    expect(wrapper.get("#active-restrictions").text()).toContain(reason);
    expect(wrapper.find("[data-test='move-from-edit']").exists()).toBe(code === "STORAGE_LOCATION_HAS_MEDICATIONS");
  });

  it("volta para a realocação quando surgem vínculos antes do DELETE", async () => {
    const { wrapper } = await mountView();
    await wrapper.get("[data-test='delete-1']").trigger("click");
    deleteStorageLocation.mockRejectedValueOnce(apiError(409, { code: "STORAGE_LOCATION_HAS_MEDICATIONS" }));
    mockLinkedLocation();
    await wrapper.get("[data-test='confirm-delete']").trigger("click");
    await flushPromises();

    expect(wrapper.get("[role='dialog']").text()).toContain("2 medicamentos vinculados");
    expect(wrapper.find("[data-test='confirm-delete']").exists()).toBe(false);
    expect(wrapper.get("[data-test='location-row-1']").text()).toContain("Armário A1");
  });

  it("atualiza a restrição quando o DELETE retorna último armário ativo", async () => {
    const { wrapper } = await mountView();
    await wrapper.get("[data-test='delete-1']").trigger("click");
    deleteStorageLocation.mockRejectedValueOnce(apiError(409, { code: "STORAGE_LOCATION_LAST_ACTIVE" }));
    listStorageLocations.mockResolvedValueOnce([storageLocationsData[0], inactiveLocation]);
    await wrapper.get("[data-test='confirm-delete']").trigger("click");
    await flushPromises();

    expect(wrapper.get("[role='alert']").text()).toBe(lastActiveReason);
    expect(wrapper.get<HTMLButtonElement>("[data-test='confirm-delete']").element.disabled).toBe(true);
    expect(wrapper.get<HTMLButtonElement>("[data-test='delete-1']").element.disabled).toBe(true);
  });

  it.each([
    [422, { errors: { target_storage_location_id: ["The target storage location must be active and belong to the same facility."], "medication_ids.0": ["Each medication must be linked to the source storage location."] } },
      "O armário de destino precisa estar ativo e pertencer à mesma instituição. Cada medicamento precisa estar vinculado ao armário de origem."],
    [403, { message: "This action is unauthorized." }, "Você não tem permissão para realizar esta ação."],
  ])("mostra o erro %i da realocação traduzido no modal", async (status, data, message) => {
    mockLinkedLocation();
    const { wrapper } = await mountView();
    await wrapper.get("[data-test='move-1']").trigger("click");
    await flushPromises();
    await wrapper.get("[data-test='move-destination']").setValue("2");
    reassignStorageLocation.mockRejectedValueOnce(apiError(status, data));
    await wrapper.get("[data-test='confirm-move']").trigger("click");
    await flushPromises();

    expect(wrapper.get("[role='dialog']").get("[role='alert']").text()).toBe(message);
    expect(deleteStorageLocation).not.toHaveBeenCalled();
  });

  it("foca o diálogo, circula por Tab e devolve o foco ao cancelar ou pressionar Esc", async () => {
    const { wrapper } = await mountView();
    const trigger = wrapper.get<HTMLButtonElement>("[data-test='delete-1']");
    trigger.element.focus();
    await trigger.trigger("click");
    const dialog = wrapper.get("[role='dialog']");
    await vi.waitFor(() => expect(document.activeElement).toBe(dialog.element));

    await dialog.trigger("keydown", { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(dialog.get("[data-test='confirm-delete']").element);
    await dialog.trigger("keydown", { key: "Tab" });
    expect(document.activeElement).toBe(dialog.get("[aria-label='Fechar']").element);
    await dialog.trigger("keydown", { key: "Escape" });
    expect(wrapper.find("[role='dialog']").exists()).toBe(false);
    expect(document.activeElement).toBe(trigger.element);

    await trigger.trigger("click");
    await wrapper.get("[role='dialog']").findAll("button").find((button) => button.text() === "Cancelar")!.trigger("click");
    expect(wrapper.find("[role='dialog']").exists()).toBe(false);
    expect(document.activeElement).toBe(trigger.element);
    expect(deleteStorageLocation).not.toHaveBeenCalled();
  });

  it("mostra estado vazio quando não há locais", async () => {
    listStorageLocations.mockResolvedValueOnce([]);
    const { wrapper } = await mountView();
    await flushPromises();

    expect(wrapper.find("[data-test='empty']").exists()).toBe(true);
    expect(wrapper.find("[data-test='locations-table']").exists()).toBe(false);
  });

  it("fecha o diálogo ao clicar no backdrop", async () => {
    const { wrapper } = await mountView();
    await flushPromises();

    await wrapper.find("[data-test='btn-add']").trigger("click");
    expect(wrapper.find("[data-test='storage-location-dialog']").exists()).toBe(true);

    await wrapper.find("[data-test='dialog-overlay']").trigger("click");
    expect(wrapper.find("[data-test='storage-location-dialog']").exists()).toBe(false);
  });

  it("mostra erro de código duplicado vindo do 422 da API", async () => {
    createStorageLocation.mockRejectedValue({
      response: { data: { errors: { code: ["The code has already been taken."] } } },
    });
    const { wrapper } = await mountView();
    await flushPromises();

    await wrapper.find("[data-test='btn-add']").trigger("click");
    await wrapper.find("[data-test='field-name']").setValue("Armário A2");
    await wrapper.find("[data-test='field-code']").setValue("cabinet_a1");
    await wrapper.find("[data-test='btn-save']").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='field-code']").exists()).toBe(true);
    expect(wrapper.text()).toContain("Este código já está em uso nesta unidade.");
  });

  it("valida nome e código obrigatórios com mensagem do catálogo", async () => {
    const { wrapper } = await mountView();
    await flushPromises();

    await wrapper.find("[data-test='btn-add']").trigger("click");
    await wrapper.find("[data-test='btn-save']").trigger("click");
    await flushPromises();

    expect(createStorageLocation).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Informe o nome.");
    expect(wrapper.text()).toContain("Informe o código.");
  });

  it("renderiza o ícone como select estático com os ícones do domínio", async () => {
    const { wrapper } = await mountView();
    await flushPromises();

    await wrapper.find("[data-test='btn-add']").trigger("click");

    const select = wrapper.find("select[data-test='field-icon']");
    expect(select.exists()).toBe(true);
    // Não é mais um campo de texto livre.
    expect(wrapper.find("input[data-test='field-icon']").exists()).toBe(false);

    const values = select.findAll("option").map((o) => o.attributes("value"));
    // Os 4 ícones que o StorageLocationSeeder grava precisam existir,
    // senão o select renderizaria vazio para esses registros.
    expect(values).toEqual(
      expect.arrayContaining(["shelves", "kitchen", "vpn_key", "local_pharmacy"]),
    );
    // E a lista cobre o domínio até o cofre.
    expect(values).toEqual(expect.arrayContaining(["ac_unit", "lock", "warehouse"]));
  });

  it("mantém selecionado um ícone legado fora da lista", async () => {
    listStorageLocations.mockResolvedValue([
      {
        id: 9, facility_id: 1, name: "Despensa", code: "pantry_01",
        description: null, icon: "kitchen_alt", is_active: true,
        created_at: null, updated_at: null, deleted_at: null,
      },
    ]);
    const { wrapper } = await mountView();
    await flushPromises();

    await wrapper.find("[data-test='edit-9']").trigger("click");

    const select = wrapper.find<HTMLSelectElement>("select[data-test='field-icon']");
    expect(select.element.value).toBe("kitchen_alt");
    // Sem o fallback a opção não existiria e o valor sumiria do select.
    expect(select.findAll("option").map((o) => o.attributes("value")))
      .toContain("kitchen_alt");
  });
});
