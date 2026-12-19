# Mechanics sheet — Movie Magic Scheduling 10.16.12 (rebuild reference)

The original is an Electron app. Its logic lives in `app.asar → build/main.js`
(React + Redux bundle). Older line numbers below refer to the pretty-printed bundle
produced by `js_sources_restore` (evidence ev_70e7a0d9…); minified function
names are given as they appear there. Nothing here is copied code: these are the
rules, written in plain words, which the Rust app implements on its own.

## What the main program does (decompiled, Deep mode)
The macOS executable `Contents/MacOS/Movie Magic Scheduling` (arm64, stripped, 134 912 bytes,
sha256 1b60a1a0…) was opened and decompiled with the built-in engine (evidence ev_3329de75…,
ev_2c1dcd20…, ev_09fbd534…). It holds only 10 functions and 2 strings:
- `entry` **0x1000005a8**: calls `sub_100000608`, then asks the Electron fuse `IsRunAsNodeEnabled`;
  if on and `ELECTRON_RUN_AS_NODE` is set and non-empty it starts Node
  (`ElectronInitializeICUandStartNode`), otherwise it hands over to `ElectronMain`.
- `sub_100000608` **0x100000608**: for stdin/stdout/stderr (fds 0, 1, 2) calls `fstat`; if it fails with
  EBADF (errno 9) it reopens the stream on `/dev/null`.
- The rest are import stubs (0x100000704–0x10000074c). Searching the program's strings for
  schedule terms (daysOff, stripboard, eigths, dood…) finds nothing.

So no scheduling rule lives in native code. Every rule below comes from the JavaScript bundle
`app.asar → build/main.js` (3 983 314 bytes). Its functions have no addresses, so each rule cites the
**byte offset** of the function in that original minified file (`main.js @ <offset>`), plus the
minified name. The rebuild's Rust functions are named after each one.

| Rule | Original function | main.js byte offset | Rust |
|---|---|---|---|
| Date ⇄ day number | `Nr`, `Yr`, `Tr`, `zr` (`Or` = integer division toward zero) | 2556700 / 2556793 / 2556846 / 2556966 / 2556658 | `parse_ymd`, chrono |
| Day off / holiday status | `LA` | 2603450 | `day_status`, `weekday_bit` |
| Strip colours, dates, shoot days, day totals | `RA` | 2604020 | `Schedule::strip_colors`, `compute_segment` |
| Auto day breaks | `Ll` | 2643833 | `auto_day_breaks` |
| Day-break text | `Al.getValue` | 2625443 | `day_break_title`, `fmt_total_pages` |
| Page text in strips | `ul` | 2627957 | `fmt_eighths` |
| HH:MM text | `vs` | 2587493 | `fmt_hm` |
| DOOD flag constants | `Zl … ic`, `oc`, `rc` | 2653050 | `F_*`, `event_flag`, `special_flag` |
| DOOD codes | `ac` | 2653393 | `dood_code` |
| DOOD start/finish | `sc` | 2653658 | `compute_dood` |
| DOOD holds | `lc` | 2653906 | `compute_dood` |
| DOOD drop/pickup | `cc` | 2654054 | `compute_dood` |
| DOOD grid, totals, day labels | `dc` | 2654403 | `compute_dood` |
| Element totals | `uc` | 2657064 | `element_totals` |
| Default days off 96 | `gr` | 2555327 | `DEFAULT_DAYS_OFF` |
| Colour palette | `Qo` | 2543592 | `PALETTE` |
| DOOD abbreviations | `rr` | 2552053 | `dood_code` |

### Corrections made after reading these functions
- `Al.getValue totalPages` prints the eighths even for whole pages and leaves the whole part blank when 0
  ("2 0/8", " 3/8"); strip cells use `ul` ("2", "3/8"). The rebuild now uses both forms.
- `Al.getValue endOfDay`: a day break's own text, upper-cased, replaces "END OF DAY" (" #n" kept outside the boneyard).
- `Ll` shoot-time mode: a banner whose time reaches the limit, once the day already holds a strip that
  added time, gets its day break placed **before** it and the banner's time is not carried over.
  Pages and screen-time modes ignore banners. A limit of 0 breaks after every scene (no special case).
