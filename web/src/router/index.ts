import { createRouter, createWebHistory } from "vue-router";
import HomeView from "../modules/Home.vue";
import { useAuthStore } from "../shared/stores/auth";
import { usePermission } from "../shared/composables/usePermission";
import LoginView from "../modules/auth/views/LoginView.vue";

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
    component: () => import("../modules/facilities/views/FacilityListView.vue"),
    meta: { requiresAdmin: true },
  },
  {
    path: "/instituicoes/nova",
    name: "facilities-new",
    component: () => import("../modules/facilities/views/FacilityFormView.vue"),
    meta: { requiresAdmin: true },
  },
  {
    path: "/instituicoes/:id/editar",
    name: "facilities-edit",
    component: () => import("../modules/facilities/views/FacilityFormView.vue"),
    meta: { requiresAdmin: true },
  },
  {
    path: "/usuarios",
    name: "users",
    component: () => import("../modules/users/views/UserListView.vue"),
    meta: { requiresAdmin: true },
  },
  {
    path: "/usuarios/novo",
    name: "users-new",
    component: () => import("../modules/users/views/UserFormView.vue"),
    meta: { requiresAdmin: true },
  },
  {
    path: "/usuarios/:id/editar",
    name: "users-edit",
    component: () => import("../modules/users/views/UserFormView.vue"),
    meta: { requiresAdmin: true },
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

router.beforeEach(async (to, from, next) => {
  const authStore = useAuthStore();
  const { hasRole } = usePermission();

  // Se já estiver autenticado e tentar acessar login, redireciona para home
  if (authStore.isLoggedIn && to.name === "login") {
    return next("/");
  }

  // Se a rota requer autenticação
  if (to.meta.requiresAuth) {
    if (!authStore.isLoggedIn) {
      return next({ name: "login", query: { redirect: to.path } });
    }

    // Verificar papel necessário (se especificado na meta)
    if (to.meta.roles) {
      const hasPerm = hasRole(to.meta.roles);
      if (!hasPerm) {
        return next("/"); // ou redirecionar para tela de "acesso negado"
      }
    }
  }

  next();
});

export default router;

export const useRouter = router;