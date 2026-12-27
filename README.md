# Seat Scramble

A dependency-free, offline HTML/CSS/JavaScript classroom seating tool.

See [CHANGELOG.md](CHANGELOG.md) for updates since the initial release.

## Open it

Open `index.html` in a modern browser. Keep the other files in their current relative locations. No installation, server, or internet connection is required. Name edits and teacher settings save directly in this browser; they do not write to project files or prompt for a replacement JavaScript file. Use **Files & data → Export backup** for a portable JSON copy, and **Restore backup** on another browser or computer.

For development, `python3 scripts/serve.py` can still serve the app locally. Browser storage at that address is separate from direct-file storage; use export/restore to transfer your data.

Class, layout, and mode controls remain visible in the command bar. Hover over it or click **More options** to open teacher settings, scramble animation, saved seating, and Files & data. Choose **Files & data → Import class .txt files**, select one or several rosters, select a layout, then click **Assign Seats**. **Try a sample class** provides 24 fictional students.

- Use the expand icon in the classroom’s top-right corner to fill the app window with the classroom. Assign Seats remains inside the classroom; Limbo and the surrounding controls are hidden. Click names to dismiss them into hidden Limbo, or drag names to swap as usual. Restore with the corner icon or Escape (after any active animation finishes) to access Limbo again. The maximized board fills the available width and height, with Assign Seats floating in the central aisle instead of occupying a header row. Hexagon tables, card dimensions, and seat offsets enlarge by another 20% in this view. Normal view retains its original geometry.
- **Scramble animation** replaces the former Name mode selector. **Random** is the default; explicitly saved animation choices are preserved. The ten animations are Down-up, Spin Out, Ping Pong, Zig Zag, Explosion, Whirlwind, Stack and Deal, Teleport, Orbit, and Rainfall. **Random** is first in the list and chooses once per scramble, excluding the last animation played in the current session (including a manually selected animation). The selection persists in browser storage and backups. Animation changes only the path to the assigned seats; Empty reservations remain fixed. Reduced-motion preferences skip these animations.
- **Spin Out** replaces Dandelion (saved Dandelion selections migrate automatically). Cards spin up independently, blur at high speed, roam like tops, then brake to upright at their randomly assigned destinations. The same seating rules and no-repeat-seat requirement apply.
- **Teleport** replaces Wave (saved Wave selections automatically become Teleport). Names wink out in a shuffled rapid sequence, remain invisible while positions change, then reappear in sequence at their assigned seats. The warm yellow-white spheres, upward departure beams, mirrored arrival beams, and trailing sparks are adapted from the player teleport effect in `2026-july-game`. The sequence lasts about 1.8 seconds and skips animation with reduced motion.
- Animation personalities: **Zig Zag** shuffles card stacking and releases cards from moving packs; **Ping Pong** uses independent, irregular rallies; **Rainfall** gently drifts straight into destinations. **Orbit** uses upright cards on steady elliptical paths; **Whirlwind** tumbles cards through a narrowing, descending funnel. **Explosion** adapts the blocky three-band bomb blasts and rising smoke from `2026-july-game`, adding fast outward card motion, a pressure ring, and hot debris. Effects are temporary and respect reduced motion.
- Assign Seats animates students into randomly allocated seats. On subsequent assignments, every active student must change seats, including after manual swaps.
- Drag one seated name onto another to swap, or onto an empty seat to move there. Both cards animate into place during swaps; empty-seat moves also animate. Manual moves override teacher rules. Keyboard alternative: press Space on the first name and then Space on the second.
- Click a name (or press Enter) to move it to limbo. Click a limbo name to return it to a free seat. Both directions animate with a quick 360 ms eased movement and a small bounce. Hexagon returns prefer seats that preserve the default top vacancies. Limbo students are excluded from subsequent assignments.
- Each student gets a random card color from DVNR’s 11-color pastel highlight palette. Colors stay with students through scrambles, swaps, class/layout changes, and limbo moves; reloading starts a fresh random assignment. Colors are session-only and are not included in backups.
- If active students outnumber seats, the excess go into **temporary overflow Limbo**. Every scramble brings the previous overflow back and randomly chooses different students to sit out, subject to teacher rules. Students you manually move to Limbo stay there during scrambles. Use **Keep in Limbo** beneath an overflow card to make that exclusion manual. If manual absences free enough seats, all temporary overflow returns on the next scramble. With more overflow than seats, as many students rotate back as capacity allows.
- **Empty reservations:** click a vacant seat to fly an **Empty** label from Limbo onto it, or drag the gray **Empty** card below the Limbo student list onto any seat. The tray supplies as many cards as needed. Reserved seats stay fixed and cannot be used by scrambles, grouping, or automatic Limbo returns. Drag a placed Empty onto a student to exchange their positions; dragging a student onto Empty also swaps them. A fresh Empty from the tray sends an occupying student into manual Limbo. Drop onto an existing Empty to leave it unchanged. Click a placed Empty to fly it back to the tray and release the seat (a short fade in maximized view, where Limbo is hidden). Reservations reduce seating capacity; overflow uses the remaining seats. Reservations are per class/layout for the current session and are included in named seating saves and their exported backups. Save an arrangement to keep them across reloads. Empty cards never participate in Groups, Spinner, or Order.
- **6 Columns** fills the frontmost rows first, leaving rear rows empty. Positions within the last partially occupied row remain random.
- **Rectangle X4** has two seats on each side of every table. Vacancies prioritize the two front-side seats of table 1, then table 2, then table 3, then table 4; further vacancies are random. Unmodified saved copies of the original built-in rectangle layout automatically update.
- Changing class/layout keeps separate arrangements for this open session. Refresh starts fresh arrangements and clears limbo, while retaining imported rosters and preferences.
- Groups, Spinner, and Order use the current seated students (see below). Photo mode is listed but disabled.
- In Hexagon X4, assignments leave the top seat of table 1 vacant first, then the top seat of table 2. Further vacancies are random. This applies on each reshuffle; manual moves to limbo leave the clicked seat vacant until the next assignment.
- Reduced-motion browser preferences skip the scramble and limbo animations.

