# PPW premium interface standard

PPW uses a broadcast design built on charcoal work surfaces, warm ink and a coral accent. Use the paper treatment for the immediate booking decision. Approved event art, title belts, wrestler portraits, news mastheads and owned cosmetics carry their own identities.

## Foundations

- `apps/web/screen.css` defines the canvas, surfaces, ink, muted text, border, foundation sizes and safe-area spacing. Use `--ppw-sans` for management copy and `--ppw-display` for major event, wrestler and editorial headlines. Use tabular numerals for comparisons, airtime and financial values.
- Keep one page heading and one leading action for the current task. Prefer a divided list to nested panels. Use native disclosures for receipts, calculation assumptions and optional history. Keep the important value and its status visible. Currency uses the shared USD formatter where possible.
- Art should identify someone or establish a real event, championship or edition. Use the existing images and credits. Use initials if a portrait is unavailable. Confirm commercial reuse rights separately for any existing photo sourced for personal playtesting.

## Interaction

- `apps/web/premium-controls.css` is the shared action pattern. Use `data-ppw-action="primary"` for the next decisive step, `secondary` for ordinary alternatives, `tertiary` for lightweight navigation and `destructive` for confirmed destructive actions. Save and confirm on the card trade prominence as the draft changes. Preserve real disabled states and explain blockers near the action.
- Aim for 44px controls and 16px text in iPhone form fields. Use a persistent label, visible focus and semantic text status. Preserve existing input while recovering from an error. Follow the existing pop-out pattern for large search lists and its focus return. Use Escape and restore the invoking control when closing a dialog.
- Home, Book, Roster and World are stable root sections. More groups the remaining destinations by department and performs no reads. Leave browser history and the current card's dirty state to the existing navigation handlers. Routes between related tasks should pass only the context those handlers support.
- Use a route's current state or authorised view data to explain readiness. For a destructive action preserve the existing confirmation boundary. For loading use the existing region or status element and supply a retry if the operation can be repeated safely.

## Theme and workspace patterns

- Office prioritises the current event, then promotion identity and outstanding decisions. Booking gives authorship and running order priority. Its forecast and fee details follow the run sheet. The editor and its pop-out selectors use the same scoped card.
- Dossiers place the wrestling identity, championship and eligibility above management actions. Mark demanding attributes such as fatigue and wear as load. Programme fronts use the actual cast and format. Put a result's most important certified moments ahead of supporting statistics.
- Backstage keeps its light conversation surface and persistent conversation controls. A theme should override tokens on its own surface. Results skins, Staff Office themes, television packages, event posters and collection artworks retain their own presentation rules and entitlements. Use text as well as colour for their selection and status.
- Official News uses the existing official masthead and editions. Dirt Sheets uses the rumour-mill treatment and explicit speculation labels. Hot Tag keeps its post and thread grammar. Preserve provenance and public or private scopes. Show economics remain estimates until certification.

With `npm run web:dev`, open `/presentation-gallery.html` to try the action roles, dark and paper surfaces, status, progress, disclosure and confirmation. Vite builds the production PWA from `index.html`. The gallery has no production route.

## Review

Open the real signed game on 320px, 390px, 430px and desktop. Inspect a busy save, owned cosmetics, long names, large figures, keyboard and touch focus, dialog dismissal, relevant empty and retry states, and reduced motion. Measure the established gameplay journeys and SQL/API workloads. Review Safari and a standalone iPhone when available. Preserve every advanced booking option, authored outcome, ownership boundary and Manual World Lock safeguard.