- `LA` weekday bit checked numerically: `Tr(2024,1,1)` = 154803, (154803+2) mod 7 = 0 → Monday = 1.
- Not rebuilt: `RA` also stores each day's earliest sunrise / latest sunset from sheets that carry
  `sunrise`/`sunset` times; the rebuild's sheets have no such fields (the sample files don't use them).

## Data model (sample schedules in build/json/*.json)
- Schedule `{id, type:"schedule", name, contents}`.
- `contents.category[id]` = `{name, color, code?, sortOrder, hidden, propertyDesc, allowHoldDays, allowDrop, minDropDays}`.
  Special `code`s: `scriptDay, set, unit, location, sequence, intExt, dayNight, castMember`.
- `contents.element[id]` = `{name, category_id, boardId (cast ID number), sortOrder, properties}`.
- `contents.breakdown[id].sheets[]` = breakdown sheet: `scenes, intExt, dayNight, set, unit, location, sequence, scriptDay`
  (element ids), `synopsis, eigths (page length in 1/8 pages), scriptPages, estHours, estMinutes, comments, elements{id:true}`.
- `contents.stripboard[id]` = board `{name, segments[]}`; segment `{name, type:"normal"|"boneyard", strips[], calendar}`.
- Strip types: `breakdown {sheet}`, `day` (day break), `banner {text, estHours?}`.
- `calendar` = `{prodStart:"YYYYMMDD", daysOff (weekday bitmask), specialDays{date: holiday|travel|offday|workday}, events[]}`.
- Event `{startDate, endDate, type: travel|fitting|rehearsal|unavailable|..., note, color, elements[]}`.
- Default sample category list (Wonderful.json): Script Day, Set, Unit, Location, Sequence, Int/Ext, Time of Day,
  Cast Members, Background Actors, Stunts, Vehicles, Props, Camera, Special Effects, Wardrobe, Makeup/Hair, Animals,
  Animal Wrangler, Music, Sound, Art Department, Set Dressing, Greenery, Special Equipment, Security,
  Additional Labor, Visual Effects, Mechanical Effects, Miscellaneous, Notes — with colours
  `#0000FF #0099FF #007CC1 #00CCCC #00CC66 … #996600 #CC9900` (category palette `tr`, line 21001 area).
- Int/Ext values: Int, Ext, Int/Ext, Ext/Int, Other. Time of Day: Day, Night, Dawn, Dusk, Morning, Evening, Sunrise, Sunset, Other.

