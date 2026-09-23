export interface VitalSign {
  key: "pa" | "fc" | "temp" | "spo2";
  label: string;
  unit: string;
  value: string;
}

const VITAL_META: Record<VitalSign["key"], { label: string; unit: string; pattern: RegExp }> = {
  pa: { label: "Pressão Arterial", unit: "mmHg", pattern: /PA:\s*(.+)/ },
  fc: { label: "Frequência Cardíaca", unit: "bpm", pattern: /FC:\s*(.+)/ },
  temp: { label: "Temperatura", unit: "°C", pattern: /Temp:\s*(.+)/ },
  spo2: { label: "Saturação O2", unit: "%", pattern: /SpO2:\s*(.+)/ },
};

export function parseVitalSignsFromNote(noteText: string): VitalSign[] {
  const match = noteText.match(/\[SINAIS_VITAIS\]([\s\S]*?)\[\/SINAIS_VITAIS\]/);
  if (!match) return [];

  const content = match[1];
  const signs: VitalSign[] = [];

  (Object.keys(VITAL_META) as VitalSign["key"][]).forEach((key) => {
    const { label, unit, pattern } = VITAL_META[key];
    const valueMatch = content.match(pattern);
    if (valueMatch) {
      signs.push({ key, label, unit, value: valueMatch[1].trim() });
    }
  });

  return signs;
}