## Stock distribution

No personal classes or student data are bundled. A new browser profile starts with an empty Class list. Teachers can paste or import their own roster, or choose **Try a sample class** for 24 fictional students. `rosters/Sample.txt` is the only included roster file; `data/rosters.js` contains an empty starter list.

Name edits and settings stay in browser storage. Export a backup for portability. Cleaning or updating the app directory does not erase existing browser data; use a fresh browser profile to test the new-user experience.

Do not commit or distribute private roster files or exported backups. The `.gitignore` excludes non-sample roster text files, ZIP archives, exported app backups, and system/cache files. Before sharing, also check that `data/rosters.js` remains empty.

The hexagon layout places one name beside each of its six edges. Existing saved copies of the original built-in hexagon layout are automatically upgraded; customized coordinates are preserved.

## Rosters: one UTF-8 text file per class

Example `English B 11.txt`:

```text
Alex Chen
李明
Sam Rivera
```

The filename (without `.txt`) becomes the class label. Blank lines and surrounding spaces are ignored; Windows and Unix line endings work. Duplicate names remain separate students, with separate generated IDs. Importing the same class again updates it instead of adding a duplicate. Class matching ignores case, spaces, hyphens and underscores (so Class-A and Class A match). Unique matching student names retain their IDs and teacher rules; ambiguous duplicate names stop the update. Imports are atomic: a malformed file cancels that batch.

A local HTML page cannot automatically discover or silently read neighboring `.txt` files. The portable approach implemented here is **select the files once, then remember parsed copies in localStorage**. Opening or refreshing the app automatically loads those copies. Editing an original text file does not update its stored copy; reimport it.

Browser storage is tied to the browser/profile and page location. Local-file storage behavior varies by browser; moving the app, using private browsing, clearing browser data, or storage restrictions can remove access to saved data. Keep the original text files and use **Export backup** for portability. If storage fails, the app shows a message and continues in memory.

A future alternative for automatic disk updates is a localhost server with a manifest of roster filenames, or a browser-specific directory permission workflow. Neither is necessary for this version.

## Layout metadata

`data/layouts.json` is an editable, importable copy of the seven built-in layouts. Edit it, then choose **Files & data → Import layouts .json**. Imports merge by layout ID; an existing ID updates that layout. Importing layouts resets current session arrangements. The app validates coordinates, unique IDs, shapes, and capacities before accepting an import.

