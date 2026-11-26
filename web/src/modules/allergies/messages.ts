// Catálogo do módulo de Alergias (`modules/allergies`).
//
// Usado por stores e views que manipulam alergias de residentes.

const ptBR = {
  allergies: {
    messages: {
      loadError: "Erro ao carregar alergias",
      createError: "Erro ao adicionar alergia",
      deleteError: "Erro ao remover alergia",
    },
  },
};

export type AllergiesMessages = typeof ptBR;

const en: AllergiesMessages = {
  allergies: {
    messages: {
      loadError: "Could not load allergies",
      createError: "Could not add allergy",
      deleteError: "Could not remove allergy",
    },
  },
};

export { ptBR, en };