<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute } from "vue-router";

export interface NavSubItem {
  label: string;
  icon: string;
  to: { name: string };
}

export interface NavItem {
  label: string;
  icon: string;
  to?: { name: string } | null;
  children?: NavSubItem[];
}

const props = defineProps<{ item: NavItem }>();

const route = useRoute();

const expanded = ref(false);

const MEDICATION_ROUTES = new Set([
  "medications-hub",
  "medications-schedule",
  "medications-pharmacy",
  "medication-new",
  "medication-edit",
  "medication-schedule-new",
  "medication-schedule-edit",
]);

const isMedicationModuleActive = computed(() =>
  MEDICATION_ROUTES.has(route.name as string),
);

const isExpanded = computed(() => {
  if (
    props.item.children &&
    props.item.label === "Medicamentos" &&
    isMedicationModuleActive.value
  ) {
    return true;
  }
  return expanded.value;
});

function toggleExpand() {
  expanded.value = !expanded.value;
}

const isItemActive = computed(() => {
  if (props.item.to && route.name === props.item.to.name) return true;
  if (props.item.children) {
    return props.item.children.some((child) => route.name === child.to.name);
  }
  return false;
});

function isSubItemActive(child: NavSubItem): boolean {
  return route.name === child.to.name;
}
</script>

<template>
  <li>
    <template v-if="item.children">
      <div
        class="flex items-center justify-between px-4 py-3 rounded-lg font-label-md text-label-md cursor-pointer transition-colors"
        :class="
          isItemActive
            ? 'bg-primary/10 text-primary font-bold border-l-4 border-primary'
            : 'text-on-surface-variant hover:bg-surface-variant hover:text-on-surface'
        "
        data-test="nav-parent"
        @click="toggleExpand"
      >
        <div class="flex items-center gap-3">
          <span class="material-symbols-outlined">{{ item.icon }}</span>
          <span>{{ item.label }}</span>
        </div>
        <span
          class="material-symbols-outlined text-lg transition-transform"
          :class="{ 'rotate-180': isExpanded }"
          >expand_more</span
        >
      </div>
      <ul
        v-if="isExpanded"
        class="mt-1.5 ml-4 pl-3.5 border-l-2 border-outline-variant/40 space-y-1"
      >
        <li v-for="child in item.children" :key="child.label">
          <RouterLink
            :to="child.to"
            class="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors"
            :class="
              isSubItemActive(child)
                ? 'text-primary bg-primary/5'
                : 'text-on-surface-variant hover:text-primary hover:bg-primary/5'
            "
          >
            <div class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base">{{ child.icon }}</span>
              <span>{{ child.label }}</span>
            </div>
            <span v-if="isSubItemActive(child)" class="w-1.5 h-1.5 rounded-full bg-primary"></span>
          </RouterLink>
        </li>
      </ul>
    </template>
    <RouterLink
      v-else-if="item.to"
      :to="item.to"
      class="flex items-center gap-3 px-4 py-3 rounded-lg font-label-md text-label-md transition-colors"
      :class="
        isItemActive
          ? 'bg-primary text-on-primary shadow-sm'
          : 'text-on-surface-variant hover:bg-surface-variant hover:text-on-surface'
      "
    >
      <span class="material-symbols-outlined" :class="{ 'fill-icon': isItemActive }">{{
        item.icon
      }}</span>
      {{ item.label }}
    </RouterLink>
    <a
      v-else
      href="#"
      @click.prevent
      class="flex items-center gap-3 px-4 py-3 rounded-lg font-label-md text-label-md text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors cursor-pointer"
    >
      <span class="material-symbols-outlined">{{ item.icon }}</span>
      {{ item.label }}
    </a>
  </li>
</template>