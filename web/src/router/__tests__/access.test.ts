// TASK-735: the route access rule shared by the guard and the menus.
import { describe, expect, it } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { canAccessRoute, metaAllowsUser } from "../access";

const page = { template: "<div />" };
const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: "/open", name: "open", component: page, meta: { requiresAuth: true } },
    { path: "/admin", name: "admin-only", component: page, meta: { requiresAuth: true, roles: ["admin"] } },
    { path: "/care", name: "care", component: page, meta: { requiresAuth: true, roles: ["nurse", "caregiver"] } },
  ],
});

const userWith = (roles: string[]) => (wanted: string | string[]) =>
  (Array.isArray(wanted) ? wanted : [wanted]).some((r) => roles.includes(r));

describe("route access", () => {
  it("a route without roles is open to any signed-in user", () => {
    expect(canAccessRoute(router, "open", userWith(["familiar"]))).toBe(true);
  });

  it("a route with roles needs one of them", () => {
    expect(canAccessRoute(router, "care", userWith(["caregiver"]))).toBe(true);
    expect(canAccessRoute(router, "care", userWith(["kitchen", "nurse"]))).toBe(true);
  });

  it("denies a user without any of the route roles", () => {
    expect(canAccessRoute(router, "admin-only", userWith(["nurse"]))).toBe(false);
  });

  it("denies an unknown route name", () => {
    expect(canAccessRoute(router, "missing", userWith(["admin"]))).toBe(false);
  });

  it("an empty roles list denies everyone, as the guard always did", () => {
    expect(metaAllowsUser({ roles: [] }, userWith(["admin"]))).toBe(false);
  });
});
