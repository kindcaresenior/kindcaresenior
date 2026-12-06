import { DESKTOP_IMAGE, MOBILE_IMAGE, type GuideArea } from "../types";
import listImage from "../../assets/residents/list.webp";
import detailImage from "../../assets/residents/detail.webp";
import dailyEvolutionImage from "../../assets/residents/daily-evolution.webp";

export const residents: GuideArea = {
  key: "residents",
  id: "residentes",
  icon: "groups",
  topics: [
    { key: "list", route: "resident-list", image: { src: listImage, ...DESKTOP_IMAGE } },
    { key: "register", route: "resident-new" },
    { key: "page", route: "resident-detail", image: { src: detailImage, ...DESKTOP_IMAGE } },
    { key: "allergies", route: "resident-detail", roles: ["admin", "nurse"] },
    { key: "health", route: "resident-detail", roles: ["admin", "nurse"] },
    { key: "vitals", route: "resident-detail" },
    { key: "weight", route: "resident-detail" },
    { key: "daily", route: "daily-evolution", image: { src: dailyEvolutionImage, ...MOBILE_IMAGE } },
  ],
};
