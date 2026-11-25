export const ptBR = {
  anthropometry: {
    title: "Peso",
    register: "Registrar peso",
    empty: "Nenhum peso registrado",
    estimated: "Estimado",
    weight: "{value} kg",
    metrics: "IMC {bmi} · {height} cm",
    recorded: "Medido em {date} por {author}",
    change: "{weight} kg desde {date}",
    loadError: "Não foi possível carregar o peso.",
    form: {
      measuredAt: "Data e hora",
      weight: "Peso (kg)",
      height: "Altura (cm)",
      estimated: "Peso estimado (sem balança)",
      notes: "Observação (opcional)",
      preview: "IMC estimado: {bmi}",
      warning: "Diferença de {weight} kg em relação ao último registro ({date}). Confira o valor.",
      confirm: "Confirmo que conferi o peso.",
      saveError: "Não foi possível registrar o peso.",
    },
  },
};

export const en: typeof ptBR = {
  anthropometry: {
    title: "Weight",
    register: "Record weight",
    empty: "No weight recorded",
    estimated: "Estimated",
    weight: "{value} kg",
    metrics: "BMI {bmi} · {height} cm",
    recorded: "Measured on {date} by {author}",
    change: "{weight} kg since {date}",
    loadError: "Could not load the weight.",
    form: {
      measuredAt: "Date and time",
      weight: "Weight (kg)",
      height: "Height (cm)",
      estimated: "Estimated weight (without a scale)",
      notes: "Notes (optional)",
      preview: "Estimated BMI: {bmi}",
      warning: "Difference of {weight} kg from the last measurement ({date}). Check the value.",
      confirm: "I confirm that I checked the weight.",
      saveError: "Could not record the weight.",
    },
  },
};
