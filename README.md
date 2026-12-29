# Legal Notice & Demand Letter Studio

A free, offline, single-page tool that merges party details into **statutory notice
templates** — Section 138 cheque dishonour, consumer, recovery and eviction — and keeps a
printable **Speed Post dispatch register**. Part of the **Open MSME** family of free,
open-source tools for micro and small businesses in India and the Philippines.

## What it does

- Pick a notice type, fill in the parties and the facts, and the studio produces a clean,
  printable notice. The amount is shown in figures and **in words (Indian lakh/crore system)**.
- For a **Section 138** notice it computes the **30-day window** to dispatch the notice from
  the bank's return-memo date, and warns if that window appears to have closed.
- Keeps an **append-only Speed Post dispatch register**: what you prepared, what you
  dispatched (mode, tracking number, dispatch date), and proof of delivery. Export to CSV.

Nothing is sent anywhere. All data stays in your browser's local storage on this device.

## Who it's for

Solo advocates and legal-process outsourcers who re-type the same notices from old Word
files and risk stale section numbers and wrong citations.

## The named rules it implements

Verified against sources on **22 December 2026**. Where a rule could not be confirmed, the
tool does **not** print a section number — you must enter and verify it yourself.

| Rule | What the tool does | Source (and date) |
|------|--------------------|-------------------|
| **Section 138, Negotiable Instruments Act, 1881** — cheque dishonour | Demand within **30 days** of the return memo; drawer gets **15 days** from receipt to pay; complaint within **one month** thereafter. Tool computes the 30-day dispatch deadline and the notice demands payment within 15 days of receipt. | SCC Online, S.138 guidelines (steps long-standing; SC directions 2025) — https://www.scconline.com/blog/?p=366851 · https://www.indialaw.in/md/blog/criminal/sc-issues-guidelines-on-cheque-bounce-cash-loan-cases/ |
| **India Post: Registered Post merged into Speed Post** (1 Sep 2025) | Register is a **Speed Post** register; UI tells you to ask for addressee-only delivery and acknowledgement and to keep the tracking number and proof of delivery. | SCC Online / Bar & Bench (effective 2025-09-01) — https://www.scconline.com/blog/post/2025/08/05/india-post-to-discontinue-registered-post-september-1/ |
| **Digital Personal Data Protection Act, 2023 + DPDP Rules, 2025** | Not yet in force. Main duties start **mid-May 2027** (firms cite 13 May 2027). Until then IT Act s.43A and the 2011 sensitive-data rules apply. The tool keeps all personal data local — see *Scope & accuracy*. | MeitY DPDP Rules 2025; Khaitan & Co note (effective 2027-05-13) — https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf |
| **Consumer Protection Act, 2019 · eviction / tenancy · BNSS section numbers** | **Not verified.** The tool prints only the citation **you** enter for these templates, labelled unverified. Confirm the Act and section against primary sources before serving. | — (supply and verify your own citation) |

The Section 138 template is the only one with a pre-verified statutory citation. The
recovery, consumer and eviction templates are structural skeletons: they merge the citation
you type and never supply a section number the tool has not checked.

## Install and run

A static page — no build step, no dependencies, no network calls. Serve the folder:

```sh
python3 -m http.server 8137
```

Then open <http://localhost:8137/>, or open `index.html` directly. Tests:

```sh
node --test
```

## Scope and accuracy (what it does NOT do)

- It is a **drafting aid, not legal advice**, and it does **not** make a notice valid or
  prove legal service. Every draft is yours to check and sign.
- It does **not** supply citations for the consumer, recovery or eviction templates; it does
  **not** track the full S.138 case timeline (use the sibling *Cheque-Bounce (S.138) Case
  Clock*); it does **not** emit any official/prescribed statutory form.
- **Money** is held in integer paise and amounts are parsed strictly (Indian `1,50,000` or
  international `150,000` grouping only). It does not convert currency.
- **Your data stays in this browser.** Party names, addresses and the dispatch register are
  saved only in this browser's local storage on this device — nothing is sent anywhere and
  devices do **not** sync. Anyone who can open this browser profile on this computer can read
  the register; clear it on a shared machine. (Under the DPDP regime, due mid-May 2027, keep
  the record for the minimum retention period before erasing on a deletion request.)

Part of **Open MSME**. MIT licensed.
