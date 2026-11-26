// Catálogo do módulo de Prescrições (`modules/prescriptions`).
//
// Usado por stores e views que manipulam prescrições de residentes.

const ptBR = {
  prescriptions: {
    messages: {
      loadError: "Erro ao carregar medicamentos do residente",
      confirmError: "Erro ao confirmar administração da dose",
      suspendError: "Erro ao suspender medicamento",
      sosError: "Erro ao registrar dose sob demanda",
    },
  },
};

export type PrescriptionsMessages = typeof ptBR;

const en: PrescriptionsMessages = {
  prescriptions: {
    messages: {
      loadError: "Could not load resident medications",
      confirmError: "Could not confirm dose administration",
      suspendError: "Could not suspend medication",
      sosError: "Could not register SOS dose",
    },
  },
};

export { ptBR, en };