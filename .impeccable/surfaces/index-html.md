---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

# Surface: commute screen (index.html)

Mode: Operate. One screen the rider reads at home before leaving: when to walk out, which train or bus that catches, when they arrive. Content is the real TDX timetable; walking and transfer minutes are the rider's own settings.

Must stay: direction switch (去程 / 返程), leave-by countdown, every leg with times and waits, later departures selectable, settings (minutes, bus routes, train types), empty / error / stale / tomorrow states, offline.

## Direction contract

THESIS: A Figma-style commute screen. The door time sits in light display type on a navy colour block, the trip beneath it as a row of pastel pills; refuses the transit-app default of a map with stacked grey cards.

OWN-WORLD: White canvas, black ink, pill tabs and buttons, round soft-grey icon buttons. Pastel blocks that each mean one service: coral Orange Line, pink Red Line, lilac TRA, mint bus; lime for the chosen departure, magenta for urgency only. Inter for figures, PingFang TC for Chinese.

STORY: The rider reads the door time and countdown, scans the trip pills for long waits, picks another departure from the list if they want to leave later, and checks the ride blocks for each transfer.

FIRST VIEWPORT: Wordmark, clock and round settings button; black and white pill tabs; the navy hero block with countdown, door time at 5.5rem weight 300, the catch line, the pill trip and both end times; then the departures heading and the chosen row on lime. Primary action is choosing a departure row.

FORM: pinned by the user, no roll position; seed: none (pinned) "Figma" chosen from the DESIGN.md library listing after "icon、版面全部重新設計，太醜".

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
