import { emergency } from "./areas/emergency";
import { reports } from "./areas/reports";
import type { GuideArea } from "./types";

/** Areas in the order they appear in the guide. */
export const GUIDE_AREAS: GuideArea[] = [emergency, reports];
