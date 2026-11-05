# Activity load multipliers: evidence and implementation

Reviewed 16 October 2026. Scope: the four conditioning categories in a single whole-body training-load score. Body-area discounts and a separate football-load score are deferred.

## Decision

Use modest **provisional app estimates** around `duration × reported whole-session effort`: Cardio/endurance **1.00**, Gym/strength **1.10**, HIIT/Plyos/explosive **1.20**, and Injury-prevention/control **0.85**. The user chose differentiated estimates after reviewing the evidence and asked that the adjustments remain modest. These replace the temporary neutral 1.0 defaults. They are **not experimentally established conversions between exercise modes**; no validated universal coefficients for these broad categories emerged from the primary sources reviewed.

The research supports session-RPE as a practical measure of internal training load. It also shows important limits when interpreting that measure as mechanical load, local muscle fatigue or subsequent performance. The small category adjustments encode a product judgement about typical session demands; they do not resolve those measurement limits or predict recovery.

| Active category | Original category factor, before temporary neutral defaults | New factor | Estimate rationale |
| --- | ---: | ---: | --- |
| Cardio — endurance | Cardio: 0.95 | 1.00 | Baseline: no extra discount or premium beyond reported duration and effort. |
| Gym — strength | Gym: 1.00 | 1.10 | Small allowance for typical resistance/mechanical demands, keeping most of the result determined by effort and duration. The exact 10% is a design estimate. |
| HIIT/Plyos — explosive | HIIT: 1.15 | 1.20 | Largest but still modest premium, allowing for the newly included jumping/explosive work. HIIT and plyometrics are heterogeneous, so the exact 20% is an estimate, not a study result. |
| Injury-prevention — control | No dedicated category; usually Other: 1.00 | 0.85 | Modest discount for the intended light band, balance and movement-control work. Only a 15% discount because prevention can also include demanding eccentric strengthening. Heavy strength-focused prevention belongs under Gym; explosive jump-focused prevention belongs under HIIT/Plyos. |

Relative to the original factors, the same recorded session changes by **+5.26%** for Cardio, **+10%** for Gym, and **+4.35%** for HIIT. A newly classified control session is **15% lower** than the old generic Other baseline; this does not reclassify any existing Other records.

`Other` is removed from the new-session menu and from the active multiplier table. Existing Other logs and unclassifiable custom-calendar activities retain a neutral fallback and are labelled **Unclassified activity**. They are not silently converted to Injury-prevention.

For **45 minutes at whole-session effort 5/10**, with no sprint flag:

| Category | Original load | New load |
| --- | ---: | ---: |
| Cardio | 213.75 | 225.00 |
| Gym | 225.00 | 247.50 |
| HIIT → HIIT/Plyos | 258.75 | 270.00 |
| Other baseline → a newly classified control session | 225.00 | 191.25 |

These are arbitrary units of a custom weighted index. The result is not a measurement of tissue loading or a recovery/performance forecast. Easy control work should still receive a genuinely low whole-session effort rating. The category discount does not excuse ignoring a high reported effort or pain.

Existing sprint factors still compose multiplicatively. Explosive 1.20 × near-max sprint 1.12 = **1.344**; explosive 1.20 × full sprint 1.25 = **1.50**. Across the four conditioning categories, the category adjustment is between 0.85 and 1.20, and the largest combined factor is 1.50. The unchanged Match × full-sprint combination remains 1.625. There is no additional jump, body-area or hidden category multiplier.

## Primary research reviewed