`data/layouts.js` supplies the initial built-ins using a classic script, which works when opened through `file://`. The JSON is not fetched automatically. Once saved browser data exists, imported/saved layouts take precedence over initial built-ins.

The JSON root is an array. Each layout has this structure:

```json
[
  {
    "id": "my-room",
    "name": "My classroom",
    "desks": [
      { "x": 600, "y": 400, "width": 240, "height": 130,
        "shape": "rectangle", "label": "1" }
    ],
    "seats": [
      { "id": "table1-left", "x": 525, "y": 285 },
      { "id": "table1-right", "x": 675, "y": 285 }
    ]
  }
]
```

Coordinates are centers on a **1200 × 800** reference canvas, scaled to the available width. Desk dimensions use the same units. Supported shapes: `rectangle`, `hexagon`, `trapezoid`, `semihexagon`. Seats are independent of desk geometry, so you can position names wherever needed. Seat cards occupy approximately 144 × 54 reference units; leave spacing between them. Position validation checks canvas bounds but does not reject overlapping custom seats.

Provisional built-in interpretation: **X means number of tables**, with the following capacities. These are starting arrangements, not a claim about your particular furniture.

| Layout | Tables | Seats per table | Total seats |
| --- | ---: | ---: | ---: |
| Hexagon X4 | 4 | 6 | 24 |
| Rectangle X4 | 4 | 8 | 32 |
| 6-Desk Groups X6 | 6 (three across, two deep) | 6 | 36 |
| Semihexagon X8 | 8 | 4 | 32 |
| 6 Columns | Individual desks in 6 columns × 6 rows | 1 | 36 |
| 3 Double Columns | Six rows of three side-by-side desk pairs | 1 | 36 |
| Square X12 | 9 (three across, three deep) | 4 | 36 |

**6-Desk Groups X6** replaces Trapezoid X6. Each tall rectangle has its short edge facing the front: three seats on each long side and none at the short ends. It defaults to **Fill front first**. Existing unmodified copies of the earlier geometry update on refresh; custom coordinates are preserved. Existing browser profiles receive the replacement on refresh, and a trapezoid startup default switches to it. Old trapezoid seating snapshots remain stored but require reimporting their original layout before they can be restored.

Tall rectangular table layouts number seats from the top-left table across each row of tables. Within each table, numbers run down the left side, then down the right side. Seat IDs and saved seat positions stay unchanged.

**3 Double Columns** pairs columns 1–2, 3–4, and 5–6 with touching seat cards and desk edges, leaving aisles between pairs. It uses the same row positions and traditional-classroom rules as 6 Columns, including Fill front first and Row 6/Row 5 avoidance defaults. It is added automatically to existing browser profiles on refresh (unless the 50-layout limit has been reached).

**Square X12** uses nine tall rectangular tables in a three-by-three grid. Each table has two stacked names along each long side and no names at the short ends. It is added automatically to existing browser profiles on refresh (unless the 50-layout limit has been reached).

Use **Saved seating → Use current layout as default** to save the startup layout. Selecting another layout temporarily does not change the default.

## Groups, Spinner, and Order

Press **← / →** to cycle through Seating, Groups, Spinner, and Order in either normal or maximized view, wrapping in both directions. The action button updates immediately with a short directional swipe; repeated presses restart the swipe. Reduced-motion preferences skip it. Shortcuts leave text fields, dropdowns, open dialogs/menus, modified arrow keys, and active seating/group animations alone. Switching away from Spinner cancels its current spin.

Assign seats (or load saved seating) first, then select **Groups**, **Spinner**, or **Order** in the visible Mode control. All three work in maximized view and exclude students in Limbo. Groups and Spinner show a number control beside the main button.

