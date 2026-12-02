---
name: 通勤票
description: A JR-style station screen in TRA colours for one Kaohsiung to Pingtung commute.
colors:
  ground: "oklch(95.8% 0.005 255)"
  board: "oklch(99.4% 0.002 255)"
  board-2: "oklch(97.4% 0.004 255)"
  ink: "oklch(22% 0.03 262)"
  ink-2: "oklch(38% 0.025 262)"
  muted: "oklch(50% 0.02 262)"
  rule: "oklch(89% 0.008 262)"
  rule-strong: "oklch(80% 0.012 262)"
  navy: "oklch(31% 0.105 262)"
  navy-2: "oklch(38% 0.11 262)"
  navy-ink: "oklch(97% 0.01 262)"
  navy-muted: "oklch(80% 0.04 262)"
  tze: "oklch(55% 0.2 27)"
  chu: "oklch(68% 0.16 58)"
  local: "oklch(50% 0.14 250)"
  localx: "oklch(42% 0.12 268)"
  krtc-o: "oklch(73% 0.16 62)"
  krtc-r: "oklch(55% 0.21 12)"
  bus: "oklch(54% 0.12 158)"
  walk: "oklch(84% 0.01 262)"
  wait: "oklch(93% 0.006 262)"
  alert: "oklch(55% 0.2 27)"
  alert-bg: "oklch(95% 0.03 27)"
  focus: "oklch(55% 0.16 250)"
typography:
  door:
    fontFamily: "Hind, -apple-system, sans-serif"
    fontSize: "4.25rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.02em"
  time:
    fontFamily: "Hind, -apple-system, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.2
  heading:
    fontFamily: "-apple-system, PingFang TC, Noto Sans TC, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "-apple-system, PingFang TC, Noto Sans TC, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 500
    lineHeight: 1.5
  label:
    fontFamily: "-apple-system, PingFang TC, Noto Sans TC, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.3
rounded:
  sm: "4px"
  md: "6px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
components:
  button-primary:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.navy-ink}"
    rounded: "{rounded.md}"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.navy-2}"
  button-secondary:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "44px"
  segmented-selected:
    backgroundColor: "{colors.board}"
    textColor: "{colors.navy}"
    rounded: "{rounded.md}"
    height: "40px"
  service-chip:
    textColor: "{colors.board}"
    rounded: "{rounded.sm}"
    height: "24px"
    typography: "{typography.label}"
  panel:
    backgroundColor: "{colors.board}"
    rounded: "{rounded.md}"
---

# Design System: 通勤票

## Overview

A working station screen, borrowed from the JR station-name board (駅名標) and coloured by the Taiwan Railway standard. The app answers one question, when to walk out of the door, so that time is set the way a JR board sets the station name: alone, centred, at display size, with the line band running beneath it. Everything else is a timetable: rows, columns, tabular figures, thin rules.

Light, because it is read indoors at home before leaving. The TRA navy owns the shell (top bar, settings header, the board's bottom rule); white boards sit on a pale grey platform.

## Colors

### Primary
- **TRA navy** (`navy`): the shell bar, the selected-departure time, the primary button, the board's bottom rule. Never used for text on white body copy beyond those roles.

### Service colours
Each colour means one service and nothing else.
- **自強** `tze` red, **莒光** `chu` orange, **區間** `local` blue, **區間快** `localx` deep blue: TRA train types.
- **橘線** `krtc-o`, **紅線** `krtc-r`: KRTC lines. **客運** `bus` green.
- `walk` grey and `wait` pale grey fill the parts of the journey that are not a ride.

### Neutral
`ground` platform grey, `board` white, `board-2` for transfer rows and hover, `rule` hairlines, `ink` / `ink-2` / `muted` for text.

### Named Rules
- **One colour, one service.** A service colour never decorates; it marks a ride. State red (`alert`) appears only when the door time is under three minutes away or a wait runs long.

## Typography

Hind (self-hosted, 500 and 600) carries every number; the system CJK face (PingFang TC on iPhone) carries every word. Tabular figures everywhere a time appears.

### Hierarchy
- **door** 4.25rem Hind 600: the door time on the board, once per screen.
- **time** 1.25rem Hind 600: door times in the departure list; 1.0625rem for leg times and arrivals.
- **heading** 0.9375rem 600: panel titles.
- **body** 0.9375rem 500: routes, station names.
- **label** 0.75rem 500, muted: column heads, notes, transfer rows. Sentence case, never tracked.

## Layout

Single column, max 30rem, 16px gutters, 16px between panels. The order is fixed: board, departures, legs, footer. The board and the selected departure fit the first viewport on a 390×844 phone. Rows in the departures list and the legs table share one grid: 4.5rem service column, flexible middle, right-aligned time.

## Elevation & Depth

Flat. Panels are separated by a 1px `rule` border on the `ground` field. The only shadow is the settings dialog's, a soft offset navy shadow.

## Shapes

6px corners on panels, buttons and the segmented control; 4px on chips and inputs; no pills except the countdown badge.

## Components

### The board (signature)
Countdown badge, door time, one line naming the train or bus it catches, then the line band: one segment per ride in its service colour, `wait` for transfers, `walk` for walking, widths proportional to minutes, the two end segments cut into JR arrow notches. Origin and destination with their times sit under the band's ends. A 6px navy rule closes the board.

### Departure list
Rows are buttons. Door time left, service chip plus departure time centre, arrival right. The selected row takes a light blue tint and a navy time. Four rows, then a text button reveals the rest.

### Legs table
Ride rows (chip, from → to, departs and arrives) alternate with thin transfer rows on `board-2` saying the transfer minutes and the extra wait.

### Controls
Standard segmented control in the navy bar for 去程 / 返程; icon buttons with inline SVG strokes; native number inputs, checkboxes and radios inside ruled rows.

## Do's and Don'ts

- Do set every time in Hind with tabular figures.
- Do keep service colours on chips and band segments only.
- Do keep the board's door time the single display-size element on any screen.
- Don't add cards inside panels, shadows on panels, or texture on the ground.
- Don't use a service colour for emphasis, headings or links.
- Don't show a time the timetable or the rider's settings did not produce.
