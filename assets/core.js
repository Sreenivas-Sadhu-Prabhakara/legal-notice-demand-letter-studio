/* Legal Notice & Demand Letter Studio — pure logic. No DOM, no network, no deps.
   Shared by the browser app (assets/app.js) and the node tests (test/core.test.js).
   Money is held in integer paise. Never binary floats for currency. */
(function (root) {
  "use strict";

  /* ---------- money ---------- */

  // Accept Indian (1,50,000) or international (150,000) grouping; reject anything else.
  function validGrouping(s) {
    var intl = /^\d{1,3}(,\d{3})+$/;       // 150,000 / 1,234,567
    var indian = /^\d{1,2}(,\d{2})*,\d{3}$/; // 1,50,000 / 12,34,567
    return intl.test(s) || indian.test(s);
  }

  // parseMoney("1,50,000.50") -> {ok:true, paise:15000050}. Rejects "1,5", "1,00,00", "80,50".
  function parseMoney(raw) {
    if (raw == null) return { ok: false, error: "enter an amount" };
    var s = String(raw).trim();
    if (s === "") return { ok: false, error: "enter an amount" };
    s = s.replace(/^(?:₹|rs\.?|inr)\s*/i, "").trim(); // tolerate a leading currency marker
    if (s === "") return { ok: false, error: "enter an amount" };

    var dot = s.indexOf(".");
    var intPart = dot >= 0 ? s.slice(0, dot) : s;
    var frac = dot >= 0 ? s.slice(dot + 1) : "";
    if (intPart === "") return { ok: false, error: "“" + raw + "” is not a valid amount" };
    if (frac !== "" && !/^[0-9]{1,2}$/.test(frac)) {
      return { ok: false, error: "paise must be one or two digits after the point" };
    }

    var digits;
    if (intPart.indexOf(",") >= 0) {
      if (!validGrouping(intPart)) {
        return { ok: false, error: "“" + raw + "” has commas in the wrong places — write 1,50,000 (Indian) or 150,000 (international)" };
      }
      digits = intPart.replace(/,/g, "");
    } else {
      if (!/^[0-9]+$/.test(intPart)) return { ok: false, error: "“" + raw + "” is not a valid amount" };
      digits = intPart;
    }

    var rupees = parseInt(digits, 10);
    if (!isFinite(rupees)) return { ok: false, error: "amount is too large" };
    var paise = frac === "" ? 0 : parseInt((frac + "0").slice(0, 2), 10);
    return { ok: true, paise: rupees * 100 + paise };
  }

  function groupIndian(digits) {
    if (digits.length <= 3) return digits;
    var last3 = digits.slice(-3);
    var rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
    return rest + "," + last3;
  }

  // Plain grouped string that round-trips back through parseMoney (used to pre-fill inputs).
  function formatRupeesPlain(paise) {
    var neg = paise < 0;
    var p = Math.abs(Math.round(paise));
    var rupees = Math.floor(p / 100), pp = p % 100;
    var out = groupIndian(String(rupees));
    if (pp > 0) out += "." + (pp < 10 ? "0" + pp : String(pp));
    return (neg ? "-" : "") + out;
  }

  /* ---------- amount in words (Indian system) ---------- */

  var ONES = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen",
    "Eighteen", "Nineteen"];
  var TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  function twoDigits(n) { // 1..99
    if (n < 20) return ONES[n];
    var t = Math.floor(n / 10), o = n % 10;
    return TENS[t] + (o ? " " + ONES[o] : "");
  }
  function threeDigits(n) { // 1..999
    var h = Math.floor(n / 100), r = n % 100;
    var out = h ? ONES[h] + " Hundred" : "";
    if (r) out += (h ? " " : "") + twoDigits(r);
    return out;
  }
  function inWordsIndian(n) {
    n = Math.floor(n);
    if (n === 0) return "Zero";
    var parts = [];
    var crore = Math.floor(n / 10000000); n %= 10000000;
    var lakh = Math.floor(n / 100000); n %= 100000;
    var thousand = Math.floor(n / 1000); n %= 1000;
    if (crore) parts.push(inWordsIndian(crore) + " Crore"); // handles crore > 99
    if (lakh) parts.push(twoDigits(lakh) + " Lakh");
    if (thousand) parts.push(twoDigits(thousand) + " Thousand");
    if (n) parts.push(threeDigits(n));
    return parts.join(" ");
  }
  function rupeesInWords(paise) {
    var neg = paise < 0;
    var p = Math.abs(Math.round(paise));
    var rupees = Math.floor(p / 100), pp = p % 100;
    var s = "Rupees " + inWordsIndian(rupees);
    if (pp > 0) s += " and " + twoDigits(pp) + " Paise";
    s += " Only";
    return (neg ? "Minus " : "") + s;
  }

  /* ---------- dates (UTC, whole-day arithmetic, no DST drift) ---------- */

  function pad(n) { return n < 10 ? "0" + n : String(n); }
  function addDays(iso, days) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    if (!m) return null;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    var d = new Date(t + days * 86400000);
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
  }

  /* ---------- templates ---------- *
   * Only the Section 138 template carries a pre-verified statutory citation
   * (see README sources). Every other template's citation is a field the user
   * must supply and verify — the tool never prints an unverified section number. */

  var TO = "To,\n{{recipientName}}\n{{recipientAddr}}";
  var CLOSE = "Yours faithfully,\n\n{{advocateName}}\nAdvocate\n{{advocateAddr}}\n\nPlace: {{place}}\nDate: {{date}}\nRef: {{ourRef}}";
  var COMMON_REQ = ["advocateName", "advocateAddr", "clientName", "recipientName", "recipientAddr", "place", "date"];

  var TEMPLATES = {
    s138: {
      id: "s138",
      label: "Cheque dishonour — Section 138, NI Act 1881",
      citation: {
        text: "Section 138 of the Negotiable Instruments Act, 1881",
        verified: true,
        note: "Demand within 30 days of the return memo; drawer has 15 days from receipt to pay; complaint within one month thereafter. Confirmed 22 Dec 2026 — see README sources."
      },
      hasAmount: true,
      required: COMMON_REQ.concat(["chequeNo", "chequeDate", "amountFig", "amountWords", "bankName", "returnMemoDate", "returnReason"]),
      heading: "LEGAL NOTICE UNDER SECTION 138 OF THE NEGOTIABLE INSTRUMENTS ACT, 1881",
      body: [
        TO,
        "Under instructions from and on behalf of my client, {{clientName}}, I address you this notice as under:",
        "1. That you issued cheque no. {{chequeNo}} dated {{chequeDate}} for a sum of {{amountFig}} ({{amountWords}}) drawn on {{bankName}}, in discharge of a legally enforceable debt or liability owed to my client.",
        "2. That the said cheque, on presentation, was returned dishonoured by the bank vide return memo dated {{returnMemoDate}} with the remark “{{returnReason}}”.",
        "3. That the dishonour of the said cheque constitutes an offence under Section 138 of the Negotiable Instruments Act, 1881.",
        "4. You are hereby called upon to pay to my client the said sum of {{amountFig}} ({{amountWords}}) within fifteen (15) days of receipt of this notice, failing which my client shall be constrained to initiate criminal proceedings under Section 138 of the Negotiable Instruments Act, 1881, at your entire risk as to costs and consequences.",
        "5. A copy of this notice is retained in my office for record and further action.",
        CLOSE
      ]
    },
    recovery: {
      id: "recovery",
      label: "Demand / recovery notice (civil)",
      citation: { text: "", verified: false },
      hasAmount: true,
      required: COMMON_REQ.concat(["amountFig", "amountWords", "subjectMatter", "citation", "demandDays"]),
      heading: "LEGAL NOTICE OF DEMAND",
      body: [
        TO,
        "Under instructions from and on behalf of my client, {{clientName}}, I serve upon you the following notice of demand:",
        "1. That a sum of {{amountFig}} ({{amountWords}}) is due and payable by you to my client on account of {{subjectMatter}}.",
        "2. That despite repeated requests and reminders, you have failed and neglected to pay the said amount.",
        "3. That the present notice is issued under {{citation}}.",
        "4. You are hereby called upon to pay the said sum of {{amountFig}} ({{amountWords}}) to my client within {{demandDays}} days of receipt of this notice, failing which my client shall be constrained to initiate appropriate legal proceedings against you at your risk as to costs and consequences.",
        CLOSE
      ]
    },
    consumer: {
      id: "consumer",
      label: "Consumer Protection Act, 2019 notice",
      citation: { text: "", verified: false },
      hasAmount: true,
      required: COMMON_REQ.concat(["subjectMatter", "grievance", "citation", "amountFig", "amountWords", "demandDays"]),
      heading: "NOTICE UNDER THE CONSUMER PROTECTION ACT, 2019",
      body: [
        TO,
        "Under instructions from and on behalf of my client, {{clientName}}, a consumer within the meaning of the Consumer Protection Act, 2019, I serve upon you this notice:",
        "1. That my client availed goods/services from you, particulars being: {{subjectMatter}}.",
        "2. That you have been deficient in service and/or engaged in an unfair trade practice as follows: {{grievance}}.",
        "3. That my client claims relief under the Consumer Protection Act, 2019, and specifically under {{citation}}.",
        "4. You are hereby called upon to redress the grievance and pay compensation of {{amountFig}} ({{amountWords}}) within {{demandDays}} days of receipt of this notice, failing which my client shall approach the appropriate Consumer Disputes Redressal Commission.",
        CLOSE
      ]
    },
    eviction: {
      id: "eviction",
      label: "Notice to vacate / quit (tenancy)",
      citation: { text: "", verified: false },
      hasAmount: false,
      required: COMMON_REQ.concat(["premises", "grounds", "citation", "vacateDate"]),
      heading: "NOTICE TO VACATE AND QUIT",
      body: [
        TO,
        "Under instructions from and on behalf of my client, {{clientName}}, the lawful owner/landlord of the premises described below, I serve upon you this notice:",
        "1. That you are in occupation of the premises: {{premises}}, as a tenant/occupant of my client.",
        "2. That the tenancy/occupation is terminated on the following grounds: {{grounds}}.",
        "3. That the present notice is issued under {{citation}} and any applicable State rent/tenancy law.",
        "4. You are hereby called upon to vacate and hand over peaceful, vacant possession of the said premises to my client on or before {{vacateDate}}, failing which my client shall be constrained to initiate eviction proceedings and claim mesne profits/damages at your risk as to costs.",
        CLOSE
      ]
    }
  };

  var LABELS = {
    advocateName: "advocate's name", advocateAddr: "advocate's address",
    clientName: "client's name", recipientName: "recipient's name",
    recipientAddr: "recipient's address", place: "place", date: "notice date",
    ourRef: "reference", chequeNo: "cheque number", chequeDate: "cheque date",
    amountFig: "amount (in figures)", amountWords: "amount (in words)",
    bankName: "drawee bank", returnMemoDate: "return-memo date", returnReason: "return reason",
    subjectMatter: "what the sum is for", grievance: "the grievance",
    citation: "the Act & section relied on", demandDays: "days to pay",
    premises: "the premises", grounds: "grounds for eviction", vacateDate: "date to vacate by"
  };

  // Merge party details into a template. Returns blocks (printable), the list of still-missing
  // required fields, and the citation (verified flag). Never emits a raw {{token}}.
  function renderNotice(templateId, fields) {
    var tpl = TEMPLATES[templateId];
    if (!tpl) return { error: "unknown template: " + String(templateId) };
    fields = fields || {};
    var missing = [];
    var reqSet = {};
    for (var i = 0; i < tpl.required.length; i++) reqSet[tpl.required[i]] = true;

    function val(name) {
      var v = fields[name];
      return v == null ? "" : String(v).trim();
    }
    function sub(line) {
      return line.replace(/\{\{(\w+)\}\}/g, function (_, name) {
        var v = val(name);
        if (v === "") {
          if (reqSet[name]) {
            if (missing.indexOf(name) < 0) missing.push(name);
            return "[ " + (LABELS[name] || name) + " ]"; // visible blank, never a live token
          }
          return "";
        }
        return v;
      });
    }

    var blocks = tpl.body.map(sub);
    var citation = tpl.citation.verified
      ? { text: tpl.citation.text, verified: true, note: tpl.citation.note }
      : { text: val("citation"), verified: false };

    return { label: tpl.label, heading: tpl.heading, blocks: blocks, missing: missing, citation: citation };
  }

  /* ---------- dispatch register (append-only; derived, never a stored total) ---------- */

  var STORE_VERSION = "lns-register-v1";
  var STATUSES = ["prepared", "dispatched", "delivered", "returned"];

  // Read raw localStorage text safely. A corrupt/odd file is refused, not silently emptied.
  function parseRegister(raw) {
    if (raw == null || raw === "") return { ok: true, entries: [] };
    var data;
    try { data = JSON.parse(raw); }
    catch (e) { return { ok: false, error: "the saved register could not be read (the stored data is corrupt). Nothing was changed." }; }
    if (!data || typeof data !== "object" || !Array.isArray(data.entries)) {
      return { ok: false, error: "the saved register has an unexpected shape. Nothing was changed." };
    }
    for (var i = 0; i < data.entries.length; i++) {
      var e = data.entries[i];
      if (!e || typeof e !== "object" || !e.id) {
        return { ok: false, error: "register entry " + (i + 1) + " is missing its id. Nothing was changed." };
      }
    }
    return { ok: true, entries: data.entries };
  }

  function serializeRegister(entries) {
    return JSON.stringify({ version: STORE_VERSION, entries: entries });
  }

  // Derive seq, superseded flags and status counts from the append-only list.
  // Order-independent: a correction gives the same active set whenever it was recorded.
  function deriveRegister(entries) {
    entries = entries || [];
    var supersededBy = {};
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].supersedes) supersededBy[entries[i].supersedes] = entries[i].id;
    }
    var rows = entries.map(function (e, idx) {
      return { entry: e, seq: idx + 1, superseded: !!supersededBy[e.id], supersededById: supersededBy[e.id] || null };
    });
    var active = rows.filter(function (r) { return !r.superseded; });
    var counts = { total: active.length, prepared: 0, dispatched: 0, delivered: 0, returned: 0 };
    active.forEach(function (r) {
      if (counts.hasOwnProperty(r.entry.status)) counts[r.entry.status]++;
    });
    return { rows: rows, active: active, counts: counts };
  }

  function csvCell(v) {
    v = v == null ? "" : String(v);
    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  function registerToCsv(entries) {
    var d = deriveRegister(entries);
    var head = ["seq", "recorded_at", "notice_type", "our_ref", "recipient", "mode", "tracking_no", "dispatch_date", "status", "pod_date", "remark", "superseded", "corrects"];
    var lines = [head.join(",")];
    d.rows.forEach(function (r) {
      var e = r.entry;
      lines.push([r.seq, e.recordedAt, e.noticeType, e.ourRef, e.recipientName, e.mode, e.trackingNo,
        e.dispatchDate, e.status, e.podDate, e.remark, r.superseded ? "yes" : "no", e.supersedes || ""]
        .map(csvCell).join(","));
    });
    return lines.join("\n") + "\n";
  }

  var api = {
    parseMoney: parseMoney, validGrouping: validGrouping, formatRupeesPlain: formatRupeesPlain,
    rupeesInWords: rupeesInWords, inWordsIndian: inWordsIndian,
    addDays: addDays, renderNotice: renderNotice, TEMPLATES: TEMPLATES, LABELS: LABELS,
    parseRegister: parseRegister, serializeRegister: serializeRegister, deriveRegister: deriveRegister,
    registerToCsv: registerToCsv, STATUSES: STATUSES, STORE_VERSION: STORE_VERSION
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.LNS = api;
})(typeof window !== "undefined" ? window : this);
