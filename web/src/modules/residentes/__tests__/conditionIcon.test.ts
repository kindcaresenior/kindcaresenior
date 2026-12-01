import { expect, it } from "vitest";
import { getConditionIcon } from "../domain/conditionIcon";

it.each([
  ["Hipertensão arterial", "monitor_heart"],
  ["Insuficiencia CARDIACA", "monitor_heart"],
  ["Pressão arterial", "monitor_heart"],
  ["ICC", "monitor_heart"],
  ["Depressão", "medical_information"],
  ["Hipotireoidismo primário", "medical_information"],
  ["Doença renal crônica", "nephrology"],
  ["Rins", "nephrology"],
  ["IRC", "nephrology"],
  ["DPOC", "pulmonology"],
  ["Asma", "pulmonology"],
  ["Alzheimer", "neurology"],
  ["Demência", "neurology"],
  ["AVC", "neurology"],
  ["DM", "bloodtype"],
  ["DM2", "bloodtype"],
  ["Diabetes", "bloodtype"],
  ["Admissão", "medical_information"],
  ["ICC2", "medical_information"],
  ["Fratura de fêmur", "medical_information"],
])("classifies %s as %s", (condition, icon) => {
  expect(getConditionIcon(condition)).toBe(icon);
});
