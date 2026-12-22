# Design brief

## Who it is for
- **Worker:** wearing gloves, in sun and noise, often on a mid-range phone, more at ease speaking than typing.
- **Reviewer:** must decide quickly whether a record is complete enough to file, and why.
- **Expert:** should receive the exact question, with its context.

These users are assumptions from the problem statement. We have not interviewed workers.

## The problem
A missing measurement is cheap to fix on site and expensive once everyone has left. A misheard number is worse, because it looks finished.

## Principles
1. **Ask one thing at a time, accept many.** One sentence can fill several fields.
2. **Show gaps.** An empty field stays visibly empty. Cairn never fills it with a guess.
3. **Say why.** Every "needs confirmation" gives its reason.
4. **Make correcting easy.** "Nahi, lambai chaudah meter" is enough, and the old value stays in the history.
5. **Never sound like approval.** The words safe, approved and compliant are never used as a result.

## Visual idea
A cairn is a stack of stones that marks a route. Each fact is a stone: solid when verified, amber when it needs a yes, a dashed outline when missing. The states also differ in shape and text, so colour is never the only signal.

## Look and feel
The public site is a dark gallery. Its centrepiece is a real painting of quarry workers: John Singer Sargent, *Bringing Down Marble from the Quarries to Carrara*, 1911, [The Met, CC0](https://www.metmuseum.org/art/collection/search/12052). The worker app and console use the same colours on plain, bright screens, because they are for work.

- **Type:** Instrument Serif for headings, Inter for text, IBM Plex Mono for codes, with matching Devanagari fonts. All use the Open Font License.
- **Motion:** each animation explains something, such as a badge changing from "checking" to its result. All of it is reduced when the device asks for less motion.
- **Everything on one page:** `/design` shows each component and state, in light and dark.
- **Screenshots:** [22 views at four widths](../design/screenshots). Retake them with `node e2e/shots.mjs`.

## Accessibility
Hindi and English worker screens, large text, dark and high-contrast themes, a glove mode with larger targets, a hands-free mode, and typing as an equal alternative to speech. Swipes always have a button that does the same.

Lighthouse scores for four pages are in [docs/lighthouse](lighthouse/summary.json). They come from a simulated phone, not a real one.
