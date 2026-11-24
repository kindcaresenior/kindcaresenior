// Catálogo do módulo de Sinais Vitais (`modules/vital-signs`).
//
// Rótulos e unidades dos sinais, mensagens de validação do formulário, avisos
// sobre registros legados (texto `[SINAIS_VITAIS]`) e textos do card da visão
// geral do residente. Os VALORES (120/80, 36,5...) nunca são traduzidos.

const ptBR = {
  vitalSigns: {
    labels: {
      blood_pressure: "Pressão arterial",
      heart_rate: "Frequência cardíaca",
      temperature: "Temperatura",
      oxygen_saturation: "Saturação de O₂",
      respiratory_rate: "Frequência respiratória",
      blood_glucose: "Glicemia",
    },
    abbreviations: {
      blood_pressure: "PA",
      heart_rate: "FC",
      temperature: "Temp",
      oxygen_saturation: "SpO2",
      respiratory_rate: "FR",
      blood_glucose: "Glicemia",
    },
    units: {
      blood_pressure: "mmHg",
      heart_rate: "bpm",
      temperature: "°C",
      oxygen_saturation: "%",
      respiratory_rate: "rpm",
      blood_glucose: "mg/dL",
    },
    fields: {
      systolic_pressure: "PA sistólica",
      diastolic_pressure: "PA diastólica",
      heart_rate: "Freq. cardíaca (FC)",
      temperature: "Temperatura",
      oxygen_saturation: "Saturação (SpO2)",
      respiratory_rate: "Freq. respiratória (FR)",
      blood_glucose: "Glicemia",
    },
    validation: {
      notANumber: "Informe um número.",
      notInteger: "Informe um número inteiro.",
      outOfRange: "O valor deve estar entre {min} e {max}.",
      tooManyDecimals: "Use no máximo {decimals} casa decimal.",
      pressureIncomplete: "Informe a pressão sistólica e a diastólica juntas.",
      diastolicNotLower: "A diastólica deve ser menor que a sistólica.",
    },
    legacy: {
      label: "registro em texto",
      history: "Registro original em texto",
      prefilled:
        "Preenchido a partir do registro em texto. Confira os valores antes de salvar.",
      notConverted:
        "O registro em texto não pôde ser convertido automaticamente ({values}). Digite a aferição correta, se for o caso.",
    },
    overview: {
      noStructured: "Nenhuma aferição de sinais vitais registrada",
      legacyHint: "Registros antigos em texto podem estar nas evoluções.",
      legacyLink: "Ver evoluções",
      loadError: "Não foi possível carregar os sinais vitais.",
      retry: "Tentar novamente",
    },
    messages: {
      loadError: "Erro ao carregar os sinais vitais",
    },
  },
};

export type VitalSignsMessages = typeof ptBR;

const en: VitalSignsMessages = {
  vitalSigns: {
    labels: {
      blood_pressure: "Blood pressure",
      heart_rate: "Heart rate",
      temperature: "Temperature",
      oxygen_saturation: "Oxygen saturation",
      respiratory_rate: "Respiratory rate",
      blood_glucose: "Blood glucose",
    },
    abbreviations: {
      blood_pressure: "BP",
      heart_rate: "HR",
      temperature: "Temp",
      oxygen_saturation: "SpO2",
      respiratory_rate: "RR",
      blood_glucose: "Glucose",
    },
    units: {
      blood_pressure: "mmHg",
      heart_rate: "bpm",
      temperature: "°C",
      oxygen_saturation: "%",
      respiratory_rate: "rpm",
      blood_glucose: "mg/dL",
    },
    fields: {
      systolic_pressure: "Systolic BP",
      diastolic_pressure: "Diastolic BP",
      heart_rate: "Heart rate (HR)",
      temperature: "Temperature",
      oxygen_saturation: "Saturation (SpO2)",
      respiratory_rate: "Resp. rate (RR)",
      blood_glucose: "Blood glucose",
    },
    validation: {
      notANumber: "Enter a number.",
      notInteger: "Enter a whole number.",
      outOfRange: "The value must be between {min} and {max}.",
      tooManyDecimals: "Use at most {decimals} decimal place.",
      pressureIncomplete: "Enter the systolic and diastolic pressure together.",
      diastolicNotLower: "Diastolic must be lower than systolic.",
    },
    legacy: {
      label: "text record",
      history: "Original text record",
      prefilled: "Filled in from the text record. Check the values before saving.",
      notConverted:
        "The text record could not be converted automatically ({values}). Enter the correct measurement, if needed.",
    },
    overview: {
      noStructured: "No vital signs measurement recorded",
      legacyHint: "Older text records may be in the nursing notes.",
      legacyLink: "View nursing notes",
      loadError: "Could not load the vital signs.",
      retry: "Try again",
    },
    messages: {
      loadError: "Could not load the vital signs",
    },
  },
};

export { ptBR, en };
