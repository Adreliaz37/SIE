# Content schema (SIE Study)

Every file in `content/units/*.json` is one JSON object with any of these arrays. `npm run check` validates them all.
Index = FINRA SIE Content Outline (2025). Exam date of the owner: **2027-02-05**.

Language: explanations in **Spanish** (fields ending `_es`); terms, rule names and question text in **English**, as on the exam.

Common to every unit: `code` (outline code, one of the list below), `status` (`draft` | `verified` | `outdated`),
`source` `{ "label": "...", "url": "https://..." }` pointing at the PRIMARY official page (FINRA Rulebook, sec.gov,
ecfr.gov, law.cornell.edu/uscode, investor.gov, msrb.org, fincen.gov, irs.gov, sipc.org, federalreserve.gov,
treasurydirect.gov). AI-written units are always `"status": "draft"` and `"verifiedOn": null`.

## Outline codes
1.1 Regulatory Entities, Agencies and Market Participants · 1.2 Market Structure · 1.3 Economic Factors · 1.4 Offerings
2.1.1 Equity · 2.1.2 Debt · 2.1.3 Options · 2.1.4 Packaged products · 2.1.5 Municipal Fund Securities · 2.1.6 DPPs ·
2.1.7 REITs · 2.1.8 Hedge Funds · 2.1.9 ETPs · 2.2 Investment Risks
3.1 Trading, Settlement and Corporate Actions · 3.2.1 Account Types · 3.2.2 Account Registrations · 3.2.3 AML ·
3.2.4 Books, Records and Privacy · 3.2.5 Communications, Best Interest and Suitability · 3.3 Prohibited Activities
4.1 SRO Requirements for Associated Persons (registration, CE) · 4.2 Employee Conduct and Reportable Events

## Arrays

```jsonc
{
  "topics": [{            // one lesson per outline code you own
    "code": "2.1.2", "title": "Debt Instruments", "title_es": "Instrumentos de deuda",
    "why_es": "Por qué FINRA lo examina y a quién protege (2-3 frases).",
    "lesson_es": "Markdown. 700-1500 palabras en español, términos en inglés en **negritas**. Secciones con ###. Explica la lógica (por qué), no solo definiciones. Incluye mini-ejemplos numéricos.",
    "keyPoints": ["English one-liners, exam-style facts (6-12)"],
    "bullets": ["The outline's knowledge statements for this code, in English (your best reconstruction)"],
    "sources": [{ "label": "...", "url": "..." }]
  }],
  "concepts": [{          // the nodes of the 3D map. ids: lowercase-kebab, globally unique, prefer the CORE ids below
    "id": "current-yield", "term": "Current Yield", "code": "2.1.2",
    "def_en": "Exam-style definition in English (1-2 sentences).",
    "explain_es": "Explicación en español (2-4 frases).",
    "why_es": "Por qué existe / a quién protege (1-2 frases).",
    "analogy_es": "Analogía cotidiana (1 frase).",
    "example": "Short worked example (EN or ES).",
    "difficulty": 1, "tags": ["bonds"], "status": "draft", "source": { "label": "", "url": "" }
  }],
  "relations": [{ "from": "sec", "to": "finra", "type": "regulates", "label_es": "supervisa a" }],
  // type: regulates | part-of | type-of | opposes | replaces | requires | calculates | protects | related | example-of | governs
  "questions": [{
    "id": "q-2.1.2-001", "code": "2.1.2",
    "format": "direct",     // direct | except | roman | scenario | calc
    "difficulty": 2,        // 1-3
    "stem": "The direct version, written as FINRA writes: see Style",
    "deep": { "stem": "...", "choices": ["..."] },   // scenario only: the same idea inside a situation, same order of choices
    "choices": ["A text", "B text", "C text", "D text"],   // exactly 4, no letters in the text
    "answer": 1,            // index 0-3. Vary the position of the correct answer evenly.
    "why_es": "Por qué la correcta es correcta.",
    "distractors_es": ["Por qué A falla", null, "Por qué C falla", "Por qué D falla"],  // null at the answer index
    "concepts": ["current-yield"], "status": "draft", "source": { "label": "", "url": "" }
  }],
  "traps": [{ "id": "trap-record-vs-payment", "code": "3.1", "title_es": "Record date vs payment date",
    "confusedWith": "payment-date", "signal_es": "Señal en la redacción", "rule_es": "Regla para no caer", "concepts": ["record-date"] }],
  "formulas": [{ "id": "f-current-yield", "code": "2.1.2", "name": "Current yield", "expression": "Annual interest ÷ Current market price",
    "variables_es": "…", "example_es": "Bono 5% ($50/año) a $800 → 6.25%", "commonError_es": "…" }],
  "figures": [{ "id": "fig-gifts", "code": "4.2", "label_es": "Límite de regalos por persona por año", "value": "$300",
    "rule": "FINRA Rule 3220", "status": "confirmed", // confirmed | verify
    "effectiveFrom": "2026-03-30", "previous": "$100",
    "future": null,          // or { "value": "...", "effective": "YYYY-MM-DD", "note_es": "..." }
    "source": { "label": "", "url": "" } }],
  "rules": [{ "id": "finra-3220", "number": "FINRA Rule 3220", "regulator": "FINRA", "title": "Influencing or Rewarding Employees of Others",
    "code": "4.2", "what_es": "Qué exige", "appliesTo_es": "A quién aplica", "exceptions_es": "Excepciones",
    "status": "in-force",   // in-force | approved-not-effective | repealed
    "effective": null, "replacedBy": null, "url": "https://www.finra.org/rules-guidance/rulebooks/finra-rules/3220",
    "concepts": ["gifts-rule"] }],
  "laws": [{ "id": "securities-act-1933", "name": "Securities Act of 1933", "year": 1933, "code": "1.4",
    "nickname_es": "La ley de la verdad en los valores / Paper Act",
    "summary_es": "…", "keyProvisions": ["EN bullet"], "examFocus_es": ["…"], "url": "https://…", "concepts": ["registration-statement"] }]
}
```

