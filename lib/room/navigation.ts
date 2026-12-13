export type View =
  | "room"
  | "desk"
  | "work"
  | "skills"
  | "about"
  | "mail"
  | "cat";
export type Action = View | "light" | "sound" | "rain" | "pet" | "detail";

export const markers = {
  desk: ["Open desktop", [-0.06, 2.41, -2.04], [2.42, 1.49, 0.24]],
  light: ["Switch lights", [-2.74, 2.48, -0.7], [0.84, 0.73, 0.82]],
  cat: ["Pet the cat", [-2.1, 1.43, 1.05], [1.3, 0.86, 1.49]],
  skills: ["Browse skills", [2.8, 1.68, -2.03], [1.22, 1, 0.72]],
  sound: ["Play record", [2.79, 2.84, -2.1], [1, 1, 0.17]],
  rain: ["Change weather", [-3.28, 2.95, 1.45], [0.42, 2.77, 2.32]],
  about: ["Read notebook", [-0.14, 0.67, 1.45], [0.7, 0.3, 0.76]],
  mail: ["Open mail", [1.48, 1.48, -1.48], [0.69, 0.29, 0.58]],
} as const;
export const markerIds = Object.keys(markers) as (keyof typeof markers)[];

export function parentView(view: View) {
  return view === "work" || view === "skills" || view === "mail"
    ? "desk"
    : "room";
}
