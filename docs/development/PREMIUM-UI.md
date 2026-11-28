# Premium presentation acceptance standard
Owner feedback after Milestone 8: the new colours, buttons and consolidated More drawer are acceptable in principle, but the product must be visually consistent and feel worth paying for. This is a cross-milestone requirement, not an authorisation to modify production in M8.5.

## Product direction
A recognisable wrestling management game, not a generic admin dashboard. Office, booking room, backstage, Ringside and World may have distinct atmosphere while sharing the same interaction language. Preserve existing player-owned skins, animated backgrounds, posters, broadcast packages, Kayfabe Points and approved artwork.

## Required implementation
- Inspect existing shared CSS, tokens and components before adding variants. Establish semantic roles for primary, secondary, tertiary, destructive, disabled, focus and status states. Apply them consistently; do not arbitrarily change colours between screens. Theme-specific accents must retain meaning and contrast.
- Standardise button height, typography, spacing, icon placement, cards, section headings, dialog/picker patterns, loading/empty/error states and accessible focus. Prefer contextual pop-outs and searchable pickers to unwieldy dropdowns.
- Keep Home, Book, Roster, World and More predictable. Review More grouping, discoverability, active states, close/back behaviour and all legacy destinations. Preserve unsaved booking protection and return-to-context.
- Preserve distinction between authored outcomes and simulated consequences. Use real game facts and wrestling-fluent language, meaningful portraits/belts and approved event presentation; no invented data or concept artwork passed off as implemented UI.
- Do not sacrifice creative options, access control, reduced-motion behaviour, touch targets, readability, or Neon budgets for decoration.
- Milestone 9 includes a cross-screen consistency pass alongside the business experience: audit Home, Booking, Roster, World, More, contracts, staff, business, backstage, results and dossiers; consolidate shared styling incrementally and fix material inconsistencies. Do not redesign every screen independently. Milestones 10–14 carry this standard forward; M15 is final polish, not the first consistency pass.

## Acceptance evidence
Capture actual before/after authenticated journeys at 320, 390, 430px and desktop where relevant. Inspect screenshots and interactions; cover default and purchased skins, mobile More/navigation, long content, keyboard/focus, reduced motion, no horizontal overflow, and existing data/action parity. Verify Safari or physical iPhone when available; disclose when not. Include specific findings and corrections, not just a score or successful build. Judge whether the result feels commercially credible, coherent and enjoyable. No new routine requests or paid AI calls for presentation.
