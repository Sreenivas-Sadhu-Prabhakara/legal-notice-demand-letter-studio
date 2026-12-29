"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const L = require("../assets/core.js");

/* ---- Risk 2: wrong demand amount from comma parsing / float money ---- */

test("parseMoney accepts Indian grouping", () => {
  assert.deepEqual(L.parseMoney("1,50,000"), { ok: true, paise: 15000000 });
  assert.deepEqual(L.parseMoney("12,34,567"), { ok: true, paise: 123456700 });
});

test("parseMoney accepts international grouping", () => {
  assert.deepEqual(L.parseMoney("150,000"), { ok: true, paise: 15000000 });
  assert.deepEqual(L.parseMoney("1,234,567"), { ok: true, paise: 123456700 });
});

test("parseMoney handles paise and plain digits", () => {
  assert.deepEqual(L.parseMoney("150000"), { ok: true, paise: 15000000 });
  assert.deepEqual(L.parseMoney("1,50,000.50"), { ok: true, paise: 15000050 });
  assert.deepEqual(L.parseMoney("99.9"), { ok: true, paise: 9990 });
  assert.deepEqual(L.parseMoney("₹ 1,00,000"), { ok: true, paise: 10000000 });
});

test("parseMoney rejects the malformed strings that bit other tools (trap 25)", () => {
  for (const bad of ["1,5", "1,00,00", "80,50", "", "abc", "1,50,00,0", "1..5", "10.555"]) {
    assert.equal(L.parseMoney(bad).ok, false, "should reject " + JSON.stringify(bad));
  }
});

test("money round-trips: a value the tool writes reads back the same (trap 25)", () => {
  for (const paise of [0, 5, 100, 9990, 15000000, 15000050, 123456789, 1000000000]) {
    const s = L.formatRupeesPlain(paise);
    const r = L.parseMoney(s);
    assert.equal(r.ok, true, "round-trip parse of " + s);
    assert.equal(r.paise, paise, "round-trip value of " + s + " -> " + r.paise);
  }
});

/* ---- Risk 3: wrong amount in words (Indian lakh/crore system) ---- */

test("rupeesInWords renders the Indian system correctly", () => {
  assert.equal(L.rupeesInWords(15000000), "Rupees One Lakh Fifty Thousand Only");
  assert.equal(L.rupeesInWords(10000000 * 100), "Rupees One Crore Only");
  assert.equal(L.rupeesInWords(100), "Rupees One Only");
  assert.equal(L.rupeesInWords(0), "Rupees Zero Only");
  assert.equal(L.rupeesInWords(1234500), "Rupees Twelve Thousand Three Hundred Forty Five Only");
  // 12312312300 paise = 123123123 rupees = 12 crore 31 lakh 23 thousand 123
  assert.equal(L.rupeesInWords(12312312300), "Rupees Twelve Crore Thirty One Lakh Twenty Three Thousand One Hundred Twenty Three Only");
});

test("rupeesInWords includes paise when present", () => {
  assert.equal(L.rupeesInWords(15000050), "Rupees One Lakh Fifty Thousand and Fifty Paise Only");
  assert.equal(L.rupeesInWords(9909), "Rupees Ninety Nine and Nine Paise Only");
});

test("inWordsIndian boundaries", () => {
  assert.equal(L.inWordsIndian(19), "Nineteen");
  assert.equal(L.inWordsIndian(20), "Twenty");
  assert.equal(L.inWordsIndian(100), "One Hundred");
  assert.equal(L.inWordsIndian(999), "Nine Hundred Ninety Nine");
  assert.equal(L.inWordsIndian(100000), "One Lakh");
});

/* ---- Risk 4: wrong Section 138 timeline (premature / time-barred) ---- */

test("addDays does whole-day UTC arithmetic across month and year ends", () => {
  assert.equal(L.addDays("2026-01-15", 30), "2026-02-14");
  assert.equal(L.addDays("2026-12-20", 30), "2027-01-19");
  assert.equal(L.addDays("2024-02-01", 30), "2024-03-02"); // leap year: Feb has 29 days
  assert.equal(L.addDays("2026-02-01", 30), "2026-03-03"); // non-leap
  assert.equal(L.addDays("2026-03-01", 15), "2026-03-16");
});

test("addDays rejects a bad date rather than guessing", () => {
  assert.equal(L.addDays("not-a-date", 30), null);
  assert.equal(L.addDays("", 15), null);
});

/* ---- Risk 1: never print an invented / unverified statutory citation as vetted ---- */

test("only the Section 138 template carries a pre-verified citation", () => {
  assert.equal(L.TEMPLATES.s138.citation.verified, true);
  assert.ok(/Section 138 of the Negotiable Instruments Act, 1881/.test(L.TEMPLATES.s138.citation.text));
  for (const id of ["recovery", "consumer", "eviction"]) {
    assert.equal(L.TEMPLATES[id].citation.verified, false, id + " must not claim a verified citation");
    assert.equal(L.TEMPLATES[id].citation.text, "", id + " must not pre-fill a section number");
    assert.ok(L.TEMPLATES[id].required.indexOf("citation") >= 0, id + " must require a user-entered citation");
  }
});

test("no template body hardcodes a bare section number for the unverified Acts", () => {
  // The user-citation templates reference {{citation}}, never a literal "Section NN".
  for (const id of ["recovery", "consumer", "eviction"]) {
    const joined = L.TEMPLATES[id].body.join(" ");
    assert.ok(/\{\{citation\}\}/.test(joined), id + " must merge the user citation");
    assert.ok(!/Section\s+\d/.test(joined), id + " must not print a literal section number");
  }
});

