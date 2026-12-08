import { DESKTOP_IMAGE, type GuideArea } from "../types";
import hubImage from "../../assets/reports/hub.webp";
import occupancyImage from "../../assets/reports/occupancy.webp";

export const reports: GuideArea = {
  key: "reports",
  id: "relatorios",
  icon: "assessment",
  topics: [
    { key: "hub", route: "reports", image: { src: hubImage, ...DESKTOP_IMAGE } },
    { key: "residentEvolution", route: "resident-evolution-report" },
    { key: "nursingEvolutions", route: "reports-nursing-evolutions" },
    { key: "closedFacilities", route: "reports-nursing-evolutions", roles: ["admin"] },
    { key: "occupancy", route: "reports-occupancy", image: { src: occupancyImage, ...DESKTOP_IMAGE } },
    { key: "medicationAdherence", route: "reports-medication-adherence" },
    { key: "stock", route: "reports-stock" },
    { key: "nutrition", route: "reports-nutrition" },
    { key: "history", route: "dashboard-history" },
  ],
};