**Groups:** choose **2–12 students per group**, then press **Group!**. Cards receive matching group colors and visible group numbers; the legend shows each group's size. Groups have the requested size except for a smaller final group when necessary. The app starts with nearby students and can animate moves/swaps to make groups more compact. Hexagon proximity follows the perimeter, so a full six-seat table forms three neighboring pairs instead of pairing across the tabletop. Front-half and keep-apart requirements are always respected; grouping may use seats normally left vacant by filling preferences when that brings a group together. Proximity is best-effort when the layout or rules prevent perfect adjacency. **Press Group! again with the same group size to change partners without moving seats.** At each fully occupied six-seat hexagon, pairs alternate between the two perimeter-adjacent matchings, so every student changes partner and the third click returns to the first pairing. For groups of three, each full six-seat hexagon cycles through all three contiguous splits, returning to the first on the fourth click. A hexagon with exactly one group’s worth of students (two for pairs, three for trios) keeps that group together. These cycles work independently at each table in mixed-occupancy rooms, without moving seats. Other layouts, remaining partial tables, and larger groups use a bounded search for different nearby memberships; they may repeat some partners or report that no different nearby grouping was found. A single group cannot have different membership. Odd totals retain a smaller final group. Manual seat edits preserve group numbers. Swapping students across groups exchanges their memberships; moving a student to a vacant seat keeps their group. Students sent to Limbo retain their group assignment for their return, while a newly returning student joins a small nearby group. The legend shows seated group counts. Changing the group size takes effect on the next Group! press; a new scramble clears the grouping. Group membership remains session-only and is not included in named seating saves. Returning to Seating restores individual card colors and keeps physical seat changes. In Teacher Settings, turn off **Keep seats when showing groups** to show grouped name panels over faded desks while preserving the seating arrangement underneath.

**Spinner:** choose **1–10 distinct students** (default 1), then press **Spin!**. Seated cards dim to light gray while shuffled passes highlight every seated name in an unpredictable order, slowing over three seconds. The chase has a fading light trail and a glowing spotlight; a brief confetti burst and bounce reveal the winners. The selected cards then pulse continuously. Press Spin! again for a fresh random selection, or change mode to clear the highlights. Limbo students are never selected. Selection is without duplicates within a spin; previous winners can be selected again on later spins. Changing the selected class/layout also cancels the spin. Reduced-motion preferences skip the light-up sequence and replace pulsing with a steady highlight.

**Order:** press **Order!** to shuffle seated names with the selected Scramble animation and display them as a numbered list in four columns, filling the first column from top to bottom before moving to the next. Numbers sit beside the colored name cards. The tables fade almost white; seat outlines, seat numbers, and reserved Empty cards are hidden. Click a name to move it to Limbo, or drag two names to swap their list positions. Returning a name from Limbo adds it to the list. Press **Order!** again for a new order. Switching modes restores the same physical seating and reserved Empty cards; list swaps do not change seats. Reduced-motion preferences show the list immediately.

## Named seating arrangements

After assigning seats in Seating mode, choose **Saved seating → Save current seating…** and enter a name. This replaces the old standalone default-layout button. That button previously saved only which classroom layout opened at startup; it never saved student positions. Its startup-layout action is still available at the bottom of the new dropdown.

Saves are per class and include the layout identity/geometry, exact student-to-seat assignments, manually excluded students, and temporary overflow. Choose a saved name to restore it; its layout is selected automatically. Card colors remain session-specific. The dropdown shows a checkmark when the current arrangement matches the save and “modified” after edits or scrambles. Saves are snapshots: later changes do not overwrite them. Saving under an existing name asks before replacing it. A selected save can be renamed or deleted from the same menu; deleting it leaves current seating in place.

Saved seating is stored in browser localStorage under the same `seat-scramble-v1` key as rosters and teacher settings, survives refreshes and normal restarts, and is included in **Export backup**. The app does not automatically write a file in the project folder. Use the downloaded JSON backup to move data or protect it from browser-data clearing. Up to 200 arrangements can be saved, subject to browser storage capacity.

Restoring verifies roster IDs and layout geometry, then restores the exact saved positions, including manual overrides. If the roster/layout changed, the app asks you to restore the original data or save a new arrangement. Restoring never silently drops students. A saved arrangement may intentionally override teacher rules. Removing a class also removes its saved arrangements.

## Teacher settings

Select a class, then open **More options → Teacher settings** in the command bar. This modal is unavailable in maximized view; no rule markers appear on student cards. There is no PIN.

