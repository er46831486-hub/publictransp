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

THESIS: A JR-style station screen in TRA colours. The door time is set like the station name on a JR 駅名標 board, and the journey sits under it as the board's line band. Refuses the category default of a map plus a stack of rounded cards.

OWN-WORLD: Clean white boards on a pale grey platform, TRA navy shell bar, thin navy rules. Train-type colour chips in TRA convention (自強 red, 莒光 orange, 區間 blue) beside KRTC orange and red and the bus green. Hind numerals with tabular figures, PingFang TC for Chinese. Square-ish 6px corners, no shadows beyond a hairline.

STORY: The rider sees the door time and countdown, reads the leg band to judge the waits, glances at the next few departures, taps one if they want to leave later.

FIRST VIEWPORT: Navy top bar with the 去程 / 返程 segmented control and clock. Below, the 駅名標 board: countdown line, door time at display size centred, and a full-width proportional band of coloured leg segments with 哈瑪星 at the left end and 復興新村 plus arrival time at the right. Under it, a timetable table of the legs (type chip, departs, from → to, arrives, wait), then a departure-board table of later door times. Primary action is choosing a departure row.

FORM: pinned by the user, no roll position; seed: none (pinned) "日系JR鐵路視覺設計，但色彩依照台灣鐵路標準".

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
