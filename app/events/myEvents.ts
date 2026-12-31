export type SiteEvent = {
  id?: string;
  name: string;
  icon: string;
  image?: string; // thumbnail address; YouTube links get one automatically
  href: string;   // a page on your site ("/events/new-year") or a full address ("https://...")
  start: string;  // "2027-01-09T18:00:00-08:00" (-08:00 is Pacific winter time). Leave off the offset to use each visitor's own time.
  end: string;    // same format; the card disappears at this time
  showDaysBefore?: number; // how early the card appears (default 0)
};

export const EVENTS: SiteEvent[] = [
  {
    name: "New Year live event",
    icon: "🎆",
    href: "/events/new-year",
    image: "https://i.ytimg.com/vi/ndBNcbSdlQk/hqdefault.jpg",
    start: "2026-12-31T00:00:00",
    end: "2027-01-02T00:00:00",
    showDaysBefore: 4,
  },
];
