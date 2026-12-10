import { DESKTOP_IMAGE, MOBILE_IMAGE, type GuideArea } from "../types";
import dashboardImage from "../../assets/getting-started/dashboard.webp";
import loginImage from "../../assets/getting-started/login.webp";
import mobileMenuImage from "../../assets/getting-started/mobile-menu.webp";
import settingsImage from "../../assets/getting-started/settings.webp";

export const gettingStarted: GuideArea = {
  key: "gettingStarted",
  id: "primeiros-passos",
  icon: "rocket_launch",
  topics: [
    { key: "signIn", route: "login", image: { src: loginImage, ...DESKTOP_IMAGE } },
    { key: "signInCode", route: "login" },
    { key: "forgotPassword", route: "forgot-password" },
    { key: "homeDesktop", route: "dashboard", image: { src: dashboardImage, ...DESKTOP_IMAGE } },
    { key: "homePhone", route: "dashboard", image: { src: mobileMenuImage, ...MOBILE_IMAGE } },
    { key: "language", route: "settings", image: { src: settingsImage, ...DESKTOP_IMAGE } },
    { key: "changePassword", route: "settings" },
    { key: "sessions", route: "settings" },
  ],
};
