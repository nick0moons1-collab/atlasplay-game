# AtlasPlay Solo Round v1 — controlled content experiment

Status: integrated into the experimental branch as a playable-code prototype; browser acceptance tests and preview deployment are still pending. Not wired into production.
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
Visual: original inline SVG schematic map embedded in the experimental HTML; no competitor asset used. Do not use a screenshot or asset from another game.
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
Image candidate: Wikimedia Commons Special:FilePath URL for The Atomium, Brussels. License status has NOT yet been independently verified from the individual file page. Do not release this asset until license and attribution are checked or a verified alternative is bundled.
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
- [ ] Photo license is verified from the individual Commons file page and the asset is bundled locally with required attribution; current remote URL is provisional.
- [ ] Simulated image failure and delayed image response swap in a valid text question, preserving four questions.
- [ ] Answer feedback gives the correct answer and a one-line explanation; Next is manual.
- [ ] Keyboard selection and Enter behaviour remain intact.
- [ ] A player can finish, see score, return to the map and start another country.
- [ ] No changes to Party Mode or production URL.

## Decision rule

Do not replace the current Solo round until the pilot has passed the acceptance checks and has been played by at least five people who have not seen the design. Compare completion, voluntary second-country starts, time to first answer, quit point, and the question remembered afterwards. Treat small-sample results as directional, not proof.


## Progression implementation added (experimental branch only)

- Browser-local saved country records use localStorage key `atlasplay.progress.v1`.
- Completed countries render teal; mastered countries render gold; unplayed countries remain neutral.
- Mastery threshold currently uses best score >= 30/40.
- Personal best and play count are retained per country.
- Result screen shows current score, inferred correct count, personal best, country status and a discovery fact.
- Returning to the map rotates the ten-country selection and keeps progress records.
- Mobile map height and Leaflet zoom controls have touch-friendly CSS sizing.

## Important limitations / test gates

- Browser-local progress is device/browser-specific; it is not synchronised across devices or browsers.
- Discovery facts currently have authored entries for only a few countries; the generic fallback must not be mistaken for a researched country-specific fact.
- The Belgium photograph currently loads remotely and has not been license-verified or bundled.
- A seven-second image timeout now invokes the text fallback, but this has not yet been exercised in a browser.
- No desktop browser playthrough, automated workflow run, or isolated Cloudflare preview has been verified.
- Party Mode code is intended to remain unchanged, but regression testing is still required.

## Latest implementation

Latest commit: `2b36f7e8bb9b1a023b5a6e1203f78dbc3ce155ee`

Changes include an image-load timeout fallback and validation of saved progress data before use.
