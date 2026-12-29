/* Legal Notice & Demand Letter Studio — DOM wiring. No network. Logic is in core.js (window.LNS). */
(function () {
  "use strict";
  var L = window.LNS;
  var $ = function (id) { return document.getElementById(id); };

  function todayISO() {
    var d = new Date();
    function p(n) { return n < 10 ? "0" + n : "" + n; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  /* ---------- tabs ---------- */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
  function selectTab(id) {
    tabs.forEach(function (t) {
      var on = t.id === "tab-" + id;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
      $("panel-" + id).hidden = !on;
    });
    if (id === "register") renderRegister();
  }
  tabs.forEach(function (t) {
    t.addEventListener("click", function () { selectTab(t.getAttribute("data-tab")); });
  });

  /* ---------- compose ---------- */
  var COMMON = ["advocateName", "advocateAddr", "clientName", "recipientName", "recipientAddr", "place", "date", "ourRef"];
  var CASE = ["chequeNo", "chequeDate", "bankName", "returnMemoDate", "returnReason", "amount",
    "subjectMatter", "grievance", "demandDays", "premises", "grounds", "vacateDate", "citation"];
  var tplSel = $("tpl");
  var amountErr = $("amount-err");

  function currentTpl() { return tplSel.value; }

  // Show only the field groups that belong to the selected template.
  function applyVisibility() {
    var id = currentTpl();
    var groups = document.querySelectorAll("[data-tpl]");
    for (var i = 0; i < groups.length; i++) {
      var list = groups[i].getAttribute("data-tpl").split(/\s+/);
      groups[i].hidden = list.indexOf(id) < 0;
    }
  }

  // Read the amount input; returns {fig, words} or {} and shows a parse error.
  function readAmount() {
    var raw = $("amount").value;
    if (String(raw).trim() === "") { amountErr.textContent = ""; return {}; }
    var r = L.parseMoney(raw);
    if (!r.ok) { amountErr.textContent = r.error; return {}; }
    amountErr.textContent = "";
    return { fig: "Rs. " + L.formatRupeesPlain(r.paise) + "/-", words: L.rupeesInWords(r.paise) };
  }

  function collectFields() {
    var f = {};
    COMMON.concat(CASE).forEach(function (k) { var el = $(k); if (el) f[k] = el.value; });
    var amt = readAmount();
    f.amountFig = amt.fig || "";
    f.amountWords = amt.words || "";
    return f;
  }

  function renderNoticeSheet(r) {
    var sheet = $("notice-sheet");
    clear(sheet);
    var h = document.createElement("h3");
    h.className = "notice-heading";
    h.textContent = r.heading;
    sheet.appendChild(h);
    r.blocks.forEach(function (b) {
      var p = document.createElement("p");
      p.className = "np";
      p.textContent = b;
      sheet.appendChild(p);
    });
  }

  function renderCitation(r) {
    var badge = $("cite-badge");
    clear(badge);
    badge.className = "badge " + (r.citation.verified ? "ok" : "warn");
    if (r.citation.verified) {
      badge.textContent = "Citation pre-verified: " + r.citation.text + ". " + r.citation.note;
    } else if (r.citation.text) {
      badge.textContent = "Citation (yours, unverified): “" + r.citation.text + "”. Verify it is current before serving.";
    } else {
      badge.textContent = "No citation entered. Enter the Act & section you rely on — the tool will not supply one.";
    }
  }

  function renderStatus(r) {
    var line = $("status-line");
    clear(line);
    var ok = r.missing.length === 0;
    line.className = "statusline " + (ok ? "ok" : "bad");
    if (ok) {
      line.textContent = "Ready to review. Check every citation and date before serving.";
    } else {
      var labels = r.missing.map(function (m) { return L.LABELS[m] || m; });
      line.textContent = "Fill " + r.missing.length + " more field" + (r.missing.length > 1 ? "s" : "") +
        " before printing or recording: " + labels.join(", ") + ".";
    }
    $("print").disabled = !ok;
    $("addreg").disabled = !ok;
  }

  // Section 138 dispatch-window caution, computed from the return-memo date.
  function renderClock() {
    var box = $("s138-clock");
    if (currentTpl() !== "s138") { box.hidden = true; return; }
    var memo = $("returnMemoDate").value;
    var by = L.addDays(memo, 30);
    clear(box);
    if (!by) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    var today = todayISO();
    var strong = document.createElement("strong");
    strong.textContent = "Dispatch by " + by + " ";
    box.appendChild(strong);
    var span = document.createElement("span");
    span.textContent = "(return-memo date + 30 days, NI Act proviso). The drawer then has 15 days from receipt to pay.";
    box.appendChild(span);
    if (by < today) {
      box.className = "note clock bad";
      var warn = document.createElement("div");
      warn.className = "clock-warn";
      warn.textContent = "The 30-day window from the return memo appears to have closed — this notice may be time-barred. Check the case clock before serving.";
      box.appendChild(warn);
    } else {
      box.className = "note clock";
    }
  }

  function update() {
    var r = L.renderNotice(currentTpl(), collectFields());
    renderNoticeSheet(r);
    renderCitation(r);
    renderStatus(r);
    renderClock();
    lastRender = r;
  }
  var lastRender = null;

  // Clear case-specific fields when the notice type changes (a value must not outlive its context).
  tplSel.addEventListener("change", function () {
    CASE.forEach(function (k) { var el = $(k); if (el) el.value = (k === "demandDays") ? "15" : ""; });
    amountErr.textContent = "";
    applyVisibility();
    update();
  });

  COMMON.concat(CASE).forEach(function (k) {
    var el = $(k);
    if (el) el.addEventListener("input", update);
  });

  $("print").addEventListener("click", function () { if (!$("print").disabled) window.print(); });
  $("reset").addEventListener("click", function () {
    COMMON.concat(CASE).forEach(function (k) { var el = $(k); if (el) el.value = ""; });
    $("demandDays").value = "15";
    $("date").value = todayISO();
    amountErr.textContent = "";
    update();
  });

  /* ---------- register (append-only, localStorage) ---------- */
  var KEY = "omsme-lns-register";
  var regOk = true, entries = [];

  function loadRegister() {
    var raw = null;
    try { raw = window.localStorage.getItem(KEY); } catch (e) { raw = null; }
    var r = L.parseRegister(raw);
    regOk = r.ok;
    entries = r.ok ? r.entries : [];
    var err = $("reg-error");
    if (r.ok) { err.hidden = true; }
    else { err.hidden = false; clear(err); err.textContent = r.error; }
    $("reg-save").disabled = !r.ok;
  }
  function saveRegister() {
    try { window.localStorage.setItem(KEY, L.serializeRegister(entries)); return true; }
    catch (e) { var err = $("reg-error"); err.hidden = false; err.textContent = "Could not save: " + e.message; return false; }
  }
  function newId() { return "e" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  var correctingId = null;

  function renderCounts() {
    var d = L.deriveRegister(entries);
    var box = $("reg-counts");
    clear(box);
    [["Active", d.counts.total], ["Prepared", d.counts.prepared], ["Dispatched", d.counts.dispatched],
      ["Delivered", d.counts.delivered], ["Returned", d.counts.returned]].forEach(function (c) {
      var chip = document.createElement("div");
      chip.className = "chip";
      var k = document.createElement("span"); k.className = "chip-k"; k.textContent = c[0];
      var v = document.createElement("span"); v.className = "chip-v"; v.textContent = c[1];
      chip.appendChild(v); chip.appendChild(k);
      box.appendChild(chip);
    });
  }

  function renderList() {
    var d = L.deriveRegister(entries);
    var list = $("reg-list");
    clear(list);
    if (d.rows.length === 0) {
      var empty = document.createElement("p");
      empty.className = "regintro";
      empty.textContent = "No dispatches recorded yet. Compose a notice and use “Add to register”, or record an entry above.";
      list.appendChild(empty);
      return;
    }
    d.rows.slice().reverse().forEach(function (row) {
      var e = row.entry;
      var card = document.createElement("div");
      card.className = "regcard" + (row.superseded ? " superseded" : "");

      var head = document.createElement("div");
      head.className = "regcard-head";
      var seq = document.createElement("span"); seq.className = "regseq"; seq.textContent = "#" + row.seq;
      var st = document.createElement("span"); st.className = "statusbadge s-" + e.status; st.textContent = e.status;
      head.appendChild(seq); head.appendChild(st);
      if (row.superseded) {
        var sup = document.createElement("span");
        sup.className = "supnote";
        sup.textContent = "superseded";
        head.appendChild(sup);
      }
      card.appendChild(head);

      function line(k, v) {
        if (!v) return;
        var dl = document.createElement("div"); dl.className = "regline";
        var kk = document.createElement("span"); kk.className = "rk"; kk.textContent = k;
        var vv = document.createElement("span"); vv.className = "rv"; vv.textContent = v;
        dl.appendChild(kk); dl.appendChild(vv); card.appendChild(dl);
      }
      line("Type", e.noticeType);
      line("Ref", e.ourRef);
      line("Recipient", e.recipientName);
      line("Address", e.recipientAddr);
      line("Mode", e.mode);
      line("Tracking", e.trackingNo);
      line("Dispatched", e.dispatchDate);
      line("Proof of delivery", e.podDate);
      line("Remark", e.remark);
      line("Recorded", (e.recordedAt || "").replace("T", " ").replace(/\..*$/, " UTC"));

      if (!row.superseded) {
        var btn = document.createElement("button");
        btn.type = "button"; btn.className = "btn ghost small";
        btn.textContent = "Correct / update";
        btn.addEventListener("click", function () { startCorrection(e); });
        card.appendChild(btn);
      }
      list.appendChild(card);
    });
  }

  function renderRegister() { renderCounts(); renderList(); }

  function startCorrection(e) {
    correctingId = e.id;
    setSel("r-type", e.noticeType); $("r-ref").value = e.ourRef || "";
    $("r-recipient").value = e.recipientName || ""; $("r-recipient-addr").value = e.recipientAddr || "";
    setSel("r-mode", e.mode); setSel("r-status", e.status);
    $("r-tracking").value = e.trackingNo || ""; $("r-dispatch").value = e.dispatchDate || "";
    $("r-pod").value = e.podDate || ""; $("r-remark").value = e.remark || "";
    var c = $("correcting"); c.hidden = false; clear(c);
    c.textContent = "Recording a correction that supersedes the earlier entry. Save to replace it in the active register.";
    $("reg-cancel").hidden = false;
    $("reg-form-title").scrollIntoView({ block: "start" });
  }
  function setSel(id, v) {
    var sel = $(id);
    for (var i = 0; i < sel.options.length; i++) { if (sel.options[i].value === v) { sel.selectedIndex = i; return; } }
    sel.selectedIndex = 0;
  }
  function endCorrection() {
    correctingId = null; $("correcting").hidden = true; $("reg-cancel").hidden = true;
  }

  function recordEntry() {
    if (!regOk) return;
    var e = {
      id: newId(), recordedAt: new Date().toISOString(),
      noticeType: $("r-type").value, ourRef: $("r-ref").value.trim(),
      recipientName: $("r-recipient").value.trim(), recipientAddr: $("r-recipient-addr").value.trim(),
      mode: $("r-mode").value, status: $("r-status").value,
      trackingNo: $("r-tracking").value.trim(), dispatchDate: $("r-dispatch").value,
      podDate: $("r-pod").value, remark: $("r-remark").value.trim(),
      supersedes: correctingId || null
    };
    entries = entries.concat([e]);
    if (!saveRegister()) { entries = entries.slice(0, -1); return; }
    endCorrection();
    ["r-ref", "r-recipient", "r-recipient-addr", "r-tracking", "r-remark"].forEach(function (id) { $(id).value = ""; });
    $("r-dispatch").value = ""; $("r-pod").value = "";
    renderRegister();
  }
  $("reg-save").addEventListener("click", recordEntry);
  $("reg-cancel").addEventListener("click", endCorrection);

  $("addreg").addEventListener("click", function () {
    if ($("addreg").disabled || !lastRender || lastRender.missing.length) return;
    loadRegister();
    if (!regOk) { selectTab("register"); return; }
    var typeLabel = L.TEMPLATES[currentTpl()].label;
    entries = entries.concat([{
      id: newId(), recordedAt: new Date().toISOString(), noticeType: typeLabel,
      ourRef: $("ourRef").value.trim(), recipientName: $("recipientName").value.trim(),
      recipientAddr: $("recipientAddr").value.trim(), mode: "Speed Post", status: "prepared",
      trackingNo: "", dispatchDate: "", podDate: "", remark: "Notice prepared", supersedes: null
    }]);
    if (!saveRegister()) { entries = entries.slice(0, -1); return; }
    selectTab("register");
  });

  $("reg-export").addEventListener("click", function () {
    var csv = L.registerToCsv(entries);
    var blob = new Blob([csv], { type: "text/csv" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = "dispatch-register.csv";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 0);
  });

  /* ---------- init ---------- */
  $("date").value = todayISO();
  applyVisibility();
  update();
  loadRegister();
})();
