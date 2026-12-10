import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";

const fetchUsers = vi.fn();
const updateUser = vi.fn();
const createUser = vi.fn();
const fetchUser = vi.fn();
const resendInvitation = vi.fn();
const revokeInvitation = vi.fn();

vi.mock("../api", () => ({
  fetchUsers: (...args: unknown[]) => fetchUsers(...args),
  updateUser: (...args: unknown[]) => updateUser(...args),
  createUser: (...args: unknown[]) => createUser(...args),
  fetchUser: (...args: unknown[]) => fetchUser(...args),
  resendInvitation: (...args: unknown[]) => resendInvitation(...args),
  revokeInvitation: (...args: unknown[]) => revokeInvitation(...args),
}));

vi.mock("@/modules/facilities/api", () => ({
  fetchFacilities: () => Promise.resolve([
    { id: 1, name: "Unidade Centro" },
    { id: 2, name: "Unidade Norte" },
  ]),
}));

import UserListView from "../views/UserListView.vue";
import { setUser } from "@/shared/stores/auth";

const makeUsers = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    name: `Usuário ${i + 1}`,
    email: `user${i + 1}@test.com`,
    facility_id: 1,
    status: i % 3 === 0 ? "inactive" : "active",
    roles: ["caregiver"],
  }));

describe("UserListView", () => {
  beforeEach(() => {
    fetchUsers.mockReset();
    updateUser.mockReset();
    createUser.mockReset();
    fetchUser.mockReset();
    updateUser.mockResolvedValue({
      id: 2,
      name: "Usuário 2",
      email: "user2@test.com",
      facility_id: 1,
      status: "inactive",
      roles: ["caregiver"],
    });
  });

  async function mountPage(users: unknown[] = makeUsers(10)) {
    const pinia = createPinia();
    setActivePinia(pinia);
    fetchUsers.mockResolvedValue(users);
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
    const wrapper = mount(UserListView, {
      global: { plugins: [pinia] },
    });
    await flushPromises();
    return wrapper;
  }

  it("shows the head nurse with the nurse badge", async () => {
    const wrapper = await mountPage([{ ...makeUsers(1)[0], status: "inactive", roles: ["head_nurse", "nurse"] }]);

    expect(wrapper.findAll(".badge-success").map((badge) => badge.text())).toContain("Enfermeira chefe");
  });

  it("offers nutritionist and kitchen in the role filter", async () => {
    const wrapper = await mountPage();
    await wrapper.get("[data-test='filter-btn']").trigger("click");
    expect(wrapper.find("option[value='nutritionist']").exists()).toBe(true);
    expect(wrapper.find("option[value='kitchen']").exists()).toBe(true);
  });

  it("lists users of the facility the admin picks, starting with their own", async () => {
    const wrapper = await mountPage();
    expect(fetchUsers).toHaveBeenCalledWith(1);

    const select = wrapper.get("[data-test='facility-select']");
    expect((select.element as HTMLSelectElement).value).toBe("1");
    await select.setValue("2");
    await flushPromises();

    expect(fetchUsers).toHaveBeenLastCalledWith(2);
  });

  it("loads and lists users from the real API", async () => {
    const wrapper = await mountPage();
    expect(fetchUsers).toHaveBeenCalledTimes(1);
    expect(wrapper.find("[data-test='user-table']").exists()).toBe(true);
    // PAGE_SIZE = 8 → primeira página mostra 8 de 10
    expect(wrapper.findAll("[data-test='user-row']").length).toBe(8);
    expect(wrapper.find("[data-test='pagination-info']").text()).toContain("de 10 usuários");
  });

  it("renders the avatar image when a user has photo_url", async () => {
    const users = [
      { id: 1, name: "Maria Souza", email: "maria@test.com", facility_id: 1, status: "active", roles: ["admin"], photo_url: "https://example.com/maria.jpg" },
      { id: 2, name: "João Ramos", email: "joao@test.com", facility_id: 1, status: "active", roles: ["nurse"], photo_url: null },
    ];
    const wrapper = await mountPage(users);

    const img = wrapper.find("img[src='https://example.com/maria.jpg']");
    expect(img.exists()).toBe(true);
    expect(img.attributes("alt")).toBe("Maria Souza");
    expect(wrapper.find("[data-test='user-table'] img[src='https://example.com/maria.jpg'] + div").exists()).toBe(false);
  });

  it("renders initials when users have no photo_url", async () => {
    const wrapper = await mountPage(makeUsers(3));

    expect(wrapper.findAll("img").length).toBe(0);
    expect(wrapper.text()).toContain("U1");
    expect(wrapper.text()).toContain("U2");
  });

  it("renders the page header and new-user button", async () => {
    const wrapper = await mountPage();
    expect(wrapper.text()).toContain("Usuários");
    expect(wrapper.text()).toContain("Gerencie os acessos e perfis da equipe.");
    expect(wrapper.find("[data-test='new-user']").exists()).toBe(true);
  });

  it("filters users via the search input (client-side, debounced)", async () => {
    const users = [
      { id: 1, name: "Carlos Silva", email: "carlos@test.com", facility_id: 1, status: "active", roles: ["admin"] },
      { id: 2, name: "Ana Paula", email: "ana@test.com", facility_id: 1, status: "active", roles: ["nurse"] },
      { id: 3, name: "Beto Lima", email: "beto@test.com", facility_id: 1, status: "inactive", roles: ["caregiver"] },
    ];
    const wrapper = await mountPage(users);

    await wrapper.find("[data-test='search-input']").setValue("Carlos");
    await new Promise((resolve) => setTimeout(resolve, 350));
    await flushPromises();

    expect(wrapper.findAll("[data-test='user-row']").length).toBe(1);
    expect(wrapper.text()).toContain("Carlos Silva");
  });

  it("deactivates a user only after confirmation", async () => {
    const wrapper = await mountPage();

    // Usuário 2 (ativo) → botão de desativar
    await wrapper.find("[data-test='deactivate-user-2']").trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Desativar usuário?");
    expect(wrapper.text()).toContain("O usuário não poderá mais acessar o sistema.");

    await wrapper.find("[data-test='confirm-action']").trigger("click");
    await flushPromises();

    expect(updateUser).toHaveBeenCalledWith(2, { status: "inactive" });
  });

  it("disables the previous button on the first page", async () => {
    const wrapper = await mountPage();
    const prev = wrapper.find("[data-test='prev-page']");
    expect((prev.element as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("UserListView e-mail invitation (TASK-781c)", () => {
  const invited = {
    id: 7,
    name: "Convidada",
    email: "convidada@test.com",
    facility_id: 1,
    status: "active",
    roles: ["caregiver"],
    can_send_invitation: true,
    invitation: { status: "send_failed", expires_at: "2026-12-12T10:00:00Z", sent_at: null },
  };
  const plain = { id: 8, name: "Sem convite", email: "sem@test.com", facility_id: 1, status: "active", roles: ["nurse"], invitation: null, can_send_invitation: true };

  async function mountWith(invitations: boolean) {
    const pinia = createPinia();
    setActivePinia(pinia);
    fetchUsers.mockResolvedValue([invited, plain]);
    setUser({ id: 1, name: "Admin", email: "admin@test.com", facility_id: 1, status: "active", roles: ["admin"], features: { invitations } });
    const wrapper = mount(UserListView, { global: { plugins: [pinia] } });
    await flushPromises();
    return wrapper;
  }

  beforeEach(() => {
    resendInvitation.mockReset();
    revokeInvitation.mockReset();
  });

  it("offers a first invitation without an existing invitation badge", async () => {
    const wrapper = await mountWith(true);

    expect(wrapper.get("[data-test='invitation-status-7']").text()).toBe("Falha no envio do convite");
    expect(wrapper.find("[data-test='invitation-status-8']").exists()).toBe(false);
    const invite = wrapper.get("[data-test='resend-invitation-8']");
    expect(wrapper.find("[data-test='revoke-invitation-8']").exists()).toBe(false);
    expect(invite.attributes("aria-label")).toBe("Enviar convite para Sem convite");
    resendInvitation.mockResolvedValue({ ...plain, invitation: { status: "pending", expires_at: "2026-12-12T12:00:00Z", sent_at: null } });
    await invite.trigger("click");
    await flushPromises();
    expect(resendInvitation).toHaveBeenCalledWith(8);
    expect(wrapper.get("[data-test='invitation-status-8']").text()).toBe("Convite na fila");
  });

  it("filters the invitations awaiting acceptance", async () => {
    const wrapper = await mountWith(true);
    await wrapper.get("[data-test='filter-btn']").trigger("click");

    await wrapper.get("[data-test='filter-invitation']").setValue("open");

    expect(wrapper.findAll("[data-test='user-row']").length).toBe(1);
    expect(wrapper.text()).toContain("Convidada");
    await wrapper.get("[data-test='clear-filters']").trigger("click");
    expect(wrapper.findAll("[data-test='user-row']").length).toBe(2);
  });

  it("resends a failed invitation and updates the row", async () => {
    resendInvitation.mockResolvedValue({ ...invited, invitation: { status: "pending", expires_at: "2026-12-12T12:00:00Z", sent_at: null } });
    const wrapper = await mountWith(true);

    await wrapper.get("[data-test='resend-invitation-7']").trigger("click");
    await flushPromises();

    expect(resendInvitation).toHaveBeenCalledWith(7);
    expect(wrapper.get("[data-test='invitation-status-7']").text()).toBe("Convite na fila");
  });

  it("cancels the invitation", async () => {
    revokeInvitation.mockResolvedValue({ ...invited, invitation: { status: "revoked", expires_at: "2026-12-12T10:00:00Z", sent_at: null } });
    const wrapper = await mountWith(true);

    await wrapper.get("[data-test='revoke-invitation-7']").trigger("click");
    await flushPromises();

    expect(revokeInvitation).toHaveBeenCalledWith(7);
    expect(wrapper.get("[data-test='invitation-status-7']").text()).toBe("Convite cancelado");
    expect(wrapper.find("[data-test='revoke-invitation-7']").exists()).toBe(false);
  });

  it("offers no resend while the installation has invitations off", async () => {
    const wrapper = await mountWith(false);

    expect(wrapper.find("[data-test='resend-invitation-7']").exists()).toBe(false);
    // Cancelling stays available: it only stops the link already sent.
    expect(wrapper.find("[data-test='revoke-invitation-7']").exists()).toBe(true);
  });
});
