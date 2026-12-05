// Portuguese clinical terms are domain data. Patterns use normalized spelling.
const conditionIcons = [
  { icon: "monitor_heart", pattern: /\b(?:hipertens|cardio|cardiac|corac|(?:pressao\s+arterial|icc)\b)/ },
  { icon: "bloodtype", pattern: /\b(?:diabet|glicem|(?:sangue|dm2?)\b)/ },
  { icon: "neurology", pattern: /\b(?:alzheimer|cognit|demen|neuro|avc\b)/ },
  { icon: "pulmonology", pattern: /\b(?:pulm|respirat|(?:asma|dpoc)\b)/ },
  { icon: "nephrology", pattern: /\b(?:renal|(?:rins?|irc)\b)/ },
];

export function getConditionIcon(condition: string): string {
  const normalized = condition.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return conditionIcons.find(({ pattern }) => pattern.test(normalized))?.icon ?? "medical_information";
}
