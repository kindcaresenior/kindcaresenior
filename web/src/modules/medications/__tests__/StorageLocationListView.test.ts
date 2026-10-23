import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import { setUser } from "@/shared/stores/auth";

const listStorageLocations = vi.fn();
const createStorageLocation = vi.fn();
const updateStorageLocation = vi.fn();
const deleteStorageLocation = vi.fn();

vi.mock("../api", () => ({
  listStorageLocations: (...args: unknown[]) => listStorageLocations(...args),
  createStorageLocation: (...args: unknown[]) => createStorageLocation(...args),
  updateStorageLocation: (...args: unknown[]) => updateStorageLocation(...args),
  deleteStorageLocation: (...args: unknown[]) => deleteStorageLocation(...args),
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
    description: "Medicamentos Orais", icon: "shelves", is_active: true,
    created_at: null, updated_at: null, deleted_at: null,
  },
  {
    id: 2, facility_id: 1, name: "Geladeira 01", code: "fridge_01",
    description: null, icon: "kitchen", is_active: false,
    created_at: null, updated_at: null, deleted_at: null,
  },
];

async function mountView() {
  const pinia = createPinia();
  setActivePinia(pinia);
  setUser({
    id: 1, name: "User", email: "user@test.com",
    facility_id: 1, status: "active", roles: ["admin"],
  });
  const router = buildRouter();
  const wrapper = mount(StorageLocationListView, {
    global: { plugins: [pinia, router] },
  });
  await router.isReady();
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

  it("confirma e exclui um local ao clicar em Excluir", async () => {
    const { wrapper } = await mountView();
    await flushPromises();

    vi.spyOn(window, "confirm").mockReturnValue(true);

    await wrapper.find("[data-test='delete-1']").trigger("click");
    await flushPromises();

    expect(deleteStorageLocation).toHaveBeenCalledWith(1);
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
