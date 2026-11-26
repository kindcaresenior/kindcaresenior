// Catálogo do módulo de Histórico de Saúde (`modules/health-records`).
//
// Usado por stores e views que manipulam registros de saúde de residentes.

const ptBR = {
  healthRecords: {
    messages: {
      loadError: "Erro ao carregar histórico de saúde",
      createError: "Erro ao criar registro de saúde",
      updateError: "Erro ao atualizar registro de saúde",
      deleteError: "Erro ao excluir registro de saúde",
    },
  },
};

export type HealthRecordsMessages = typeof ptBR;

const en: HealthRecordsMessages = {
  healthRecords: {
    messages: {
      loadError: "Could not load health records",
      createError: "Could not create health record",
      updateError: "Could not update health record",
      deleteError: "Could not delete health record",
    },
  },
};

export { ptBR, en };