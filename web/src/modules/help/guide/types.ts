// Format of the user guide (TASK-755). Each area has two files in `areas/`:
// `<key>.ts` with the structure and `<key>.messages.ts` with the texts.

export interface GuideImage {
  src: string;
  width: number;
  height: number;
}

/** Sizes used by `scripts/guide-screenshots.mjs`. */
export const DESKTOP_IMAGE = { width: 1280, height: 800 };
export const MOBILE_IMAGE = { width: 390, height: 844 };

export interface GuideTopic {
  /** Key of the topic in the area's messages. */
  key: string;
  /** Name of the route of the screen. "Who can use it" comes from its `meta.roles`. */
  route: string;
  /**
   * Only when the action is narrower than the screen (everyone sees the list,
   * some people change it). Use the constant the screen itself uses.
   */
  roles?: string[];
  /** Needs `imageAlt` in the messages. */
  image?: GuideImage;
}

export interface GuideArea {
  /** Key of the area under `help.guide.areas`. */
  key: string;
  /** Anchor in the address, the same in every language. */
  id: string;
  icon: string;
  topics: GuideTopic[];
}
