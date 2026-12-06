import { DESKTOP_IMAGE, type GuideArea } from "../types";
import employeesImage from "../../assets/team/employees.webp";
import usersImage from "../../assets/team/users.webp";
import weeklyScheduleImage from "../../assets/team/weekly-schedule.webp";
import wingsImage from "../../assets/team/wings.webp";

export const team: GuideArea = {
  key: "team",
  id: "equipe",
  icon: "badge",
  topics: [
    { key: "difference", route: "funcionarios-list" },
    { key: "employees", route: "funcionarios-new", image: { src: employeesImage, ...DESKTOP_IMAGE } },
    { key: "users", route: "users", image: { src: usersImage, ...DESKTOP_IMAGE } },
    { key: "changePassword", route: "user-edit" },
    { key: "schedule", route: "staff-schedule-list", image: { src: weeklyScheduleImage, ...DESKTOP_IMAGE } },
    { key: "wings", route: "wings", image: { src: wingsImage, ...DESKTOP_IMAGE } },
    { key: "deactivateWing", route: "wings", roles: ["admin"] },
    { key: "facilities", route: "facilities" },
  ],
};
