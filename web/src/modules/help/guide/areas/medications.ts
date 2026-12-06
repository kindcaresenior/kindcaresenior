import { DESKTOP_IMAGE, MOBILE_IMAGE, type GuideArea } from "../types";
import scheduleImage from "../../assets/medications/schedule.webp";
import prescriptionImage from "../../assets/medications/prescription.webp";
import pharmacyImage from "../../assets/medications/pharmacy.webp";
import stockEntryImage from "../../assets/medications/stock-entry.webp";

export const medications: GuideArea = {
  key: "medications",
  id: "medicacao",
  icon: "medication",
  topics: [
    { key: "agenda", route: "medications-schedule", image: { src: scheduleImage, ...MOBILE_IMAGE } },
    { key: "check", route: "medications-schedule" },
    { key: "cancel", route: "medications-schedule" },
    { key: "prescription", route: "medication-schedule-new", image: { src: prescriptionImage, ...DESKTOP_IMAGE } },
    { key: "pharmacy", route: "medications-pharmacy", image: { src: pharmacyImage, ...DESKTOP_IMAGE } },
    { key: "medication", route: "medication-new" },
    { key: "stockEntry", route: "medications-stock-entry", image: { src: stockEntryImage, ...DESKTOP_IMAGE } },
    { key: "storage", route: "storage-locations" },
    { key: "deleteStorage", route: "storage-locations", roles: ["admin"] },
  ],
};
