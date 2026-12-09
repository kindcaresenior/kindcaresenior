import type { Router } from "vue-router";

export function authDestination(router: Router, redirect: unknown): string {
  if (typeof redirect !== "string" || !/^\/(?![/\\])/.test(redirect)) return "/dashboard";
  const destination = router.resolve(redirect);
  return destination.meta.requiresAuth && destination.name !== "first-access" ? redirect : "/dashboard";
}
