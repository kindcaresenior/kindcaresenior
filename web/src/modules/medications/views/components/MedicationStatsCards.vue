<script setup lang="ts">
defineProps<{
  pending: number;
  administered: number;
  late: number;
}>();
</script>

<template>
  <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
    <!-- Pendentes hoje -->
    <div
      class="bg-surface-container-lowest rounded-xl p-6 shadow-[0_4px_24px_rgba(13,148,136,0.06)] border-t-4 border-outline-variant flex items-center gap-4"
      data-test="stat-pending"
    >
      <div
        class="w-12 h-12 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant"
      >
        <span class="material-symbols-outlined">pending_actions</span>
      </div>
      <div>
        <p class="label-md text-on-surface-variant">Pendentes hoje</p>
        <p class="display-lg text-on-surface">{{ pending }}</p>
      </div>
    </div>

    <!-- Realizados -->
    <div
      class="bg-surface-container-lowest rounded-xl p-6 shadow-[0_4px_24px_rgba(13,148,136,0.06)] border-t-4 border-primary flex items-center gap-4"
      data-test="stat-administered"
    >
      <div
        class="w-12 h-12 rounded-full bg-primary-container/10 flex items-center justify-center text-primary"
      >
        <span class="material-symbols-outlined">task_alt</span>
      </div>
      <div>
        <p class="label-md text-on-surface-variant">Realizados</p>
        <p class="display-lg text-on-surface">{{ administered }}</p>
      </div>
    </div>

    <!-- Atrasados -->
    <div
      class="bg-surface-container-lowest rounded-xl p-6 shadow-[0_4px_24px_rgba(13,148,136,0.06)] border-t-4 border-secondary flex items-center gap-4"
      data-test="stat-late"
    >
      <div
        class="w-12 h-12 rounded-full bg-secondary-container/10 flex items-center justify-center text-secondary"
      >
        <span class="material-symbols-outlined">warning</span>
      </div>
      <div>
        <p class="label-md text-secondary">Atrasados</p>
        <p class="display-lg text-secondary">{{ late }}</p>
      </div>
    </div>
  </div>
</template>
