# How Net AI looks

Net AI should feel like a small team spent a long time on every screen. The
test is simple: if a screen could be any AI-generated app (neon gradients,
glowing borders, a colored bubble on every row, everything bold), it isn't
done. The tokens in `src/theme/tokens.ts` hold every value; this page is the
why behind them.

## The rules

1. **Calm chrome, color in the data.** Backgrounds, cards, rows, buttons and
   the tab bar are flat near-black forest tones. Color is for what the person
   did: the protein ring, the bars, the garden, a level. Never for decoration.
2. **One accent.** Lime marks the one thing to do on a screen (the
   PrimaryButton), the tab you're on, a link, and a row that has news.
   Protein's orange is the win. Every other feature color (aqua, blue, gold,
   ice) stays inside that feature's own picture, never on its chrome.
3. **Lift by tone, not by glow.** A card is one step lighter than the
   background with a hairline edge (`color.border`). Something chosen or ready
   is one more step lighter (`Card raised`, `color.borderStrong`). No glows,
   no colored borders, no gradient fills on cards or buttons. The only
   glow in the app is behind a full-screen moment (`Ambient`).
4. **Three weights.** Bold for big numbers and screen titles, semibold for
   titles, labels and buttons, regular for reading. Descriptions use
   `tone="secondary"`; `muted` is for disabled, placeholder and small labels.
5. **One row.** Every way into another screen is a `LinkRow`: an `IconTile`
   (a quiet square, outline glyph), a title, one line, a chevron. Rows that
   belong together sit in a `LinkGroup`, close together, so a list reads as a
   list.
6. **Spacing is a grid.** 4, 8, 12, 16, 20, 24, 32. Screen gutter 20. Card
   padding 20. Sections 24 apart; rows in a group 8 apart.
7. **Real things over made-up things.** A meal shows the photo the person
   took, not a generated picture. If there is no real photo, the food's name
   and numbers are the picture.
8. **Moments are where it gets loud.** Logging, protein wins, levels, badges
   and streaks still celebrate with motion, sound and color (and respect
   Reduce Motion). Because everything around them is quiet, they land.

## Home

Top to bottom: the greeting, the week, the rings, the one main button, a line
from the coach, today's meals, then what the app suggests. What you ate comes
before what the app wants to show you. The rings shrink on a short screen
(`heroDiameter`), so the main button is in view the moment the app opens.

## Components

| Use | Component |
| --- | --- |
| The one main action on a screen | `PrimaryButton` (solid lime) |
| Any other action | `SecondaryButton` (raised pill) or `TextLink` |
| A group of content | `Card` (`raised` for chosen or ready) |
| A way into another screen | `LinkRow` inside a `LinkGroup` |
| The icon at the start of a row | `IconTile` (`accent` for news, `protein` for protein) |
| Picking one of a few | `Segmented` or `OptionCard` |
| A label over a group | `SectionLabel` |
