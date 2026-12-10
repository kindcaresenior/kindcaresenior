import { DESKTOP_IMAGE, MOBILE_IMAGE, type GuideArea } from "../types";
import clinicalImage from "../../assets/nutrition/clinical.webp";
import dashboardImage from "../../assets/nutrition/dashboard.webp";
import intakeImage from "../../assets/nutrition/intake.webp";
import kitchenImage from "../../assets/nutrition/kitchen.webp";

export const nutrition: GuideArea = {
  key: "nutrition",
  id: "nutricao",
  icon: "restaurant_menu",
  topics: [
    { key: "dashboard", route: "nutrition-dashboard", image: { src: dashboardImage, ...DESKTOP_IMAGE } },
    { key: "clinicalList", route: "nutrition-prescription-new", image: { src: clinicalImage, ...DESKTOP_IMAGE } },
    { key: "prescribe", route: "nutrition-prescription-create" },
    { key: "prescriptionVersion", route: "nutrition-prescription-view" },
    { key: "kitchen", route: "nutrition-kitchen-map", image: { src: kitchenImage, ...DESKTOP_IMAGE } },
    { key: "kitchenLabels", route: "nutrition-kitchen-map" },
    { key: "registerMeal", route: "nutrition-intake-register", image: { src: intakeImage, ...MOBILE_IMAGE } },
    { key: "registerHydration", route: "nutrition-intake-register" },
  ],
};
