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
    generalCondition: {
      label: "Estado geral",
      good: "Bom / Estável",
      regular: "Regular",
      compromised: "Comprometido",
    },
    daily: {
      title: "Evolução Diária",
      subtitle: "Registre a evolução de cada residente ativo hoje.",
      unit: "Unidade: {name}",
      counters: {
        pending: "Pendentes",
        completed: "Concluídos",
        total: "Total",
        progress: "{percent}% finalizado",
      },
      search: {
        placeholder: "Buscar por nome ou quarto",
        label: "Buscar residente",
      },
      filters: {
        label: "Filtrar por situação",
        all: "Todos",
        pending: "Pendentes",
        completed: "Concluídos",
      },
      status: {
        pending: "Pendente",
        completed: "Concluído",
      },
      card: {
        age: "{age} anos",
        room: "Quarto {room}",
        noRoom: "Sem quarto",
        register: "Registrar evolução",
        saved: "Evolução registrada",
        complement: "Complementar observação",
        recordedAt: "Evoluído às {time} por {author}",
        recordedAtUnknownAuthor: "Evoluído às {time}",
      },
      states: {
        error: "Não foi possível carregar o painel de evoluções.",
        retry: "Tentar novamente",
        refresh: "Atualizar",
        empty: "Nenhum residente ativo nesta unidade.",
        noResults: "Nenhum residente encontrado para o filtro atual.",
        allDone: "Todas as evoluções de hoje foram registradas.",
      },
      form: {
        title: "Registrar evolução",
        titleComplement: "Complementar observação",
        vitals: "Sinais vitais",
        assessment: "Avaliação",
        description: "Descrição",
        placeholder: "Descreva o estado do residente, queixas e condutas adotadas...",
        quickPhrasesLabel: "Frases rápidas",
        shift: "Turno",
        emptyHint: "Preencha a descrição ou algum sinal vital, estado geral ou consciência.",
        discardConfirm: "Descartar o que foi digitado?",
        save: "Salvar evolução",
        saving: "Salvando...",
        cancel: "Cancelar",
        close: "Fechar formulário",
        saved: "Evolução de {name} registrada.",
        saveError: "Não foi possível registrar a evolução.",
      },
      quickPhrases: {
        diet: "Dieta bem tolerada.",
        noPain: "Sem queixas álgicas.",
        repositioning: "Mudança de decúbito 2/2h.",
        sleep: "Sono preservado.",
      },
      loadError: "Não foi possível carregar o painel de evoluções",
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
    generalCondition: {
      label: "General condition",
      good: "Good / Stable",
      regular: "Fair",
      compromised: "Compromised",
    },
    daily: {
      title: "Daily Evolution",
      subtitle: "Record today's evolution for each active resident.",
      unit: "Facility: {name}",
      counters: {
        pending: "Pending",
        completed: "Completed",
        total: "Total",
        progress: "{percent}% done",
      },
      search: {
        placeholder: "Search by name or room",
        label: "Search resident",
      },
      filters: {
        label: "Filter by status",
        all: "All",
        pending: "Pending",
        completed: "Completed",
      },
      status: {
        pending: "Pending",
        completed: "Completed",
      },
      card: {
        age: "{age} years old",
        room: "Room {room}",
        noRoom: "No room",
        register: "Record evolution",
        saved: "Evolution recorded",
        complement: "Add observation",
        recordedAt: "Recorded at {time} by {author}",
        recordedAtUnknownAuthor: "Recorded at {time}",
      },
      states: {
        error: "Could not load the evolution panel.",
        retry: "Try again",
        refresh: "Refresh",
        empty: "No active residents in this facility.",
        noResults: "No residents match the current filter.",
        allDone: "All of today's evolutions have been recorded.",
      },
      form: {
        title: "Record evolution",
        titleComplement: "Add observation",
        vitals: "Vital signs",
        assessment: "Assessment",
        description: "Description",
        placeholder: "Describe the resident's condition, complaints and actions taken...",
        quickPhrasesLabel: "Quick phrases",
        shift: "Shift",
        emptyHint: "Fill in the description or any vital sign, general condition or consciousness.",
        discardConfirm: "Discard what you typed?",
        save: "Save evolution",
        saving: "Saving...",
        cancel: "Cancel",
        close: "Close form",
        saved: "Evolution recorded for {name}.",
        saveError: "Could not record the evolution.",
      },
      quickPhrases: {
        diet: "Diet well tolerated.",
        noPain: "No pain complaints.",
        repositioning: "Repositioned every 2 hours.",
        sleep: "Sleep preserved.",
      },
      loadError: "Could not load the evolution panel",
    },
  },
};

export { ptBR, en };
