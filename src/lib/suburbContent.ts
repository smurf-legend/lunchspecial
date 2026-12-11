// Curated per-suburb copy for the handful of suburbs with real written intros.
// Everything else falls back to a one-line generated intro (see
// suburbs/[slug]/page.tsx) — this file is additive, not the whole set of
// suburb pages.
//
// `nearby` is a short, hand-picked list of suburb slugs to link under "Lunch
// specials nearby" — chosen for how people actually move around the city
// (e.g. Haymarket -> Surry Hills is a real walk), not pure distance. A
// suburb without a curated list here falls back to the geographically
// nearest suburbs that currently have a live special (see
// getNearbySuburbsCached in cachedQueries.ts).
//
// `displayName` overrides the suburb's stored name where the plain DB name
// reads oddly on its own (e.g. "CBD", "Haymarket") — kept here rather than
// changed in the database, since it's editorial framing, not a correction.
// suburbDisplayName() in the suburb page applies it; it's a no-op for any
// suburb not listed.
export const SUBURB_DISPLAY_NAMES: Record<string, string> = {
  cbd: "Sydney CBD",
  haymarket: "Haymarket and Chinatown",
};

type SuburbIntro = {
  intro: string;
  nearby: string[];
};

export const SUBURB_INTROS: Record<string, SuburbIntro> = {
  cbd: {
    intro:
      "Lunch in the Sydney CBD doesn't have to cost $30. This page collects lunch specials across the city centre, from Wynyard and Martin Place down to Town Hall and Darling Harbour, shared by people who actually eat there. You'll find set lunch menus, weekday express deals, pub lunches and cheap eats, each with its price, the days it runs and where the venue is. Whether you're after Japanese hotpot, a Korean lunch set or a pub classic, it's here. Deals that have ended are marked as expired, so you won't walk across town for a special that finished last month. Heading towards Chinatown? Haymarket has its own page with even more noodle and rice deals, and Surry Hills is a short walk from Central. Spotted a CBD lunch special we're missing? Add it in under a minute and help the next person eat well for less.",
    nearby: ["haymarket", "surry-hills", "north-sydney", "redfern"],
  },
  "surry-hills": {
    intro:
      "Surry Hills has some of Sydney's best pubs and cafés, and plenty of them run a lunch special during the week. This page gathers the Surry Hills lunch deals that locals have shared: pub lunches, burgers and schnitzels, set menus and quick takeaway, with the price, the days it runs and the venue's location on every listing. It's made for the lunch crowd between Crown Street and Central, whether you work nearby or you're meeting a friend for a long lunch. Deals that have ended are marked as expired, so you won't turn up for a special that's finished. Working in Redfern or the CBD? Their lunch specials are a short walk away and linked below. Know a Surry Hills lunch special that isn't here? Add it and help everyone nearby.",
    nearby: ["cbd", "redfern", "haymarket"],
  },
  haymarket: {
    intro:
      "Haymarket and Chinatown are where Sydney goes for a cheap, filling lunch. Thai noodle bowls, Japanese yakiniku buffets and daily Thai lunch specials all sit within a few blocks of Central and Town Hall stations, and many venues run weekday lunch specials. This page lists the Haymarket lunch deals the community has shared, with the price, the days each one runs and where to find the venue. Deals that have ended are marked as expired, so you can see at a glance what's on today. Working further up George Street? The Sydney CBD page covers the rest of the city centre, and Surry Hills is a short walk east. If your favourite Chinatown lunch spot has a special that's missing, add it and help someone else find it.",
    nearby: ["cbd", "surry-hills", "redfern"],
  },
  parramatta: {
    intro:
      "Parramatta is Sydney's second CBD, and its lunch crowd is just as hungry. This page collects lunch specials in Parramatta shared by people who work and live there: steakhouse lunch sets, pub meals, burgers, pasta and quick takeaway around Church Street, Parramatta Square and the river. Every listing shows the price, the days it runs and where the venue is, so you can plan lunch before you leave the office. Deals that have ended are marked as expired, so you only see what's on. Heading east? Strathfield and Bankstown have their own lunch special pages, each a short train ride away. Know a Parramatta lunch deal we don't have yet? Add it in under a minute and it'll be in front of the next person searching.",
    nearby: ["strathfield", "bankstown"],
  },
  "north-sydney": {
    intro:
      "North Sydney's office towers empty out at noon, and the best lunch deals around Miller Street and Berry Street go quickly. This page collects lunch specials in North Sydney shared by the people who eat there: café deals, set lunches, bar and grill specials and quick takeaway, with the price, the days each one runs and where to find the venue. Deals that have ended are marked as expired, so you only see what's on. If you're closer to the shops, Chatswood has its own page of lunch specials, and the Sydney CBD is just over the bridge. Seen a North Sydney lunch special that isn't listed? Add it and help your colleagues eat better for less.",
    nearby: ["cbd", "chatswood"],
  },
  chatswood: {
    intro:
      "Chatswood is one of Sydney's best places for Asian food, and many of its restaurants run lunch specials on weekdays and weekends. This page lists the Chatswood lunch deals the community has shared: Korean lunch sets, yakiniku and buffet lunches, noodle bars and quick takeaway, with the price, the days each one runs and where to find the venue near the interchange, Victoria Avenue and the shopping centres. Deals that have ended are marked as expired, so you can check what's on before you head out. Weekend lunch specials are listed too, which makes this page handy for a Saturday shop as well as a workday. Working in North Sydney? Its lunch specials are linked below. Spotted a Chatswood lunch special we're missing? Add it and help the next person find it.",
    nearby: ["north-sydney", "cbd"],
  },
  bankstown: {
    intro:
      "Bankstown is one of the best places in Sydney for a cheap, generous lunch. This page lists lunch specials in Bankstown shared by locals: club and bistro lunches, steakhouse deals, hotpot, charcoal chicken and more, with the price, the days each one runs and where to find the venue. It's made for the lunch crowd around the station, the shopping centre and the clubs, whether you work locally or you're out running errands. Deals that have ended are marked as expired, so you only see what's on today. Strathfield and Parramatta have their own lunch special pages too, both linked below. Know a Bankstown lunch special that isn't here? Add it in under a minute and help the next person eat well for less.",
    nearby: ["strathfield", "parramatta"],
  },
  strathfield: {
    intro:
      "Strathfield is Sydney's Koreatown, and a lunch special here can mean anything from a ramen and rice bowl to a full Korean set with banchan. This page collects the Strathfield lunch deals shared by the community, with the price, the days each one runs and where to find the venue around the station and The Boulevarde. Whether you're after Korean, Japanese or something quicker, it's here. Deals that have ended are marked as expired, so you can see what's on before you go. Parramatta and Bankstown have their own lunch special pages, both linked below. Know a Strathfield lunch special we don't have? Add it and help everyone nearby find a good lunch for less.",
    nearby: ["parramatta", "bankstown"],
  },
};
