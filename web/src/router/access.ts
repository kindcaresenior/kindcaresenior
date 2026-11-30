// Route access rule shared by the router guard and every menu (TASK-735).
// A route's `meta.roles` is the single source: a menu item is visible only when
// the current user can open the route it points to.
import { useRouter, type RouteMeta, type Router } from "vue-router";
import { usePermission } from "@/shared/composables/usePermission";

type HasRole = (roles: string | string[]) => boolean;

/** No `roles` means any signed-in user; otherwise the user needs one of them. */
export function metaAllowsUser(meta: RouteMeta, hasRole: HasRole): boolean {
  const roles = meta.roles;
  if (roles === undefined) return true;
  return hasRole(roles);
}

/** Whether the user can open the named route. Unknown names are never accessible. */
export function canAccessRoute(router: Router, name: string, hasRole: HasRole): boolean {
  const record = router.getRoutes().find((r) => r.name === name);
  return record !== undefined && metaAllowsUser(record.meta, hasRole);
}

/** Component helper: `canAccess("users")` for the installed router and signed-in user. */
export function useRouteAccess() {
  const router = useRouter();
  const { hasRole } = usePermission();
  return {
    canAccess: (name: string) => canAccessRoute(router, name, hasRole),
  };
}
