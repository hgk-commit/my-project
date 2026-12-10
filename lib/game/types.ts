export type Role = "lead" | "member";

export const ROLES: readonly Role[] = ["lead", "member"];

/** [emoji, x (%), bottom (px), animation, font size (px)] */
export type Actor = readonly [
  emoji: string,
  x: number,
  y: number,
  anim: string,
  size: number,
];

export type Choice = {
  text: string;
  /** change to the first gauge (성과) */
  a: number;
  /** change to the second gauge (팀원 만족 / 관계) */
  b: number;
  reaction: string;
  face: string;
  scene: readonly Actor[];
  sfx: string;
  /** follow-up situation id this choice leaves behind */
  tag?: string;
};

export type Situation = {
  id: string;
  clock: string;
  title: string;
  speaker: string;
  face: string;
  sfx: string;
  scene: readonly Actor[];
  line: string;
  choices: readonly Choice[];
};

export type RoleContent = {
  base: readonly Situation[];
  followUps: Readonly<Record<string, Situation>>;
};

export type Scenario = {
  id: string;
  name: string;
  icon: string;
  blurb: string;
  roles: Readonly<Record<Role, RoleContent>>;
};
