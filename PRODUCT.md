# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One commuter, the owner of this repository, travelling between Kaohsiung (Hamaxing) and Pingtung (復興新村) on weekdays and weekends at no fixed time. They open the app mainly at home before leaving, with time to read, to decide which departure to aim for.

## Product Purpose

Answer one question for one fixed route: when do I have to walk out of the door, and when will I arrive. The route is fixed in both directions:

- Outbound: 哈瑪星 (KRTC O1) → 美麗島 (O5, transfer to Red Line R10) → 高雄車站 (R11) → TRA 高雄 → TRA 屏東 → 屏東轉運站 → Pingtung Bus 8202 / 8203 / 8208 → 復興新村.
- Return: the same steps in reverse.

Success is the rider choosing a departure in a few seconds and trusting it.

## Positioning

Not a general journey planner. It knows only this route, so it can plan backwards from the sparse legs (the TRA train outbound, the bus on return) to a door time, and drop departures that leave earlier only to arrive at the same time.

## Operating Context

- Installed to the iPhone home screen from Safari (standalone PWA); mobile first.
- Mostly read at home before leaving; glanced at again on the way.
- Timetables come from MOTC TDX via a daily GitHub Action (03:17 Taipei) and are served as static JSON on GitHub Pages; the TDX key lives only in GitHub Secrets.
- Works offline from the last cached timetable.

## Capabilities and Constraints

- Static site: plain HTML, CSS, ES modules; no build step.
- Data: TRA daily OD timetables (all train types, 8 days ahead), KRTC station timetables plus frequency fallback, intercity bus schedules with per-stop times.
- Per-rider settings stored on the phone: walking and transfer minutes (estimates the rider tunes), which bus routes, all trains or local only.
- The bus ride between 屏東轉運站 and 復興新村 is fixed at 13 minutes in both directions, by the rider's choice, whatever the timetable lists.
- Undecided: real-time delay data (TDX live boards) is planned later, not built.

## Evidence on Hand

Real timetable data only, from TDX. No other content, photos, or claims; do not invent travel times, delays, or statistics.

## Product Principles

1. The door time is the answer; everything else supports it.
2. Show only what changes the decision; detail is one tap away, not scrolled past.
3. Every time shown comes from the published timetable or from the rider's own settings, and says which.
4. Fast to open, works offline, no account.

## Accessibility & Inclusion

Must stay legible at arm's length and with large text settings; times use tabular figures.