## Strip colours (RA, line ~23990; palette Qo, bundle offset 2543565)
- Each rule maps (Int/Ext element, Day/Night element) → (text colour key, background colour key).
- Lookup key `intExt + "_" + dayNight`; no rule → text `color13` (#333333), background `color16` (#D7D7D7).
- Palette `color0..color78` (79 entries). Sample default rules:
  Int Day → bg color14 #FFFFFF; Int Dawn/Morning/Sunrise → color1 #F8BEC2; Int Dusk/Sunset → color2 #EB9E39;
  Int Evening/Night → white text on color3 #0029F8; Ext Day → color10 #FFFEB5; Ext Dawn/Morning/Sunrise → color9 #EBA1A7;
  Ext Dusk/Sunset → color11 #EBB66D; Ext Evening/Night → white on color12 #709D26; Int/Ext & Ext/Int Day → color5 #FCFA7C,
  Dawn/Morning/Sunrise → color8 #E0878E, Dusk/Sunset → color15 #FF9100, Evening/Night → white on color7 #5972F0.
- Banner strips: white text on color78 #663301 (line 25257).
- Day-break strips: background #333333 with white text (line 53187, 69702 default).

## Dates and days off (Nr/Yr/Tr/zr line 21179; LA line 23978)
- Dates are stored `YYYYMMDD`; internally a day number (days since 1600-03-01 style epoch).
- `daysOff` is a weekday bitmask: Mon=1, Tue=2, Wed=4, Thu=8, Fri=16, Sat=32, Sun=64. Default 96 (Sat+Sun), constant `gr = 96` line 21154.
- A date's status: `specialDays[date]` if set (`workday` forces a work day); otherwise `offday` if its weekday bit is set.

## Shoot-day numbering (RA, lines 24000-24080)
- Per normal segment: start at `prodStart`, skip forward over off days.
- If the segment has no day-break strip, no strip gets a date or shoot day.
- Strips get the current date and shoot day number `s` (starting 1). At each day break:
  the break records the total est. time (minutes) and eighths of strips since the previous break
  (banners add their est. time), then the date moves to the next non-off day and `s` increments.
- Strips after the last day break are unscheduled (no date / day).
- Boneyard strips never get dates.

## Day-break strip text (class Al.getValue, line ~25110)
- `END OF DAY #n` (or custom text uppercased + ` #n`), date, `Total Pages: W n/8` (whole part omitted when 0; `0` when none),
  `EST TIME: HH:MM` (vs, line 23307).

## Auto day breaks (Ll, line 25750)
- Remove every existing day break, then walk breakdown strips in order with an accumulator.
- Mode `pg`: limit = 8×pages + eighths. Adding a strip whose sheet makes accumulated ≥ limit inserts a
  day break right after that strip and resets the accumulator; otherwise accumulate.
- Mode `shootTime`: same with estHours×60+estMinutes against hours×60+minutes.
- Mode `screenTime`: same with screen-time seconds.
- A final day break is always appended after the last strip. Menu presets: "insert by pg 8th's",
  "8 pg per day", "insert by time to shoot", "insert by screen time", "remove all day breaks".

## Day Out of Days (dc/sc/lc/cc/ac, lines 26170-26330)
Bit flags per element per calendar day:
`start=1, work=2, finish=4, drop=8, pickup=16, hold=32, offday=64, holiday=128, travel(co)=512,
 fitting=1024, rehearsal=2048, travel=4096, counted=8192`.
1. Work (2) on every date where a scheduled strip's sheet contains the element (or it is the sheet's set/location etc.).
   Calendar events of type travel/fitting/rehearsal add those bits for their elements and widen the range.
2. First work day gets Start, last gets Finish; off/holiday bits outside the range are cleared.
3. Off days (64) and holidays (128) are applied inside the start..finish range (holidays always).
4. If the element's category/element allows hold days: every non-work day between start and finish that is
   not off/holiday/travel becomes Hold (32). If drop is also allowed and the longest idle gap is
   longer than `minDropDays` (default 1), the gap start is Drop (8) and its end Pickup (16) and holds inside are cleared.
   Without hold days, travel inside the range is cleared.
5. Counts: work days = days with work/fitting/rehearsal/travel; held days = holds; holiday days = holidays after start.
6. Codes (ac, line 26196, defaults `rr` line 21001): Start "S", Hold "H", Pickup "P", Holiday "/", Work "W",
   Drop "D", Finish "F", Co.Travel "M", Travel "TR", Rehearsal "R", Fitting "FT"; concatenated in the order
   fitting, rehearsal, travel, cotravel, holiday, hold, start, pickup, work, drop, finish → e.g. "SW", "W", "WF", "SWF".
7. Day header shows the shoot day number, or "OFF" for off days.

## Screens (electron menu labels and openTab IPC, line 79949)
Breakdown, Stripboard (Board), Calendar, DOOD, Elements, Red Flags, Reports. Reports list (TR, line 62189):
Breakdown, Calendar, Conflicts, Daily Category Total, DOOD, DOOD Summary, Element Detail, Element List,
One-line Schedule, One-Line Vertical, Red Flags, Shooting Schedule.

## Element totals (uc, line 26330)
For each element: occurrences (scenes), total eighths, days (distinct shoot days), start/finish dates, work/hold/holiday days.

## File format
- Native `.mmsx` is encrypted with a key array in electron.js (`Nd`); not reproduced (open unknown).
  The rebuild saves/opens the same schedule JSON structure as the sample files (`build/json/*.json`).
