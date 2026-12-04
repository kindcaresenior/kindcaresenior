import { gettingStarted } from "./areas/getting-started";
import { residents } from "./areas/residents";
import { medications } from "./areas/medications";
import { nutrition } from "./areas/nutrition";
import { emergency } from "./areas/emergency";
import { team } from "./areas/team";
import { reports } from "./areas/reports";
import type { GuideArea } from "./types";

/** Areas in the order they appear in the guide. */
export const GUIDE_AREAS: GuideArea[] = [gettingStarted, residents, medications, nutrition, emergency, team, reports];
