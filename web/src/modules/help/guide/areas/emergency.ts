import { EMERGENCY_MANAGER_ROLES } from "@/modules/emergency/constants";
import { DESKTOP_IMAGE, MOBILE_IMAGE, type GuideArea } from "../types";
import contactsImage from "../../assets/emergency/contacts.webp";
import onCallImage from "../../assets/emergency/on-call.webp";
import sosImage from "../../assets/emergency/sos.webp";

export const emergency: GuideArea = {
  key: "emergency",
  id: "emergencia",
  icon: "emergency",
  topics: [
    { key: "sos", route: "emergency-sos", image: { src: sosImage, ...MOBILE_IMAGE } },
    { key: "contacts", route: "emergency-contacts", image: { src: contactsImage, ...DESKTOP_IMAGE } },
    { key: "manageContacts", route: "emergency-contact-new" },
    { key: "onCall", route: "on-call-list" },
    {
      key: "buildOnCall",
      route: "on-call-list",
      roles: EMERGENCY_MANAGER_ROLES,
      image: { src: onCallImage, ...DESKTOP_IMAGE },
    },
  ],
};
