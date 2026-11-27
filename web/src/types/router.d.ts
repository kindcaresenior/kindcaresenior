import "vue-router";

declare module "vue-router" {
    interface RouteMeta {
        requiresAuth?: boolean;
        roles?: string | string[];
        // The view teleports a search box into the topbar (mobile search button).
        topbarSearch?: boolean;
    }
}