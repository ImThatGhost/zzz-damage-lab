// Site announcements. To post one, add an entry at the top of this list and redeploy.
// - id: unique and never reused. Visitors who dismiss an announcement won't see it again, so change the id to re-show it.
// - type: "info" (green), "update" (blue) or "warning" (amber).
// - expires: optional "YYYY-MM-DD"; the announcement stops showing after that day.
export type Announcement = {
  id: string;
  title: string;
  message: string;
  date: string; // "YYYY-MM-DD"
  type?: "info" | "update" | "warning";
  expires?: string;
  url?: string; // optional link (for example a video); shown as a card
  image?: string; // optional thumbnail for that link
  pinned?: boolean; // pinned announcements stay at the top of the Announcements page
};

export const announcements: Announcement[] = [
  {
    id: "2026-12-13-buffs-update",
    title: "Combat Buffs update",
    message: "Disc Drive 4-piece effects, W-Engine passives and Remielle's M2 DEF ignore now appear in the Combat Buffs panel. Special Voidflares use the next teammate's stats with Remielle's AP.",
    date: "2026-12-13",
    type: "update",
  },
];