## CORE concept ids (use these exact ids when you mean them; any agent may link to them)
sec, finra, msrb, federal-reserve, us-treasury, fdic, sipc, occ-options-clearing, cboe, nasaa, state-regulators, sro,
broker-dealer, investment-adviser, registered-representative, market-maker, underwriter, issuer, transfer-agent, custodian,
dtc, primary-market, secondary-market, exchange-market, otc-market, ipo, prospectus, registration-statement, reg-d,
private-placement, rule-144, monetary-policy, fiscal-policy, inflation, interest-rates, yield-curve, gdp, business-cycle,
common-stock, preferred-stock, rights, warrants, adr, dividend, bond, corporate-bond, municipal-bond, treasury-securities,
agency-securities, money-market, cmo, call-option, put-option, option, mutual-fund, closed-end-fund, uit, etf, etn,
variable-annuity, 529-plan, able-account, dpp, reit, hedge-fund, systematic-risk, unsystematic-risk, interest-rate-risk,
credit-risk, liquidity-risk, inflation-risk, diversification, market-order, limit-order, stop-order, short-sale,
settlement, t-plus-1, record-date, ex-dividend-date, payment-date, stock-split, margin-account, reg-t, cash-account,
ira, roth-ira, 401k, joint-account, custodial-account, trust-account, discretionary-account, aml, kyc, cip, sar, ctr,
ofac, patriot-act, reg-s-p, books-and-records, communications-with-public, reg-bi, form-crs, suitability,
churning, insider-trading, front-running, market-manipulation, selling-away, form-u4, form-u5, continuing-education,
statutory-disqualification, outside-business-activities, private-securities-transactions, gifts-rule, arbitration,
securities-act-1933, exchange-act-1934, investment-company-act-1940, investment-advisers-act-1940, accredited-investor,
capital-gains, wash-sale, cost-basis

## Confirmed facts (owner's project, Oct–Dec 2026) — use exactly
- Regular-way settlement **T+1** (SEC Rule 15c6-1, since May 28 2024); ex-dividend date = record date under T+1.
- Gifts: **$300** per person per year (FINRA Rule 3220, RN 26-05, effective **2026-03-30**; was $100). MSRB G-20: $300.
- Exam retake waits: **30 / 30 / 180 days** (Rule 1210.06); approved to drop to **15 / 15 / 60** effective **2027-01-19** (RN 26-18).
- SIE result valid **4 years**; no sponsoring firm needed. Exam: 75 scored + 5 unscored = 80 questions, 1 h 45 min, passing score 70.
- **Rule 3290** (Outside Activities) replaces 3270 and 3280 effective **2027-10-25** (RN 26-20). Until then **3270 and 3280 are in force** — teach those; 3290 is `approved-not-effective`.
- 2026 limits (IRS, Nov 13 2025): IRA **$7,500** (+$1,100 catch-up 50+); 401(k) **$24,500**; SIMPLE **$17,000**.
- Rule 5110 amendments effective 2026-12-21 (RN 26-19).
## Style of the questions
Two kinds, both needed. Measured on FINRA's public practice test (75 items), which is a reference of style only: never copy or reword its questions.
- **Direct** (`stem`, `choices`): what the mock exams show. One sentence (85%), about 17 words. "Which of the following..." in 6 of 10. About 3 in 10 end in a colon: then each choice completes the sentence, starts in lower case and ends in a period. Short, parallel, plausible choices (about 4 words) of similar length. "except:" in lower case and rare. No capitals for emphasis, no roman numerals, no "all/none of the above". Entry level: one fact or distinction; about one in four applies it to a few facts or a one-step calculation.
- **Deep** (`deep` of a scenario, and `content/plan/`): what practice shows. A short situation that makes you reason.
- `beyond: true`: finer than the exam asks; it stays in practice and out of the mocks.
- The right choice is not the longest (one in four at most). `test/estilo.test.js` checks all this.

## Standard figures (mark figure `status: "verify"` but you may use them in questions)
CTR cash > $10,000/day · SAR BD threshold $5,000, file within 30 days · SIPC $500,000 incl. $250,000 cash · Reg T 50% initial,
$2,000 minimum equity, FINRA maintenance 25% long · PDT $25,000 · U4 amendments 30 days, U5 within 30 days of termination ·
17a-4 retention 3 and 6 years · Political contributions MSRB G-37 $250 · Telemarketing 8 a.m.–9 p.m. local time of the called party.

## Do not
- Copy or closely paraphrase text or questions from commercial books/courses (SIE for Dummies, Kaplan, STC, Achievable, Harlan). Write from the official rule.
- Invent rule numbers, dates or figures. If unsure, leave it out.
