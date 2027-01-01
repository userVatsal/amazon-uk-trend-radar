export type SeasonalEvent = {
  name: string;
  date: string;
  endDate?: string;
  tip: string;
  place?: string;
};

export const SEASONAL_EVENTS: SeasonalEvent[] = [
  {
    name: "Pancake Day",
    date: "2027-02-09",
    tip: "Frying pans, spatulas and baking kits often sell in the week before.",
  },
  {
    name: "Valentine's Day",
    date: "2027-02-14",
    tip: "Gift baskets, artificial roses, jewellery boxes and photo albums.",
  },
  {
    name: "Leicester spring half term",
    date: "2027-02-15",
    endDate: "2027-02-19",
    place: "Leicester",
    tip: "Kids crafts, travel organisers and days-out kit.",
  },
  {
    name: "Mother's Day",
    date: "2027-03-07",
    tip: "Flowers, photo albums, jewellery boxes and pamper gifts.",
  },
  {
    name: "Leicester Easter holidays",
    date: "2027-03-22",
    endDate: "2027-04-02",
    place: "Leicester",
    tip: "Kids activities and travel packing before the school break.",
  },
  {
    name: "Easter Sunday",
    date: "2027-03-28",
    tip: "Easter gifts, craft kits and spring homeware.",
  },
  {
    name: "Early May bank holiday",
    date: "2027-05-03",
    tip: "Picnic, garden and travel bits ahead of the long weekend.",
  },
  {
    name: "Leicester summer half term",
    date: "2027-05-31",
    endDate: "2027-06-04",
    place: "Leicester",
    tip: "Outdoor toys, water bottles and holiday packing.",
  },
  {
    name: "Father's Day",
    date: "2027-06-20",
    tip: "Wash bags, gadgets and practical gift sets.",
  },
  {
    name: "Leicester summer holidays begin",
    date: "2027-07-12",
    place: "Leicester",
    tip: "Packing cubes, water bottles and kids activity kits.",
  },
  {
    name: "Halloween",
    date: "2027-10-31",
    tip: "Decorations and party supplies, usually bought in October.",
  },
  {
    name: "Black Friday",
    date: "2027-11-26",
    tip: "Check discount-store prices against Amazon before the weekend.",
  },
  {
    name: "Christmas Day",
    date: "2027-12-25",
    tip: "Gifts and storage. Christmas tree storage bags matter in January.",
  },
];

export function upcomingEvents(todayIso: string, limit = 8): Array<SeasonalEvent & { daysUntil: number }> {
  const today = Date.parse(`${todayIso}T00:00:00Z`);
  return SEASONAL_EVENTS.map((event) => {
    const end = event.endDate ?? event.date;
    const startMs = Date.parse(`${event.date}T00:00:00Z`);
    const endMs = Date.parse(`${end}T00:00:00Z`);
    const daysUntil = Math.round((startMs - today) / 86400000);
    return { ...event, daysUntil, endMs };
  })
    .filter((event) => event.endMs >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, limit)
    .map(({ endMs: _endMs, ...event }) => event);
}