- **Limbo default:** the far-right checkbox starts that student in manual Limbo in fresh class/layout arrangements, including after refresh. Checking it also moves the student into Limbo in existing session arrangements when settings are saved. Manually returning the student overrides the default for that arrangement; unchecking does not automatically return them. Named seating restores the exact saved positions and Limbo. This preference follows student IDs, survives roster reimports, and is included in backups. Clear all rules also clears these defaults.
- **Info tooltips:** hover or keyboard-focus the ⓘ buttons beside Front half, Keep Apart, Keep Together, and Limbo. Touch users can tap them; Escape dismisses the tooltip. Required seating rules still take precedence over the Keep Together preference.
- **Student names:** edit names in place; blank names are rejected and names are limited to 100 characters. Save stores edits in browser storage, preserving IDs, settings, and seating. Discard leaves names unchanged. No file-writing permission, Python server, or file replacement is required. Original imported `.txt` files and `data/rosters.js` are unchanged; export a backup to carry edited names to another device.
- **Group Settings:** **Keep seats when showing groups** is on by default. Turn it off to gather names in group panels while the desks and seats fade into the background. The preference is saved with the class and its backup.
- **Student Distribution:** below Group Settings and above the avoidance table. **Evenly Distributed** is the default for table layouts except 6-Desk Groups X6 and balances the number of students per table. **Fill front first** is the default for traditional individual desks and 6-Desk Groups X6, and prefers the lowest seat y-coordinates. Either can be selected for any layout; evenly distributing individual desks balances both row and column counts. Choices persist per class/layout, survive roster reimports, and are included in backups. Distribution is a soft preference below required student rules and area avoidance; existing vacancy patterns break ties. Clear all rules resets distribution to its layout default.
- **AVOID Placing Students:** the second table lists rows for column layouts or tables for other layouts. Select a priority (1 is highest), or No preference. Preferences are per class and layout; setting a priority moves that area into the ordered list. Defaults are Row 6 before Row 5 in column layouts; table layouts have no class-specific avoidance defaults. Required front-half/X rules, capacity, and changing seats take precedence; area avoidance precedes default vacancy patterns and hearts.
- **👓 Front half:** a checkbox requiring the student's seat center to be in the front half of the classroom (canvas y < 400). Left-half seats are preferred.
- **❌ Keep apart:** click a blank cell to cycle through red, blue, green, orange, purple, then blank. Students sharing an X color must use different tables. In **6 Columns**, they cannot be immediate horizontal, vertical, or diagonal neighbors.
- **❤️ Keep together:** the same five-color cycle. Matching hearts prefer the same table and adjacent seats. These are soft preferences; they cannot override front-half placement, X rules, or the requirement to change seats on a scramble. A color in the heart column is independent of that color in the X column.
- Small numbers identify colors as well as color itself. The rule colors are independent of randomly assigned card colors.

**Save & close**, the close icon, and Escape save the draft. If any X color has only one student, saving first shows **Go back / Save anyway**. **Discard changes** leaves saved rules unchanged. **Clear all rules for this class** clears the draft after confirmation; save to apply it.

Rules persist against student IDs in browser storage and in exported backups. Older backups without rules still work. Re-loading bundled project rosters preserves rules for unique matching names. If duplicate names with rules make matching ambiguous, that class refresh is skipped to avoid losing or misassigning metadata. Text imports update matching classes and preserve IDs/rules for unique matching student names. New class names create new classes.

Saving new requirements leaves existing seating and Limbo in place; the new rules apply to future automatic assignments. Assignment excludes manually set-aside students; temporary overflow students participate in the next rotation. Manual swaps, empty-seat drops, and Limbo returns override these rules. Automatic grouping reconciles any manual overrides before applying its own proximity optimization.

Priority is required front-half placement and X separation, then ordered area avoidance, student distribution, and heart preferences. Left-side placement is preferred within valid assignments. Default vacancy patterns (hexagon tops, rectangle fronts, and rear column rows) are preferences and can be overridden when required rules need those seats. No required rule is silently relaxed. When an automatic assignment cannot be made, the classroom shows only **Review seating settings**; the teacher modal shows the reason. The solver has a bounded search time, so unusually difficult cases can ask you to retry or simplify rules without claiming they are impossible. Heart grouping is best-effort, not a guaranteed global optimum.

