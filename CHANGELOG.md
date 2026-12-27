# Changelog

Notable changes to Seat Scramble are grouped by version, newest first.

## v1.2 - 2026-12-27

### Added

- Group assignments stay intact when students exchange seats. A student
  returning from Limbo joins a nearby group with the fewest active members.
- **Group Settings** offers a view that gathers names into group panels over
  faded desks. Keeping names in seats remains the default.
- Vacant seats can be clicked to reserve them as **Empty**; clicking a placed
  Empty card releases the seat.
- The **Front of classroom** marker cycles through normal, prominent animated,
  and faint states.
- A subtle shine crosses the active action button every three seconds and is
  disabled when reduced motion is requested.

### Changed

- The classroom command bar and mode controls have been refreshed. The menu
  button reads **More options**, and **Class:**, **Layout:**, and **Mode:** use
  colons in both interface languages.
- Group panels and the summary below the classroom show a bold group name and
  the member count in parentheses, such as **Group 1** (3).
- The arrow-key mode transition follows the direction of the pressed key.
- The **Student Management** heading sits above its explanatory text in
  Teacher settings. The English and Chinese instructions reflect the current
  controls and explain Order mode and temporary group numbers.
- The Empty supply sits below the Limbo student list with more space above it.

### Fixed

- The top navigation stays above the Scramble button when the page is scrolled.
- Seating searches are more reliable with many rules. A valid existing seating
  can be reshuffled if a search reaches its limit, and search errors are shown
  in the classroom.
- The action button gives immediate feedback while a seating or grouping
  search runs. Its shine is a background effect and does not intercept clicks.

## v1.1 - 2026-12-07

### Added

- **Square X12** adds nine tall rectangular tables in a three-by-three grid,
  with four seats per table (36 seats total). Two names appear down each long
  side, leaving the short ends clear. Existing browser profiles receive the
  layout on refresh if the 50-layout limit has not been reached.
- **Order mode** shuffles seated students into a numbered four-column list
  using the selected Scramble animation. Numbers run down each column before
  continuing in the next. Colored name cards remain visible, with larger
  numbers beside them; the Order button stays in the same position as the
  buttons in other modes.
- Order mode allows a name to be moved to Limbo, returned from Limbo to the
  list, or dragged to exchange list positions. Pressing **Order!** again makes
  a fresh list. Tables fade almost white, while seat outlines, seat numbers,
  and reserved Empty cards are hidden. Switching modes restores the physical
  seats and Empty cards. Reduced-motion settings show the list immediately.
- A Scramble-themed favicon and Chinese translations for the Order controls
  and messages were added.

### Fixed

- Groups can use seats normally left vacant by filling or area preferences
  when that helps members sit together. Required rules and reserved Empty
  seats still apply.
- On tall rectangular tables, displayed seat numbers start at the top-left
  table and continue across each row. Each table is numbered down the left
  side, then down the right; seat IDs and saved placements stay unchanged.

## v1.0 - 2026-11-20

- Initial stock release.
