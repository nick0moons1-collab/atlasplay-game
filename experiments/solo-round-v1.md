# AtlasPlay Solo Round v1 — controlled content experiment

Status: content prototype only; not wired into the production game.
Base production commit: 070f4acca5d62963f75f95f5fcd75182cc30a8f6
Branch: experiment/solo-round-v1
Scope: one existing country (Belgium), four questions, four distinct cognitive tasks. No production files or game rules changed.

## Hypothesis

A four-question round feels more memorable when each question asks the player to use a different kind of geographic knowledge. The experiment changes question variety and feedback, not round length, scoring, country pool, or map flow.

## Belgium pilot pack

### 1 — Map clue
Type: map / relative-location clue
Prompt: On this simplified Benelux map, Belgium is highlighted. Which country borders Belgium directly to the north?
Options (exactly four):
- Netherlands (correct)
- France
- Germany
- Luxembourg
Explanation: The Netherlands shares Belgium's northern border.
Visual: create a simple original schematic map from public boundary data; label Belgium and its four neighbours. Do not use a screenshot or asset from another game.
Source: https://www.studyinflanders.be/belgium-flanders-brussels

### 2 — Photo clue
Type: identify a landmark from a photograph
Prompt: Which landmark is shown in this photograph from Brussels?
Options (exactly four):
- Atomium (correct)
- Manneken Pis
- Grand Place
- Mont des Arts
Explanation: The Atomium was built for the 1958 World's Fair in Brussels.
Image candidate: https://commons.wikimedia.org/wiki/File:The_Atomium,_Brussels.jpg
License: CC0 1.0 Public Domain Dedication (verify the file page again before bundling); credit/source page retained in the game's image credits even though CC0 does not require attribution.
Fallback: if the image request fails, replace this with a text-only Belgium landmark question; never render an empty image card.

### 3 — Culture / language
Type: language knowledge
Prompt: Which three languages are official in Belgium?
Options (exactly four):
- Dutch, French and German (correct)
- Dutch, French and English
- French, German and Italian
- Dutch, German and Spanish
Explanation: Belgium recognises Dutch, French and German as official languages.
Source: https://european-union.europa.eu/principles-countries-history/eu-countries/belgium_en

### 4 — Connect two facts
Type: two-fact deduction
Prompt: Belgium has three official languages, but Brussels is officially bilingual in Dutch and French. Which official Belgian language is not an official language of Brussels?
Options (exactly four):
- German (correct)
- Dutch
- French
- All three are official in Brussels
Explanation: German is an official language of Belgium, while Brussels' official languages are Dutch and French.
Sources:
- https://european-union.europa.eu/principles-countries-history/eu-countries/belgium_en
- https://www.studyinflanders.be/belgium-flanders-brussels

## Comparison with the current round

Current production content bank contains eight candidate questions for Belgium (language, currency, river, nature, history, food, geography, population); the live game selects/shuffles four. This pilot instead fixes a deliberate four-part sequence:
1. map-relative location,
2. visual landmark recognition,
3. language knowledge,
4. deduction combining national and regional language facts.

The pilot keeps exactly four options per multiple-choice question. It adds no new country, difficulty, mode, score rule, or progression rule.

## Acceptance checks before integration

- [ ] All four questions have exactly four plausible options and one unambiguous correct answer.
- [ ] Correct-answer index remains correct after option shuffling.
- [ ] Map clue is legible at 390px width and has a text equivalent.
- [ ] Photo asset loads from a locally bundled, licensed copy; attribution/rights metadata is stored alongside it.
- [ ] Simulated image failure swaps in a valid text question, preserving four questions.
- [ ] Answer feedback gives the correct answer and a one-line explanation; Next is manual.
- [ ] Keyboard selection and Enter behaviour remain intact.
- [ ] A player can finish, see score, return to the map and start another country.
- [ ] No changes to Party Mode or production URL.

## Decision rule

Do not replace the current Solo round until the pilot has passed the acceptance checks and has been played by at least five people who have not seen the design. Compare completion, voluntary second-country starts, time to first answer, quit point, and the question remembered afterwards. Treat small-sample results as directional, not proof.