For imported custom layouts, seats can specify `tableId`; otherwise `t<number>s...` IDs identify tables, or the closest desk is used. Custom column layouts can set `kind: "columns"`; neighboring rows/columns are inferred from distinct x/y coordinates. Built-in layouts already work without additional metadata.

## Saved data and backups

localStorage key: `seat-scramble-v1`.

```text
version: 1
classes: [{ id, name, students: [{ id, name, rules?: { front: boolean, apart: 0..5, together: 0..5 } }], avoidance?: { [layoutId]: [areaId, ...] }, distribution?: { [layoutId]: "even" | "front" } }]
layouts: [layout objects described above]
defaultLayout: layout ID or an empty string
classId: last selected class ID or an empty string
savedSeating: [{ id, name, classId, layoutId, layoutFingerprint, studentIds, arrangement }]
```

**Export backup** writes this structure to `seat-scramble-backup.json`. **Restore backup** validates the entire file, then asks before replacing saved classes, layouts, and preferences. Unsaved seat assignments and Limbo are session-only. Explicitly named seating arrangements preserve both and are included in backups. All data stays on the device; the app makes no network requests. Teacher rules are included in backups; keep these files with your teacher materials. Photo paths/metadata are deferred until Photo mode is implemented.

## Checks

Run `node --test tests/*.test.js` (Node 20+). Tests cover no-repeat assignment with vacancies and full rooms, impossible assignments, roster parsing, built-in layout validation, front-half placement, diagonal separation, heart preferences, impossible requirements, manual-move validation, rule serialization, overflow rotation, manual exclusions, rear-row vacancies, rectangle seat spacing, named seating persistence/restore validation, group sizes/proximity, teacher requirements during grouping, and spinner timing/coverage/distinct selections. `node --check js/app.js` checks application syntax. Browser interaction and visual checks should cover import/refresh, default persistence, swaps, limbo, animation, menu access, and narrow screens.

On startup, an old bundled duplicate with no teacher rules is removed when a matching replacement has teacher rules. The replacement is preserved and compatible saved arrangements are remapped. An untouched recovery copy is kept in browser storage at `seat-scramble-before-deduplication-v1` before cleanup. Classes with conflicting teacher data are not automatically merged. The optional roster bundler reads `rosters/*.txt`, excluding the fictional `Sample.txt`. Do not run it on private files before sharing the app.

**Paper Airplanes** folds the card's corners and wings before flying, retains its
original color, circles in a whirlwind with the other planes, then levels out
and opens its wings and corners at the destination. **Fireflies** roam across the classroom
before reforming at their assigned seats. **Constellations** creates a fresh,
irregular star map with lines connecting nearby stars each time.
Random chooses among all 14 animations without immediately repeating a mode.
Retired Soap Bubbles, Wormholes, and Shuffle the Deck selections fall back to Random.
All effects preserve assignments and Empty reservations and respect reduced motion.

**Serpent** gathers the cards into a swirling circular ring, stretches into a fast
slithering chain across the classroom, then shatters and zooms into the assigned seats.

## Language and source files

Use **English | 中文** at the top right to switch the interface to Simplified Chinese. The preference stays in this browser. Student names and user-entered names are preserved. Application JavaScript lives in `js/`, styling in `assets/`, bundled data in `data/`, and local utilities in `scripts/`. Open `index.html` as before; no build step is needed.

## Paste a roster

Choose **Files & data → Paste a class roster**, or the **Paste a class roster** button in the empty classroom. Enter a class name and paste one name per line, then review the live cleaned preview. It handles CRLF, CR, LF and Unicode line separators; removes empty lines, non-breaking spaces, invisible copying artifacts and repeated whitespace; and preserves accents, punctuation, Chinese names, and meaningful joiners. Multiple nonempty spreadsheet columns are flagged for correction rather than guessed. Duplicate names are highlighted and require explicit acknowledgement; they are never silently deleted. Headers and numbering remain visible for manual correction. Existing classes are updated only after confirmation, using the same merge logic as file import. A failed save leaves the draft open.

## Credits

Created by John Pasden using ChatGPT (GPT-6 Astra Light).