/* ---- Risk 6: an unfilled merge token must never leak into the printed notice ---- */

test("renderNotice reports missing required fields and emits no raw token", () => {
  const r = L.renderNotice("s138", { clientName: "Acme Pvt Ltd" });
  assert.ok(r.missing.indexOf("recipientName") >= 0);
  assert.ok(r.missing.indexOf("amountFig") >= 0);
  const text = r.blocks.join("\n");
  assert.ok(!/\{\{/.test(text), "no {{ token should survive rendering");
  assert.ok(/\[ recipient's name \]/.test(text), "a missing field shows as a visible blank");
});

test("renderNotice with every field filled has no missing list and no blanks", () => {
  const fields = {
    advocateName: "Adv. R. Rao", advocateAddr: "12 MG Road, Pune", clientName: "Acme Pvt Ltd",
    recipientName: "Mr. S. Kumar", recipientAddr: "5 Lake View, Pune", place: "Pune", date: "2026-12-29",
    chequeNo: "004521", chequeDate: "2026-11-10", amountFig: "Rs. 1,50,000/-",
    amountWords: "Rupees One Lakh Fifty Thousand Only", bankName: "State Bank of India",
    returnMemoDate: "2026-11-25", returnReason: "Funds Insufficient", ourRef: "LN/2026/41"
  };
  const r = L.renderNotice("s138", fields);
  assert.deepEqual(r.missing, []);
  const text = r.blocks.join("\n");
  assert.ok(!/\[ /.test(text) && !/\{\{/.test(text));
  assert.ok(text.indexOf("Rupees One Lakh Fifty Thousand Only") >= 0);
  assert.ok(text.indexOf("within fifteen (15) days") >= 0);
});

test("renderNotice rejects an unknown template loudly (trap 11)", () => {
  assert.ok(L.renderNotice("does-not-exist", {}).error);
});

/* ---- Risk 5: prepared is not dispatched; corrections supersede; empty is not "all clear" ---- */

test("deriveRegister counts by status and never counts prepared as dispatched", () => {
  const entries = [
    { id: "a", status: "prepared" },
    { id: "b", status: "dispatched" },
    { id: "c", status: "delivered" }
  ];
  const d = L.deriveRegister(entries);
  assert.equal(d.counts.total, 3);
  assert.equal(d.counts.prepared, 1);
  assert.equal(d.counts.dispatched, 1);
  assert.equal(d.counts.delivered, 1);
});

test("a correction supersedes the original and drops it from the active set", () => {
  const entries = [
    { id: "a", status: "dispatched", trackingNo: "WRONG" },
    { id: "b", status: "dispatched", trackingNo: "RIGHT", supersedes: "a" }
  ];
  const d = L.deriveRegister(entries);
  assert.equal(d.active.length, 1);
  assert.equal(d.active[0].entry.id, "b");
  assert.equal(d.rows[0].superseded, true);
  assert.equal(d.rows[0].supersededById, "b");
});

test("replay order does not change the active set (trap 16)", () => {
  const inOrder = [{ id: "a", status: "dispatched" }, { id: "b", status: "delivered", supersedes: "a" }];
  const late = [{ id: "a", status: "dispatched" }, { id: "x", status: "prepared" }, { id: "b", status: "delivered", supersedes: "a" }];
  const d1 = L.deriveRegister(inOrder);
  const d2 = L.deriveRegister(late);
  assert.equal(d1.counts.delivered, 1);
  assert.equal(d1.counts.dispatched, 0);
  assert.equal(d2.counts.delivered, 1);
  assert.equal(d2.counts.dispatched, 0);
});

test("an empty register is empty, not a reassuring 'all delivered'", () => {
  const d = L.deriveRegister([]);
  assert.equal(d.counts.total, 0);
  assert.equal(d.counts.delivered, 0);
  assert.equal(d.active.length, 0);
});

/* ---- trap 23: a damaged saved register is refused, not silently emptied ---- */

test("parseRegister refuses corrupt or odd data without wiping it", () => {
  assert.equal(L.parseRegister("").ok, true);
  assert.deepEqual(L.parseRegister("").entries, []);
  assert.equal(L.parseRegister("{ not json").ok, false);
  assert.equal(L.parseRegister('{"entries":"nope"}').ok, false);
  assert.equal(L.parseRegister('{"entries":[{"status":"dispatched"}]}').ok, false); // missing id
  const good = L.serializeRegister([{ id: "a", status: "prepared" }]);
  assert.equal(L.parseRegister(good).ok, true);
  assert.equal(L.parseRegister(good).entries.length, 1);
});

test("registerToCsv quotes cells and marks superseded rows", () => {
  const csv = L.registerToCsv([
    { id: "a", recordedAt: "2026-12-29T10:00:00Z", noticeType: "s138", recipientName: "A, B & Co", status: "dispatched", mode: "Speed Post", trackingNo: "EE123", dispatchDate: "2026-12-29" },
    { id: "b", recordedAt: "2026-12-29T11:00:00Z", noticeType: "s138", recipientName: "A, B & Co", status: "delivered", supersedes: "a" }
  ]);
  const lines = csv.trim().split("\n");
  assert.ok(lines[0].startsWith("seq,recorded_at"));
  assert.ok(lines[1].indexOf('"A, B & Co"') >= 0, "a comma inside a cell is quoted");
  assert.ok(/,yes,\s*$/.test(lines[1]), "first entry is superseded");
  assert.ok(lines[2].indexOf(",no,a") >= 0, "second entry is active and corrects the first");
});