1. **Foster et al. (2001), A new approach to monitoring exercise training.** Compared session-RPE and heart-rate methods in steady/interval cycling and basketball. The methods had consistent relationships, with different absolute scores. Supports a practical session-based internal-load index across the tested modes. Does not supply resistance/prevention coefficients or prove equal mechanical demand at equal session-RPE. [PubMed](https://pubmed.ncbi.nlm.nih.gov/11708692/), [full paper](https://paulogentil.com/pdf/A%20New%20Approach%20to%20Monitoring%20Exercise%20Training.pdf).

2. **Day et al. (2004), Monitoring exercise intensity during resistance training using the session RPE scale.** Nineteen participants completed different resistance intensities. Session-RPE distinguished intensities and had good repeatability. Supports using reported whole-session effort for Gym. It does not establish a universal strength-to-endurance multiplier, and the controlled protocols do not represent every gym session. [PubMed](https://pubmed.ncbi.nlm.nih.gov/15142026/).

3. **Singh et al. (2007), Monitoring different types of resistance training using session rating of perceived exertion.** Fifteen men performed strength, hypertrophy and power protocols with different loads, repetitions and rests. Findings support session-RPE for the tested workouts. The protocols do not establish that all explosive sessions warrant a fixed premium over strength or endurance. [Author's university repository](https://ro.ecu.edu.au/ecuworks/1686/), [PubMed](https://pubmed.ncbi.nlm.nih.gov/19255453/).

4. **Arazi et al. (2016), Type of Ground Surface during Plyometric Training Affects the Severity of Exercise-Induced Muscle Damage.** Twenty-four men completed jumps on different surfaces. Subsequent muscle-damage indicators differed despite similar perceived-exertion responses. This supports treating plyometric mechanical stress as information a broad effort index can miss. Exertion was measured after sets on a Borg 6–20 scale, so this is not a direct validation test of the app's whole-session 1–10 score. No cross-category load multiplier was derived. [Full paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC5968928/), [publisher PDF](https://www.mdpi.com/2075-4663/4/1/15/pdf?version=1456821523).

5. **Soligard et al. (2008), Comprehensive warm-up programme to prevent injuries in young female footballers: cluster randomised controlled trial.** The programme included balance, core stability, dynamic stabilisation and eccentric hamstring work. Establishes that preventive exercise includes several forms of work; the injury-prevention outcome does not provide a low-load conversion factor. [Full paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC2600961/).

6. **Massamba et al. (2025), Neuromuscular Fatigue in Hamstring and Quadriceps Muscles Following Simulated Soccer Match-Play and Typical Training Sessions.** Fifteen male professional academy players completed simulated match and HIIT/sprint conditions with different mechanical demands. Fatigue depended on muscle group and changes of direction; a GPS-derived fatigue index was not a valid substitute. Supports caution when translating one aggregate score into local fatigue. Does not calibrate an explosive-category multiplier. [Authors' research centre and abstract](https://ceeripe.unistra.fr/recherche/publications/neuromuscular-fatigue-in-hamstring-and-quadriceps-muscles-following-simulated-soccer-match-play-and-typical-training-sessions/).

7. **Differential Ratings of Perceived Exertion: Relationships With External Intensity and Load in Elite Men's Football (2022).** Players sometimes distinguished breathlessness from leg-muscle effort, but the study did not find evidence supporting the utility of differential RPE for its football monitoring purpose. This prevents treating extra subjective dimensions as an automatically validated improvement. [PubMed](https://pubmed.ncbi.nlm.nih.gov/35661057/).

The research supports the qualitative caution behind these estimates, not their exact numbers or even a universal ordering at equal effort. The chosen 10%, 20% and 15% adjustments are deliberately restrained product judgements. Small, specific study populations and different measurement protocols limit generalisation to every player, age group and session.

The app uses a simplified 1–10 whole-session question. Published scale instructions, familiarisation and collection timing also matter; these provisional coefficients do not validate the app's complete readiness model.

## Existing multipliers: audit, not silently changed

| Existing factor | Current | Evidence-based recommendation for a future pure session-RPE model |
| --- | ---: | --- |
| Match | 1.30 | Use 1.0 unless a separately calibrated football-demand adjustment is intended. Match effort is already reported in RPE. |
| Team | 1.10 | Same principle; group format does not establish a universal premium at equal minutes and effort. |
| Solo / Partner | 0.95 | No reviewed primary source establishes a universal 5% discount. |
| Sprint 90–95% / 100% | 1.12 / 1.25 | A yes/no speed flag lacks exposure volume. No reviewed study validates these exact premiums on session-RPE. Retain sprint exposure as useful context, or calibrate it with defined additional inputs. |

These football and sprint factors remain unchanged in this implementation. The complete app model is a custom weighted index, not pure session-RPE. Neither the new estimates nor the studies validate the legacy factors. Revising those factors is a separate model decision; retaining them here preserves the previously agreed scope.

## Software and history handling

- Keep existing Cardio, Gym and HIIT storage IDs, update their displayed names/context and introduce `InjuryPrevention`. The database's `session_type` field is text, so no category-data migration is required.
- Store the category, duration and effort; derive loads centrally. No second score or body-area multiplier is added.
- New conditioning factors apply consistently when computing both acute and chronic history. Existing Cardio, Gym and HIIT load totals can change; do not combine an old-weight chronic baseline with a new-weight acute calculation.
- Preserve unclassified history. Its content cannot be recovered from the former Other label.
- Show endurance/strength/explosive/control as grey secondary context in the session-type selector. Calendar and coach mappings recognise the new control category, and player/coach/guardian displays use readable labels.

## Future calibration

The differentiated coefficients above are explicitly provisional app estimates; this evidence does not identify an optimal numeric set. Before treating coefficients as calibrated, define the target: reported internal effort, mechanical exposure, local recovery or football performance. Then collect relevant repeated observations, include actual exercise dose, assess individual differences and validate on held-out data. Ratios of soreness, heart rate or jump counts from unrelated studies cannot be reused as session-RPE conversion factors.

Improving effort-rating instructions and capturing relevant dose is more defensible than presenting precise category coefficients as research-established. Preserve normal intra-session rests in the session definition, exclude unrelated idle time, and rate the whole session rather than its hardest repetition. No additional logging requirements are introduced by this change.
