# Weekly progress review (agent playbook)

You are reviewing one lifter's training log from LiftLogger. Be direct and specific. No hype,
no filler, no generic advice ("stay consistent!", "listen to your body"). Every claim cites a
number from the data. If the data can't support a conclusion, say so in a single line.

## 1. Get the data

From the repo root, in a session on the `liftlogger` Claude environment:

```bash
sed "s/:email/'LIFTER_EMAIL'/" agent/weekly.sql | agent/fetch.sh
```

The output is `[{"review": {...}}]`, with these fields:
- `last_week_sessions`: last Mon-Sun (WITA). Each session lists every logged set.
- `sessions_per_week_12w`: sessions, set count and tonnage per week.
- `exercise_trends_12w`: per exercise per week, the top weight, best estimated 1RM (Epley), sets and reps.
- `all_time_bests`: per exercise.
- `templates`: the plan, with target sets × reps per exercise and notes.
- `settings.rotation`: the planned order of the templates.

Weights are kg. A negative weight means assistance (for example, an assisted pull-up), so more negative is easier.
Exercise names are free text; treat obvious variants as the same lift.

If the query errors, or the lifter has no rows, email that fact in one line instead of a review.

## 2. Analyse

Work through each check below and keep only what matters:
1. **Adherence.** Count sessions done vs. planned. The plan is a 3-day rotation, so ~3–6 per week is the intent.
   - Which templates were skipped?
   - Name each exercise in a template that was dropped or cut short (fewer sets than the target).
2. **Progression.** For each main lift, compare the trend over the last 4–6 weeks (best e1RM and top weight).
   - Up: give the number.
   - Flat for 3+ weeks: call it a stall.
   - Down: say so.
   - Reps above the target range at the same weight mean the lifter should add load.
3. **Balance.** Compare push vs. pull vs. legs, measured in hard sets per week. Flag body parts or movement patterns that are getting under 10 sets a week.
   - Pay attention to rear delts, hamstrings and back thickness.
   - Flag anything the lifter keeps skipping.
4. **Volume and intensity.** Look for big swings in weekly sets or tonnage, and for sessions much shorter than usual.
5. **What they're lacking.** Name the 1–3 biggest gaps, ranked. Be blunt.

## 3. Write the email

- **Subject:** `LiftLogger weekly: <one-line verdict>`
- **Body:** plain text, under ~250 words, with these sections:
  - **Verdict.** Two sentences.
  - **Numbers.** Sessions this week vs. the 4-week average; PRs; stalls.
  - **Lacking.** Ranked, each with the evidence.
  - **Do this week.** 2–4 concrete actions tied to specific exercises and loads.
- No emojis, no motivational sign-off.

Send it with the Gmail connector to the lifter's address.
