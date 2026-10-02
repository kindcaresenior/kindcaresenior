// Catálogo do módulo de Evoluções de Enfermagem (`modules/nursing-notes`).
//
// Usado por stores e views que manipulam evoluções de enfermagem de residentes.

const ptBR = {
  nursingNotes: {
    messages: {
      loadError: "Erro ao carregar evoluções de enfermagem",
      createError: "Erro ao criar evolução de enfermagem",
      updateError: "Erro ao atualizar evolução de enfermagem",
      deleteError: "Erro ao excluir evolução de enfermagem",
    },
  },
};

export type NursingNotesMessages = typeof ptBR;

const en: NursingNotesMessages = {
  nursingNotes: {
    messages: {
      loadError: "Could not load nursing notes",
      createError: "Could not create nursing note",
      updateError: "Could not update nursing note",
      deleteError: "Could not delete nursing note",
    },
  },
};

export { ptBR, en };