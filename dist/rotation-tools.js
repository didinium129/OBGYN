"use strict";

const rotationTools = (() => {
  const greeting = ["greeting", "Greeting", "select", ["Good morning", "Good afternoon", "Good evening"]];
  const asOf = ["asOf", "Date and time", "datetime-local"];
  const caseLabel = ["caseLabel", "Case label", "text", "e.g. Case A"];
  const location = ["location", "Location"];
  const notes = ["notes", "Additional notes", "textarea"];
  const assessment = ["assessment", "Assessment as reviewed", "textarea"];
  const plan = ["plan", "Plan as confirmed", "textarea"];
  const wardSections = ["Gyne ward", "Isolation", "OB ward", "Hallway", "Other"];
  const admissionGroups = ["Service", "Pay", "Consults", "Referrals"];
  const vitals = [
    ["bp", "BP", "text", "e.g. 110/70 mmHg"], ["cr", "CR"], ["rr", "RR"], ["temp", "Temperature"], ["o2", "SpO₂ and oxygen support"]
  ];

  const templates = {
    admissions: {
      name: "ER admissions & decking", description: "Summarize the shift by service, pay, consults, and referrals.",
      fields: [greeting, ["period", "Duty date or shift", "text", "e.g. Dec 4, PM"], notes],
      rows: { title: "Cases", entry: "Case", add: "Add case", fields: [
        ["category", "Category", "select", admissionGroups], caseLabel, ["deck", "Deck / endorsement"], assessment,
        ["disposition", "Disposition or next step", "textarea"]
      ] },
      message: (f, rows) => [
        `Respectfully sending the ER admissions summary${f.period ? " for " + f.period : ""}.`,
        ...grouped(rows, "category", admissionGroups, row =>
          [row.caseLabel, labeled("Deck", row.deck), labeled("Assessment", row.assessment), labeled("Disposition", row.disposition)].filter(Boolean).join("\n")),
        labeled("Additional notes", f.notes)
      ]
    },
    ctg: {
      name: "LR fetal tracing", description: "Record a reviewed CTG tracing in BVADC order.",
      fields: [greeting, asOf, caseLabel, ["baseline", "B · Baseline", "text", "bpm"],
        ["variability", "V · Variability"], ["accelerations", "A · Accelerations"], ["decelerations", "D · Decelerations"],
        ["contractions", "C · Contractions"], assessment, plan],
      message: f => [
        `Respectfully relaying the latest LR tracing${forCase(f)}${when(f)}.`,
        [["B", f.baseline], ["V", f.variability], ["A", f.accelerations], ["D", f.decelerations], ["C", f.contractions]]
          .filter(([, value]) => value).map(([label, value]) => label + " " + value).join("\n"),
        joined([["Assessment", f.assessment], ["Plan", f.plan]])
      ]
    },
    vitals: {
      name: "Ward vital signs", description: "Combine multiple cases by ward section.",
      fields: [greeting, asOf, notes],
      rows: { title: "Vital signs by case", entry: "Case", add: "Add case", fields: [
        ["area", "Ward section", "select", wardSections], caseLabel, ...vitals, ["ivf", "IVF or line status"], ["fhb", "FHB, if applicable"], notes
      ] },
      message: (f, rows) => [
        `Sending the latest ward vital signs${when(f)}.`,
        ...grouped(rows, "area", wardSections, row =>
          [row.caseLabel, joined([...vitalEntries(row), ["IVF", row.ivf], ["FHB", row.fhb], ["Notes", row.notes]])].filter(Boolean).join("\n")),
        labeled("Additional notes", f.notes)
      ]
    },
    "wheel-in": {
      name: "OR wheel-in / pre-op", description: "Draft pre-op vitals, transfer status, and verified confirmations.",
      fields: [greeting, asOf, caseLabel, ["procedure", "Planned procedure"], location, ...vitals,
        ["or", "OR confirmation"], ["anes", "Anesthesia confirmation"], ["resident", "Resident confirmation"],
        ["status", "Current transfer status", "textarea"]],
      message: f => [
        `Respectfully relaying the pre-op / wheel-in update${forCase(f)}${when(f)}.`,
        joined([["Procedure", f.procedure], ["Location", f.location], ...vitalEntries(f)]),
        joined([["OR", f.or], ["Anesthesia", f.anes], ["Resident", f.resident], ["Transfer status", f.status]])
      ]
    },
    postpartum: {
      name: "Postpartum ward update", description: "Combine postpartum rounds, handover, and pending ward tasks.",
      fields: [greeting, asOf, caseLabel, location, ["day", "Postpartum or post-op day"], ["delivery", "Delivery or procedure"],
        ...vitals, ["findings", "Symptoms and observed findings", "textarea"], ["pending", "Pending tasks / endorsements", "textarea"], plan],
      message: f => [
        `Respectfully sending the postpartum ward update${forCase(f)}${when(f)}.`,
        joined([["Location", f.location], ["Postpartum / post-op day", f.day], ["Delivery / procedure", f.delivery]]),
        joined(vitalEntries(f)),
        joined([["Findings", f.findings], ["Pending tasks", f.pending], ["Plan", f.plan]])
      ]
    },
    paperwork: {
      name: "MGH paperwork status", description: "Track OB sheets, CF3, CF4, medical certificate, and Rx.",
      fields: [greeting, asOf],
      rows: { title: "Paperwork by case", entry: "Case", add: "Add case", fields: [
        caseLabel, ...[["ob", "OB sheets"], ["cf3", "CF3"], ["cf4", "CF4"], ["cert", "Medical certificate"], ["rx", "Rx"]]
          .map(([name, label]) => [name, label, "select", ["", "✅ Complete / signed", "☑️ Incomplete / unsigned", "❌ Not done", "➖ Not needed"]]),
        notes
      ] },
      message: (f, rows) => [
        `Respectfully relaying the MGH paperwork status${when(f)}.`,
        ...rows.map(row => [row.caseLabel, joined([
          ["OB sheets", row.ob], ["CF3", row.cf3], ["CF4", row.cf4], ["Medical certificate", row.cert], ["Rx", row.rx], ["Notes", row.notes]
        ])].filter(Boolean).join("\n"))
      ]
    },
    referral: {
      name: "Referral / endorsement", description: "Organize an update for resident review or handover.",
      fields: [greeting, asOf, caseLabel, location, ["reason", "Reason for referral or endorsement"],
        ["background", "Pertinent background and findings", "textarea"], assessment, plan, ["request", "Request or action needed", "textarea"]],
      message: f => [
        `Respectfully referring / endorsing ${f.caseLabel || "this case"}${when(f)}.`,
        joined([["Location", f.location], ["Reason", f.reason], ["Background / findings", f.background]]),
        joined([["Assessment", f.assessment], ["Plan", f.plan], ["Request", f.request]])
      ]
    },
    nicu: {
      name: "NICU / OB update", description: "Draft the maternal, labor room, or transfer update for the NICU team.",
      fields: [greeting, asOf, caseLabel, location, ["maternal", "Pertinent maternal details", "textarea"],
        ["labor", "LR or delivery update", "textarea"], ["transfer", "Wheel-in or transfer status", "textarea"], ["request", "Requested support or follow-up", "textarea"]],
      message: f => [
        `Respectfully relaying the OB update for the NICU team${forCase(f)}${when(f)}.`,
        joined([["Location", f.location], ["Maternal details", f.maternal], ["LR / delivery", f.labor],
          ["Transfer status", f.transfer], ["Follow-up", f.request]])
      ]
    }
  };

  const guideNames = {
    general: "General guides", opd: "OPD", er: "ER", lr: "Labor room",
    wards: "Wards", "duty-overview": "Duty overview", "ward-roster": "Ward roster"
  };
  const drafts = new Map();
  let guideData;

  function labeled(label, value) {
    return value ? `${label}: ${value}` : "";
  }

  function joined(pairs) {
    return pairs.map(([label, value]) => labeled(label, value)).filter(Boolean).join("\n");
  }

  function vitalEntries(row) {
    return [["BP", row.bp], ["CR", row.cr], ["RR", row.rr], ["T", row.temp], ["SpO₂ / support", row.o2]];
  }

  function grouped(rows, key, categories, format) {
    return categories.flatMap(category => {
      const entries = rows.filter(row => row[key] === category).map(format).filter(Boolean);
      return entries.length ? [category.toUpperCase() + "\n" + entries.join("\n\n")] : [];
    });
  }

  function forCase(fields) {
    return fields.caseLabel ? " for " + fields.caseLabel : "";
  }

  function when(fields) {
    if (!fields.asOf) return "";
    const [date, time] = fields.asOf.split("T");
    return " as of " + formatDate(date, { dateStyle: "medium" }) + ", " + timeLabel(time);
  }

  function routePart(choices, fallback) {
    const choice = window.location.hash.split("/")[1];
    return Object.hasOwn(choices, choice) ? choice : fallback;
  }

  function tabLinks(items, active, route, className) {
    return `<nav class="${className}" aria-label="${route === "guides" ? "Guide sections" : "Text pass templates"}">${Object.entries(items).map(([id, label]) =>
      `<a href="#${route}/${id}"${id === active ? ' aria-current="page"' : ""}>${label}</a>`).join("")}</nav>`;
  }

  function guideView() {
    const active = routePart(guideNames, "general");
    return heading("Rotation guides", "Look up duty workflows, procedures, teaching activities, and reference rosters.") +
      `<section class="panel guide-library">
        <label class="guide-search">Search all guides<input id="guide-query" type="search" placeholder="e.g. tracing, decking, conference"></label>
        ${tabLinks(guideNames, active, "guides", "guide-tabs")}
        <div id="guide-content" aria-busy="true"><p class="empty">Loading guides…</p></div>
      </section>`;
  }

  function guideItem(entry) {
    const text = escapeText(entry.text);
    const link = /^https:\/\/(?:docs\.google\.com|obtemplates\.netlify\.app)(?:\/[^\s]*)?$/.test(entry.text);
    return `<li>${entry.label ? `<strong>${escapeText(entry.label)}</strong>` : ""}
      ${link ? `<a class="text-link" href="${text}" target="_blank" rel="noopener noreferrer">Open reference ${icon("external")}</a>` : `<p>${text}</p>`}</li>`;
  }

  function guideTable({ columns, rows }, title) {
    const roster = columns[0] === "Team";
    return `<div class="guide-table${roster ? " roster-table" : ""}" tabindex="0" role="region" aria-label="${escapeText(title)}">
      <table><thead><tr>${columns.map(column => `<th scope="col">${escapeText(column)}</th>`).join("")}</tr></thead>
      <tbody>${rows.map(row => `<tr>${row.map((value, index) => index === 0
        ? `<th scope="row">${escapeText(value)}</th>` : `<td>${escapeText(value)}</td>`).join("")}</tr>`).join("")}</tbody></table>
      </div>`;
  }

  function mountGuides(root) {
    const active = routePart(guideNames, "general");
    const query = root.querySelector("#guide-query");
    const content = root.querySelector("#guide-content");
    const selectedSection = Number(window.location.hash.split("/")[2] || 0);
    guideData ??= fetch("assets/rotation-guides.json").then(response => {
      if (!response.ok) throw new Error("Guides unavailable");
      return response.json();
    }).catch(() => {
      guideData = undefined;
      return null;
    });

    guideData.then(guides => {
      if (!content.isConnected) return;
      content.removeAttribute("aria-busy");
      if (!guides) {
        query.disabled = true;
        content.innerHTML = '<p class="empty">The guide library is available on the private rotation site.</p>';
        return;
      }
      const guide = guides.find(item => item.id === active);
      const showGuide = () => {
        content.innerHTML = `<header class="guide-intro"><h2>${escapeText(guide.title)}</h2><p>${escapeText(guide.description)}</p></header>
          <div class="guide-sections">${guide.sections.map((section, index) => `<details id="guide-section-${index}"${index === selectedSection ? " open" : ""}>
            <summary>${escapeText(section.title)}${icon("chevron-down")}</summary>
            ${section.items.length ? `<ul class="guide-items">${section.items.map(guideItem).join("")}</ul>` : ""}
            ${section.table ? guideTable(section.table, section.title) : ""}
            ${section.forms?.length ? `<div class="reference-links">${section.forms.map(id =>
              `<a class="text-link" href="#text-pass/${id}">Draft ${templates[id].name.toLowerCase()} ${icon("arrow")}</a>`).join("")}</div>` : ""}
          </details>`).join("")}</div>`;
        fillIcons(content);
      };
      const search = () => {
        const term = query.value.trim().toLocaleLowerCase();
        if (!term) {
          showGuide();
          return;
        }
        const matches = guides.flatMap(document => document.sections.flatMap((section, index) => {
          const text = section.items.flatMap(entry => [entry.label, entry.text]).concat(
            section.table ? [...section.table.columns, ...section.table.rows.flat()] : []
          );
          const match = text.find(value => value?.toLocaleLowerCase().includes(term));
          if (!match && ![document.title, section.title].some(title => title.toLocaleLowerCase().includes(term))) return [];
          return [`<li><a class="text-link" href="#guides/${document.id}/${index}">${escapeText(section.title)} ${icon("arrow")}</a>
            <p>${escapeText(document.title)}${match ? " · " + escapeText(match.slice(0, 160)) : ""}</p></li>`];
        }));
        content.innerHTML = `<p class="search-count" role="status">${matches.length} matching section${matches.length === 1 ? "" : "s"}</p>
          <ul class="guide-items search-results">${matches.join("")}</ul>`;
        fillIcons(content);
      };
      query.addEventListener("input", search);
      content.addEventListener("click", event => {
        const link = event.target.closest('a[href^="#guides/"]');
        if (link?.hash === window.location.hash) {
          query.value = "";
          showGuide();
          content.querySelector(`#guide-section-${selectedSection}`)?.scrollIntoView?.({ block: "nearest" });
        }
      });
      showGuide();
      if (selectedSection) content.querySelector(`#guide-section-${selectedSection}`)?.scrollIntoView?.({ block: "nearest" });
    });
  }

  function fieldMarkup([name, label, kind = "text", options], values) {
    const value = values[name] ?? (kind === "select" ? options[0] : "");
    let control;
    if (kind === "select") {
      control = `<select name="${name}">${options.map(option =>
        `<option value="${escapeText(option)}"${option === value ? " selected" : ""}>${escapeText(option || "Choose status")}</option>`).join("")}</select>`;
    } else if (kind === "textarea") {
      control = `<textarea name="${name}" rows="3" maxlength="1800">${escapeText(value)}</textarea>`;
    } else {
      control = `<input type="${kind}" name="${name}" value="${escapeText(value)}" maxlength="200"${options ? ` placeholder="${escapeText(options)}"` : ""}>`;
    }
    return `<label${kind === "textarea" ? ' class="wide-field"' : ""}>${label}${control}</label>`;
  }

  function fieldValues(root) {
    return Object.fromEntries([...root.querySelectorAll("[name]")].map(element => [element.name, element.value.trim()]));
  }

  function rowMarkup(group, values, index, allowRemove) {
    return `<fieldset class="pass-row" data-pass-row>
      <legend>${group.entry} ${index + 1}</legend>
      <div class="pass-fields">${group.fields.map(field => fieldMarkup(field, values)).join("")}</div>
      ${allowRemove ? `<button class="plain-button remove-case" type="button" data-remove-case aria-label="Remove ${group.entry.toLowerCase()} ${index + 1}">Remove</button>` : ""}
      </fieldset>`;
  }

  function textPassView() {
    const id = routePart(templates, "admissions");
    const template = templates[id];
    const draft = drafts.get(id) || { fields: {}, rows: [{}], output: "" };
    return heading("Text pass", "Draft rotation updates in the format your team uses.") +
      `<div class="pass-layout">
        <aside class="panel pass-picker">${tabLinks(Object.fromEntries(Object.entries(templates).map(([key, entry]) => [key, entry.name])), id, "text-pass", "pass-tabs")}</aside>
        <section class="panel pass-panel">
          <div class="panel-heading"><div><h2>${template.name}</h2><p>${template.description}</p></div></div>
          <p class="pass-notice">Use case labels and keep patient identifiers in approved hospital systems. Review drafts before sharing.</p>
          <form id="text-pass-form" autocomplete="off">
            <div class="pass-fields" data-pass-fields>${template.fields.map(field => fieldMarkup(field, draft.fields)).join("")}</div>
            ${template.rows ? `<div class="pass-row-heading"><h3>${template.rows.title}</h3>
              <button class="plain-button" type="button" data-add-case>${icon("plus")}${template.rows.add}</button></div>
              <div class="pass-rows">${draft.rows.map((row, index) => rowMarkup(template.rows, row, index, draft.rows.length > 1)).join("")}</div>` : ""}
            <div class="pass-actions"><button class="button button-primary" type="submit">Generate text pass</button>
              <button class="plain-button" type="button" data-clear-pass>Clear draft</button></div>
            <p class="pass-feedback" id="pass-feedback" role="status"></p>
          </form>
          <section class="pass-result" ${draft.output ? "" : "hidden"}>
            <div class="panel-heading"><h3><label for="pass-output">Generated draft</label></h3>
              <button class="plain-button" type="button" data-copy-pass>Copy text</button></div>
            <textarea id="pass-output" rows="9" spellcheck="false">${escapeText(draft.output)}</textarea>
          </section>
        </section>
      </div>`;
  }

  function mountTextPass(root) {
    const id = routePart(templates, "admissions");
    const template = templates[id];
    const form = root.querySelector("#text-pass-form");
    const rowList = form.querySelector(".pass-rows");
    const output = root.querySelector("#pass-output");
    const result = root.querySelector(".pass-result");
    const status = form.querySelector("#pass-feedback");
    const capture = () => {
      const draft = {
        fields: fieldValues(form.querySelector("[data-pass-fields]")),
        rows: [...form.querySelectorAll("[data-pass-row]")].map(fieldValues),
        output: output.value
      };
      drafts.set(id, draft);
      return draft;
    };
    const showRows = rows => {
      rowList.innerHTML = rows.map((row, index) => rowMarkup(template.rows, row, index, rows.length > 1)).join("");
      capture();
    };

    form.addEventListener("input", capture);
    output.addEventListener("input", capture);
    form.addEventListener("submit", event => {
      event.preventDefault();
      const { fields, rows } = capture();
      const hasContent = (values, definitions) => definitions.some(([name, , kind]) => kind !== "select" && values[name]);
      const meaningfulRows = rows.filter(row =>
        Object.entries(row).some(([name, value]) => !["category", "area"].includes(name) && value)
      );
      if (!hasContent(fields, template.fields.filter(([name]) => name !== "asOf")) && !meaningfulRows.length) {
        status.textContent = "Enter the details you want to include first.";
        return;
      }
      output.value = [fields.greeting + ", docs!", ...template.message(fields, meaningfulRows), "Thank you, docs!"].filter(Boolean).join("\n\n");
      result.hidden = false;
      capture();
      status.textContent = "Draft generated.";
      output.focus();
    });

    form.querySelector("[data-add-case]")?.addEventListener("click", () => {
      showRows([...capture().rows, {}]);
      rowList.lastElementChild.querySelector("input, select").focus();
    });
    rowList?.addEventListener("click", event => {
      const button = event.target.closest("[data-remove-case]");
      if (!button) return;
      const index = [...rowList.children].indexOf(button.closest("[data-pass-row]"));
      showRows(capture().rows.filter((_, position) => position !== index));
      form.querySelector("[data-add-case]").focus();
    });
    form.querySelector("[data-clear-pass]").addEventListener("click", () => {
      form.reset();
      output.value = "";
      result.hidden = true;
      drafts.delete(id);
      root.innerHTML = textPassView();
      mountTextPass(root);
      fillIcons(root);
      root.querySelector("#text-pass-form select").focus();
    });
    root.querySelector("[data-copy-pass]").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(output.value);
        status.textContent = "Copied to clipboard.";
      } catch {
        output.focus();
        output.select();
        status.textContent = "Draft selected. Use your device’s Copy command.";
      }
    });
  }

  return { guideView, mountGuides, textPassView, mountTextPass };
})();
