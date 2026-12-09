import "vue-router";

declare module "vue-router" {
    interface RouteMeta {
        allowAuthenticated?: boolean;
        requiresAuth?: boolean;
        hideShell?: boolean;
        roles?: string | string[];
        // The view teleports a search box into the topbar (mobile search button).
        topbarSearch?: boolean;
    }
}