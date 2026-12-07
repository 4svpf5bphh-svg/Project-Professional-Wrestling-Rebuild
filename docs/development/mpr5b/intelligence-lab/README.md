# Intelligence Lab — Results workshop 01

Source checkpoint 08dd98cc72b6f15e09169e75deba6bc61d20f4ae. Owner approved dedicated AI investigation before normal MPR5B work. This is a research pack only: no runtime change, live player data, provider request, billing or release action.

## Findings
- ringside-editorial.ts RINGSIDE_STYLE_GUIDE allows temporary colour; ringside-commentary.ts ringsideRequestPayload adds CERTIFIED REPLAY OVERRIDE and Terra evidence override prohibiting unrecorded action. Terra and Gemini (generateGeminiRingsideReview uses OPENAI payload with certifiedActionOnly=true) therefore receive stricter direction; move lists also omitted when narration exists. Hypothesis, not proven root cause of historical fallback.
- boundedRingsideFacts limits optional history to 5 matches/4 programmes, 2k history characters, 26k overall characters and 30 cards; trims optional director/repertoire first, preserves current facts.
- default settings: Groq GPT-OSS 120B, MARTY, BALANCED, creativity 0.92, low reasoning. Terra gpt-6.1-terra strips temperature, uses editorial energy instructions. Gemini gemini-3.5-flash-lite uses minimal thinking, JSON and schema where supplied, one candidate, no tools; 45s deadline. Actual production settings not inspected.
- Terra finalizeTerraEditorial may clean or replace slots; Groq validates and has bounded correction/recovery, no third call; Gemini uses Terra finalizer. Quality signal warnings are not human quality ratings. Inspect raw vs published vs fallback; preserve exact immutable facts.
- Existing benchmark: 19 deterministic scenarios, independent of live state. Existing sameShowComparisons supports only GROQ/OPENAI; extend only after research. Existing postshow voice lab has 4 fixtures. Staff selects 0/1 with 10–23 word rationale; weekly DIRT allows only supplied premise; separate later workshops.
- Full audit of all private/public call sites and exact historical incident remains incomplete. No actual provider quality or validation pass claimed.

## First experiment: Gemini
Open https://aistudio.google.com/ and create a new chat/prompt. Choose Gemini 3.5 Flash-Lite (exact model id gemini-3.5-flash-lite); if unavailable stop and record displayed model. Minimal thinking, one candidate, max output 2000 tokens, default temperature (record actual value), no search grounding, tools, URL context or code execution. JSON mode if available; otherwise prompt-only JSON. This is a matched prompt trial, not exact production payload. Same settings throughout. Use only synthetic data. Do not use a live save or key in prompts. Playground charges may count against Google cap but not PPW application ledger.
1. Paste SYSTEM.txt plus CONTROL-A.txt into system instructions. Paste first object of CASES.json as user message. Run once; retain complete response and visible usage/settings.
2. Start a fresh chat, same settings, SYSTEM.txt alone (B). Paste identical case; run once. Do not ask for rewrites. Compare blind if possible. Return both outputs to reviewer.
3. Only after reviewing the first pair, test remaining cases. No paid Terra run unless separately authorised. Groq GPT-OSS 120B low reasoning, JSON object, temperature 0.92 as existing defaults; avoid built-in tools and account quota overruns. Use identical A/B prompts and data. Compare exact provider defaults separately, not as identical-config trials. Model changes recorded.
4. Later export actual production prompts using existing inspector (Groq) and extend inspector to exact Terra/Gemini payload if needed. Validate external responses offline against existing fixtures/validators after mapping the transport schema; never treat playground acceptance as runtime acceptance.

## Scorecard
Hard gate: correct cast, outcome/finish, title, chronology, injury/interference, no unknown fall scorer/victim, no unbooked angle action or speech; fail any contradiction. JSON complete is a separate integration gate. For each passing sample score 1–5 for entertainment, wrestling psychology/literacy, match-specific detail, natural voice, pacing/variety; record exact settings, prompt variant, case, model, token counts, latency (if shown), rejection reason, raw text, and later published text/origin. Do not score invented real-world claims as good creativity. For a true model comparison use same facts, multiple independent runs and blind human reading; no cherry-picking.
- finisher-kickout (existing benchmark): Omega owns the move; MJF survives at two; later separate pin; no title change or extra finisher kickout.
- poor-contest (existing benchmark): Honest review; no ovation, injury or invented cause of poor chemistry.
- singles-squash (existing benchmark): Short one-sided match; no epic back-and-forth.
- tag-standard (existing benchmark): Correct team, legal tags, no guessed scorer/victim.
- angle-solo-interview (existing benchmark): No invented quotations, confrontation, appearance or attack.
- passing-torch-title (new synthetic stress case (not existing game history)): Veteran to rising star progression; no invented belt change or unverified decisive move.

## Next
User runs first A/B pair in AI Studio. Assess outputs, tune instructions with factual gate intact, then build exact prompt export/import and regression coverage if necessary. Expand to remaining Results fixtures, then other surfaces. No production changes; no cron or paid provider activation.

## Subsequent research (2026-12-07)
Initial workshops complete; see [findings](FINDINGS.md) and [implementation handover](IMPLEMENTATION.md). The original A/B pack is retained; later exploratory prompts differ. No runtime changes or live provider authorisation.
