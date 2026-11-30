// Test router with the app's real paths, names and `meta.roles`, but stub views
// and no guard. Menus derive visibility from the route roles (TASK-735), so their
// tests must see the same roles as the app.
import { createMemoryHistory, createRouter, type RouteRecordRaw } from "vue-router";
import { routes } from "@/router";

const stub = { template: "<div />" };

export function createAppTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: routes.map(
      (r) => ({ path: r.path, name: r.name, meta: r.meta, component: stub }) as RouteRecordRaw,
    ),
  });
}
