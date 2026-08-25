import { createRouter, createWebHistory, type RouteLocationNormalized, type RouteLocationNormalizedLoaded } from "vue-router";
import HomeView from "@/modules/home/views/Home.vue";
import { useAuthStore } from "@/shared/stores/auth";
import { usePermission } from "@/shared/composables/usePermission";
import LoginView from "@/modules/auth/views/LoginView.vue";

const routes = [
  {
    path: "/",
    name: "home",
    component: HomeView,
  },
  {
    path: "/login",
    name: "login",
    component: LoginView,
    meta: { requiresAuth: false },
  },
  {
    path: "/instituicoes",
    name: "facilities",
    component: () => import("@/modules/facilities/views/FacilityListView.vue"),
    meta: { requiresAdmin: true },
  },
  {
    path: "/instituicoes/nova",
    name: "facilities-new",
    component: () => import("@/modules/facilities/views/FacilityFormView.vue"),
    meta: { requiresAdmin: true },
  },
  {
    path: "/instituicoes/:id/editar",
    name: "facilities-edit",
    component: () => import("@/modules/facilities/views/FacilityFormView.vue"),
    meta: { requiresAdmin: true },
  },
  {
    path: "/usuarios",
    name: "users",
    component: () => import("@/modules/users/views/UserListView.vue"),
    meta: { requiresAdmin: true },
  },
  {
    path: "/usuarios/novo",
    name: "users-new",
    component: () => import("@/modules/users/views/UserFormView.vue"),
    meta: { requiresAdmin: true },
  },
  {
    path: "/usuarios/:id/editar",
    name: "users-edit",
    component: () => import("@/modules/users/views/UserFormView.vue"),
    meta: { requiresAdmin: true },
  },
  {
    path: "/residentes",
    name: "resident-list",
    component: () => import("@/modules/residentes/views/ResidentListView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "enfermeiro", "cuidador"] },
  },
  {
    path: "/residentes/novo",
    name: "resident-new",
    component: () => import("@/modules/residentes/views/ResidentFormView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "enfermeiro"] },
  },
  {
    path: "/residentes/:id/editar",
    name: "resident-edit",
    component: () => import("@/modules/residentes/views/ResidentFormView.vue"),
    meta: { requiresAuth: true, roles: ["admin", "enfermeiro"] },
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

router.beforeEach(
  async (
    to: RouteLocationNormalized,
    _from: RouteLocationNormalizedLoaded,
  ) => {
    const authStore = useAuthStore();
    const { hasRole } = usePermission();

    // Se já estiver autenticado e tentar acessar login,
    // redireciona para home
    if (authStore.isAuthenticated && to.name === "login") {
      return "/";
    }

    // Se a rota requer autenticação
    if (to.meta.requiresAuth) {
      if (!authStore.isAuthenticated) {
        return {
          name: "login",
          query: {
            redirect: to.path,
          },
        };
      }

      if (to.meta.roles && !hasRole(to.meta.roles)) {
        return "/";
      }
    }

    // Se a rota não requer autenticação
    if (!to.meta.requiresAuth && authStore.isAuthenticated) {
      return "/";
    }

    // Permite a navegação
    return true;
  },
);

export const useRouter = router;

export default router;