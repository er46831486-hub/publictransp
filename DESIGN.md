---
name: 回城離鄉
description: A Figma-style commute screen: monochrome frame, pastel colour blocks per service, pill controls.
colors:
  canvas: "#ffffff"
  ink: "#000000"
  ink-2: "#3d3d3d"
  muted: "#6b6b6b"
  hairline: "#e6e6e6"
  hairline-soft: "#f1f1f1"
  soft: "#f7f7f5"
  navy: "#1f1d3d"
  navy-ink: "#ffffff"
  navy-muted: "#b9b6d9"
  lime: "#dceeb1"
  coral: "#f3c9b6"
  pink: "#efd4d4"
  lilac: "#c5b0f4"
  tra-local: "#bfe0f7"
  tra-fast: "#f7a541"
  tra-express: "#d42a2f"
  mint: "#c8e6cd"
  cream: "#f4ecd6"
  magenta: "#ff3d8b"
typography:
  door:
    fontFamily: "Calibri, Carlito, Zev Hei TC, sans-serif"
    fontSize: "5.5rem"
    fontWeight: 400
    lineHeight: 0.95
    letterSpacing: "-0.045em"
  time:
    fontFamily: "Calibri, Carlito, Zev Hei TC, sans-serif"
    fontSize: "1.625rem"
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: "-0.03em"
  heading:
    fontFamily: "Calibri, Carlito, Zev Hei TC, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Calibri, Carlito, Zev Hei TC, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "-0.01em"
  label:
    fontFamily: "Calibri, Carlito, Zev Hei TC, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.2
rounded:
  md: "8px"
  card: "16px"
  lg: "24px"
  pill: "999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "6": "24px"
  "8": "32px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.canvas}"
    rounded: "{rounded.pill}"
    height: "48px"
  button-secondary:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "48px"
  tab-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.canvas}"
    rounded: "{rounded.pill}"
    height: "44px"
  tab-default:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "44px"
  hero-block:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.navy-ink}"
    rounded: "{rounded.lg}"
    padding: "24px"
  ride-block:
    backgroundColor: "{colors.lilac}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "16px"
  departure-selected:
    backgroundColor: "{colors.lime}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
  service-pill:
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "26px"
    typography: "{typography.label}"
---

# Design System: 回城離鄉

## Overview

Adapted from a third-party analysis of Figma's marketing design language (not an official Figma asset): a monochrome frame (white canvas, black ink, pill buttons) interrupted by pastel colour blocks. Here the blocks carry meaning. Each service has one pastel, the door time sits on a navy block in light display type, and the chosen departure sits on lime.

## Colors

### Primary
- **Ink** black: text, selected tab, primary button. **Canvas** white: the page.

### Colour blocks
- **Navy**: the hero block holding the door time and the trip.
- **Lime**: the chosen departure.
- **Coral** KRTC Orange Line, **Pink** KRTC Red Line, TRA by train type: **light blue** 區間, **orange** 區間快, **red** 自強 (white text), lilac for any other type, **Mint** Pingtung bus, **Cream** empty and message states.
- **Magenta**: single-shot urgency, under three minutes to the door or a wait of 15 minutes or more.

### Named Rules
- **One pastel, one service.** A pastel always means the same ride everywhere: the trip pills, the departure pills and the ride blocks. The icon, chosen from three refinements of the rider's sketch, is a cut-paper landscape: cream sky with an orange sun, three layered green peaks with a lit arched window at the foot, and a full-width blue sea with white waves.

## Typography

Latin and figures in Calibri where installed, otherwise Carlito (its open, metric-identical twin, self-hosted); Chinese in Zev Hei TC 宙黑體, N variant, self-hosted and subset to the app's characters (see `assets/fonts/FONTS.md`). Two weights only, 400 and 700; figures are tabular.

- **door** 5.5rem weight 300, tight tracking: once per screen, on the hero block.
- **time** 1.625rem weight 400: door times in the list and ride times.
- **heading** 1.375rem 600: section titles.
- **body** 1rem 400. **label** 0.75rem 600 inside pills.

## Layout

Single column, max 30rem, 16px gutters, between a sticky app bar and a fixed bottom tab bar. Order: hero block, departures, ride order. 32px between sections. The hero and the chosen departure fit the first viewport on a 390×844 phone.

## Elevation & Depth

Flat. Colour blocks replace elevation; the settings dialog alone casts a soft shadow.

## Shapes

Pills for every control and for the trip segments; 16px corners on ride and departure blocks; 24px on the hero block and dialog; 8px on inputs.

## Components

- **Hero block**: countdown line, door time, the train or bus it catches, the trip as a row of pills sized by minutes (rides in their pastel, walking and waiting as translucent pills), origin and destination times beneath.
- **Departure list**: hairline rows; door time, service pill with its departure, arrival. The chosen row is a lime block.
- **Ride order**: each ride a pastel block with name, from and to, departure and arrival; transfers as plain muted lines between blocks.
- **App bar** (sticky, translucent): app icon, name 回城離鄉, clock, round menu button.
- **Tab bar** (fixed bottom): 往屏東 / 往高雄 as pills with arrow icons; 往屏東 is the default on open.
- **Side drawer** from the right: settings as native dropdowns in ruled rows, bus routes as checkboxes, data notes at the end.
- **Departure tools** beside the 出門時間 heading: a clock pill opens the native time picker (lime when a custom time is set, with a small reset), and a pill opens a native select of every departure.
- **Fixed scale**: pinch and double-tap zoom are disabled by request; every select and input is 16px or larger so iOS never zooms on focus.

## Do's and Don'ts

- Do keep one filled black button per view.
- Do use pastels only for services and the chosen departure.
- Don't add shadows to blocks, gradients, or mono uppercase labels.
- Don't use Figma's logo or the stacked-circles motif anywhere.
