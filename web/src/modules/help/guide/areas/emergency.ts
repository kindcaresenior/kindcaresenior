import { EMERGENCY_MANAGER_ROLES } from "@/modules/emergency/constants";
import type { GuideArea } from "../types";

export const emergency: GuideArea = {
  key: "emergency",
  id: "emergencia",
  icon: "emergency",
  topics: [
    { key: "sos", route: "emergency-sos" },
    { key: "contacts", route: "emergency-contacts" },
    { key: "manageContacts", route: "emergency-contact-new" },
    { key: "onCall", route: "on-call-list" },
    { key: "buildOnCall", route: "on-call-list", roles: EMERGENCY_MANAGER_ROLES },
  ],
};
