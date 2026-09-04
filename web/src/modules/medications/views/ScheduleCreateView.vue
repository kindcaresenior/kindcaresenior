<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";

const router = useRouter();

const treatmentType = ref<"continuo" | "periodo">("continuo");
const showDuration = ref(false);

const toggleTreatment = (type: "continuo" | "periodo") => {
  treatmentType.value = type;
  showDuration.value = type === "periodo";
};

const submit = () => {
  // Criação de agendamento via API será implementada em tarefa dedicada.
  router.push("/medicamentos");
};
</script>

<template>
  <div
    class="schedule-create max-w-4xl mx-auto w-full px-4 py-6 md:px-10 md:py-10"
  >
    <!-- Cabeçalho -->
    <div class="space-y-3">
      <div class="flex items-center gap-2">
        <a
          class="inline-flex items-center text-sm font-semibold text-primary hover:underline gap-1 cursor-pointer"
          data-test="btn-back"
          @click="router.push('/medicamentos')"
        >
          <span class="material-symbols-outlined text-[18px]">arrow_back</span>
          Voltar para Medicamentos
        </a>
        <span class="text-outline-variant">•</span>
        <span class="text-xs text-on-surface-variant"
          >Agendamento de Medicamentos</span
        >
      </div>
      <div
        class="flex flex-col sm:flex-row justify-between items-start sm:items-center pt-1 gap-4"
      >
        <div>
          <h2 class="headline-lg text-on-background" data-test="page-title">
            Criar Agendamento
          </h2>
          <p class="body-md text-on-surface-variant mt-1">
            Preencha os detalhes para um novo agendamento de medicamento.
          </p>
        </div>
      </div>
    </div>

    <form class="space-y-6" data-test="schedule-form" @submit.prevent="submit">
      <!-- Seção 1: Identificação -->
      <section
        class="bg-surface-container-lowest rounded-xl shadow-[0_4px_24px_rgba(13,148,136,0.06)] border border-surface-variant p-6"
      >
        <h3
          class="headline-md text-on-surface mb-4 flex items-center gap-2 border-b border-surface-variant pb-2"
        >
          <span class="material-symbols-outlined text-primary">person</span>
          1. Identificação
        </h3>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="form-group">
            <label class="field-label" for="residente">Residente</label>
            <select
              id="residente"
              class="field"
              data-test="schedule-resident"
            >
              <option selected disabled value="">Selecione um residente</option>
            </select>
          </div>
          <div class="form-group">
            <label class="field-label" for="medicamento">Medicamento</label>
            <select
              id="medicamento"
              class="field"
              data-test="schedule-medication"
            >
              <option selected disabled value="">Selecione o medicamento</option>
            </select>
          </div>
        </div>
      </section>

      <!-- Seção 2: Prescrição Técnica -->
      <section
        class="bg-surface-container-lowest rounded-xl shadow-[0_4px_24px_rgba(13,148,136,0.06)] border border-surface-variant p-6"
      >
        <h3
          class="headline-md text-on-surface mb-4 flex items-center gap-2 border-b border-surface-variant pb-2"
        >
          <span class="material-symbols-outlined text-primary">science</span>
          2. Prescrição Técnica
        </h3>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="form-group">
            <label class="field-label" for="dosagem">Dosagem</label>
            <input
              id="dosagem"
              class="field"
              placeholder="Ex: 50mg, 1 comprimido, 10 UI"
              type="text"
              data-test="schedule-dosage"
            />
          </div>
          <div class="form-group">
            <label class="field-label" for="via">Via de Administração</label>
            <select id="via" class="field" data-test="schedule-route">
              <option selected disabled value="">Selecione a via</option>
              <option value="oral">Oral</option>
              <option value="intravenosa">Intravenosa</option>
              <option value="intramuscular">Intramuscular</option>
              <option value="subcutanea">Subcutânea</option>
            </select>
          </div>
        </div>
      </section>

      <!-- Seção 3: Agendamento -->
      <section
        class="bg-surface-container-lowest rounded-xl shadow-[0_4px_24px_rgba(13,148,136,0.06)] border border-surface-variant p-6"
      >
        <h3
          class="headline-md text-on-surface mb-4 flex items-center gap-2 border-b border-surface-variant pb-2"
        >
          <span class="material-symbols-outlined text-primary">schedule</span>
          3. Agendamento
        </h3>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="col-span-full flex flex-col gap-2 mb-2">
            <label class="field-label">Tipo de Tratamento</label>
            <div class="flex p-1 bg-surface-container-low rounded-lg w-fit">
              <button
                type="button"
                class="px-4 py-2 rounded-md label-md font-semibold transition-all"
                :class="
                  treatmentType === 'continuo'
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:bg-surface-container-high'
                "
                data-test="btn-continuous"
                @click="toggleTreatment('continuo')"
              >
                Uso Contínuo
              </button>
              <button
                type="button"
                class="px-4 py-2 rounded-md label-md font-semibold transition-all"
                :class="
                  treatmentType === 'periodo'
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:bg-surface-container-high'
                "
                data-test="btn-period"
                @click="toggleTreatment('periodo')"
              >
                Período Determinado
              </button>
            </div>
          </div>

          <div
            v-if="showDuration"
            class="col-span-full flex flex-col gap-2 mb-4 p-4 bg-surface rounded-lg border border-outline-variant/30"
            data-test="duration-row"
          >
            <label class="field-label">Duração do Tratamento</label>
            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                class="px-4 py-1.5 rounded-full border border-outline-variant body-sm hover:bg-primary hover:text-on-primary hover:border-primary transition-colors"
              >
                1 dia
              </button>
              <button
                type="button"
                class="px-4 py-1.5 rounded-full border border-outline-variant body-sm hover:bg-primary hover:text-on-primary hover:border-primary transition-colors"
              >
                2 dias
              </button>
              <button
                type="button"
                class="px-4 py-1.5 rounded-full border border-outline-variant body-sm hover:bg-primary hover:text-on-primary hover:border-primary transition-colors"
              >
                7 dias
              </button>
              <button
                type="button"
                class="px-4 py-1.5 rounded-full border border-outline-variant body-sm hover:bg-primary hover:text-on-primary hover:border-primary transition-colors"
              >
                14 dias
              </button>
              <button
                type="button"
                class="px-4 py-1.5 rounded-full border border-primary text-primary body-sm font-semibold hover:bg-primary/5 transition-colors flex items-center gap-1"
                data-test="btn-other-date"
              >
                <span class="material-symbols-outlined text-sm">calendar_today</span>
                Outra data
              </button>
              <input class="field !w-auto" type="date" data-test="other-date" />
            </div>
          </div>

          <div class="form-group">
            <label class="field-label" for="frequencia">Frequência</label>
            <select id="frequencia" class="field" data-test="schedule-frequency">
              <option selected disabled value="">Selecione</option>
              <option value="diario">Uso contínuo (Diário)</option>
              <option value="8h">A cada 8 horas</option>
              <option value="12h">A cada 12 horas</option>
              <option value="alternados">Dias alternados</option>
              <option value="unica">Dose única</option>
            </select>
          </div>
          <div class="form-group">
            <label class="field-label" for="data-inicio">Data de Início</label>
            <input id="data-inicio" class="field" type="date" data-test="schedule-start" />
          </div>
          <div class="form-group">
            <label class="field-label" for="hora-primeira">Horário da 1ª Dose</label>
            <input
              id="hora-primeira"
              class="field"
              type="time"
              data-test="schedule-first-time"
            />
          </div>
        </div>
      </section>

      <!-- Seção 4: Observações Especiais -->
      <section
        class="bg-surface-container-lowest rounded-xl shadow-[0_4px_24px_rgba(13,148,136,0.06)] border border-surface-variant p-6"
      >
        <h3
          class="headline-md text-on-surface mb-4 flex items-center gap-2 border-b border-surface-variant pb-2"
        >
          <span class="material-symbols-outlined text-primary">note_alt</span>
          4. Observações Especiais
        </h3>
        <div class="form-group">
          <label class="field-label" for="notas">Notas adicionais (opcional)</label>
          <textarea
            id="notas"
            class="field resize-y"
            rows="3"
            placeholder="Insira recomendações, como 'tomar em jejum', 'verificar pressão antes', etc."
            data-test="schedule-notes"
          ></textarea>
        </div>
      </section>

      <!-- Botões de ação -->
      <div class="flex justify-end items-center gap-4 pt-2">
        <button
          type="button"
          class="px-6 py-2 rounded-lg label-md text-on-surface-variant hover:bg-surface-container-high transition-colors"
          data-test="btn-cancel"
          @click="router.push('/medicamentos')"
        >
          Cancelar
        </button>
        <button
          type="submit"
          class="bg-primary text-on-primary label-md px-6 py-2 rounded-lg shadow-[0_4px_12px_rgba(13,148,136,0.15)] hover:bg-primary-container transition-all h-12 flex items-center justify-center min-w-[200px]"
          data-test="btn-submit-schedule"
        >
          Criar Agendamento
        </button>
      </div>
    </form>
  </div>
</template>
