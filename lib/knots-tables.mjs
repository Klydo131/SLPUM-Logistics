// Made by tools/knots.mjs from Open Knots 003ee01d32fa8f9f5a339c0d3d7ece9ca5752639 (MIT). Do not edit it here.

// web/table.mjs
var MAX_ROWS = 5e3;
var MAX_COLUMNS = 50;
var MAX_CELL = 32e3;
function cellValue(raw) {
  if (raw === null || raw === void 0) return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  const s = String(raw).trim();
  if (s === "") return null;
  if (/^'[=+\-@]/.test(s)) return s.slice(1);
  if (/^-?(0|[1-9]\d*|[1-9]\d{0,2}(,\d{3})+)(\.\d+)?$/.test(s) && s.replace(/\D/g, "").length <= 15) return Number(s.replaceAll(",", ""));
  return s;
}
var cut = (value, max) => value.slice(0, max).replace(/[\uD800-\uDBFF]$/, "");
function uniqueName(wanted, taken, fallback, max = 255) {
  const base = cut(String(wanted ?? "").replace(/\s+/g, " ").trim(), max) || fallback;
  const used = new Set(taken.map((name2) => name2.toLowerCase()));
  let name = base;
  for (let n = 2; used.has(name.toLowerCase()); n++) name = cut(base, max - String(n).length - 1) + " " + n;
  return name;
}
function headingRow(grid) {
  const lines = grid.slice(0, 20).map((line) => line.map(cellValue).filter((value) => value !== null)), filled = lines.map((line) => line.length), at = filled.findIndex((n) => n > 1);
  return at > 0 && lines[at].every((value) => typeof value === "string") && filled[at + 1] > 1 && filled[at] >= Math.max(...filled) / 2 ? at : 0;
}
function makeTable(name, grid, exact = false) {
  const kept = exact ? grid : grid.filter((line) => line.some((value) => cellValue(value) !== null)), lines = kept.map((line) => line.map(cellValue));
  if (!lines.length) throw new Error("There is no data in that table.");
  const width = lines.reduce((most, line) => Math.max(most, line.findLastIndex((value) => value !== null) + 1), 0);
  if (width > MAX_COLUMNS) throw new Error("A table can have up to " + MAX_COLUMNS + " columns.");
  if (lines.length - 1 > MAX_ROWS) throw new Error("A table can have up to " + MAX_ROWS + " rows.");
  if (lines.some((line) => line.some((value) => String(value ?? "").length > MAX_CELL))) throw new Error("One cell holds too much text.");
  const columns = [];
  for (let i = 0; i < width; i++) columns.push(uniqueName(kept[0][i], columns, "Column " + (i + 1)));
  return { name, columns, rows: lines.slice(1).map((line) => columns.map((_, i) => line[i] ?? null)) };
}
function parseDelimited(input) {
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const first = text.replace(/(^|[\t\n,;])"(?:[^"]|"")*"/g, "$1").split("\n", 1)[0];
  const mark = first.includes("	") ? "	" : first.split(";").length > first.split(",").length ? ";" : ",";
  const grouped = text.split("\n").filter((line) => line.includes(","));
  if (mark === "," && grouped.length && grouped.every((line) => typeof cellValue(line) === "number")) return text.split("\n").map((line) => [line]);
  const grid = [[]];
  let cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === mark || c === "\n") {
      grid.at(-1).push(cell);
      cell = "";
      if (c === "\n") grid.push([]);
    } else cell += c;
  }
  if (quoted) throw new Error("A quoted cell is never closed. Check the quotation marks.");
  grid.at(-1).push(cell);
  return grid;
}

// web/model.mjs
var METRICS = Object.freeze({
  baptism: ["Baptism accessions", "Membership additions by baptism, with former-member baptisms recorded separately."],
  former_member_baptism: ["Former-member baptisms", "Previously removed Adventist members received back into membership by baptism."],
  profession_of_faith: ["Professions of faith", "Distinct accessions by profession of faith."],
  membership_removed: ["Membership removals", "A pilot measure for recorded membership removals. Official reports use distinct loss categories."],
  transfer_in: ["Transfers in", "Recorded incoming membership transfers."],
  transfer_out: ["Transfers out", "Recorded outgoing membership transfers."],
  death: ["Deaths", "Recorded membership losses due to death."]
});

// web/slides.mjs
var themes = {
  Aurora: ["#14252f", "#23495a", "#9bd6cb", "#79addf", "#f3f5f3"],
  Ember: ["#33201c", "#6b3727", "#f0c98a", "#ea9270", "#fbf4ea"],
  Iris: ["#22263b", "#3d4870", "#d3d6f2", "#96aee6", "#f6f6fb"],
  Paper: ["#fbfaf7", "#f1e8da", "#1f6b57", "#2a5db0", "#1c1b1a"]
};

// web/history.mjs
var thing = (label, meaning) => ({ label, kind: "level", things: true, meaning });
var MEASURES = {
  membership: { label: "Membership", kind: "level", meaning: "Members on the books at the end of the period." },
  ...Object.fromEntries(Object.entries(METRICS).map(([key, [label, meaning]]) => [key, { label, kind: "flow", meaning }])),
  baptism: { label: "Baptisms", kind: "flow", meaning: METRICS.baptism[1] },
  dropped: { label: "Dropped", kind: "flow", meaning: "Members removed by church action or at their own request." },
  missing: { label: "Missing", kind: "flow", meaning: "Members recorded as missing." },
  adjustment_added: { label: "Adjustments added", kind: "flow", meaning: "Members put back on the books when records were corrected. They did not join in this period." },
  adjustment_subtracted: { label: "Adjustments subtracted", kind: "flow", meaning: "Members taken off the books when records were corrected. They may have left long before." },
  church_attendance: { label: "Church attendance", kind: "level", mean: true, meaning: "Average attendance at church in the period." },
  sabbath_school_attendance: { label: "Sabbath School attendance", kind: "level", mean: true, meaning: "Average attendance at Sabbath School in the period." },
  churches: { label: "Churches", kind: "level", things: true, meaning: "Organized churches at the end of the period." },
  companies: { label: "Companies", kind: "level", things: true, meaning: "Companies at the end of the period." },
  // What unions and missions ask their fields for. The names follow the public forms of a Philippine union.
  acms: { label: "Names in ACMS", kind: "level", meaning: "Members whose names are entered in the Adventist Church Management System." },
  baptism_reclaimed: { label: "Baptisms (reclaimed)", kind: "flow", meaning: "As the union\u2019s form names it. It is kept apart from baptisms, because the form does not say whether it holds both." },
  youth_attendance: { label: "Youth attendance", kind: "level", mean: true, meaning: "Average attendance at the youth service in the period." },
  visitors: { label: "Visitors", kind: "flow", meaning: "People who came for the first time in the period." },
  tithe_returners: { label: "Members returning tithe", kind: "level", meaning: "Members who returned tithe in the period." },
  offering_givers: { label: "Members giving offerings", kind: "level", meaning: "Members who gave offerings in the period." },
  tithes: { label: "Tithes", kind: "flow", things: true, money: true, meaning: "Tithe received in the period." },
  offerings: { label: "Offerings", kind: "flow", things: true, money: true, meaning: "Offerings received in the period." },
  population: { label: "Population", kind: "level", meaning: "People who live in the territory." },
  care_groups: thing("Care groups", "Care groups that meet."),
  compliant_churches: thing("Compliant churches", "Churches that meet the union\u2019s stewardship standard."),
  elementary_schools: thing("Elementary schools", "Elementary schools."),
  academies: thing("Academies", "Secondary schools."),
  colleges: thing("Colleges and universities", "Colleges and universities."),
  hospitals: thing("Hospitals", "Hospitals."),
  ordained_pastors: thing("Ordained pastors", "Ordained pastors."),
  licensed_ministers: thing("Licensed ministers", "Licensed ministers."),
  regular_interns: thing("Regular ministerial interns", "Ministerial interns who are regular workers."),
  interns: thing("Ministerial interns", "Ministerial interns who are not regular workers."),
  district_pastors: thing("District pastors", "Pastors of a district, ordained or not."),
  directors: thing("Department directors", "Department directors, associates and assistants."),
  support_staff: thing("Support staff", "Office staff such as accountants and auditors."),
  elementary_teachers: thing("Elementary teachers", "Teachers in elementary schools."),
  secondary_teachers: thing("Secondary teachers", "Teachers in secondary schools."),
  college_professors: thing("College professors", "Teachers in colleges and universities."),
  chaplains: thing("School pastors and chaplains", "Pastors and chaplains in schools."),
  elementary_enrolments: { label: "Elementary enrolments", kind: "level", meaning: "Pupils in elementary schools." },
  secondary_enrolments: { label: "Secondary enrolments", kind: "level", meaning: "Students in secondary schools." },
  college_enrolments: { label: "College enrolments", kind: "level", meaning: "Students in colleges and universities." }
};
var MONTH = 140;
var YEAR = 12 * MONTH;
var MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
var STEPS = { year: 12, quarter: 3, month: 1, week: 12 / 52, day: 12 / 364 };
var NAMES = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
var number = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });

// web/depth.mjs
var RAD = Math.PI / 180;

// web/road.mjs
var path = (points) => points.map((p, i) => [i ? "L" : "M", ...p]);
var ring = (x, y, r, k = r * 0.5523) => [["M", x + r, y], ["C", x + r, y + k, x + k, y + r, x, y + r], ["C", x - k, y + r, x - r, y + k, x - r, y], ["C", x - r, y - k, x - k, y - r, x, y - r], ["C", x + k, y - r, x + r, y - k, x + r, y], ["Z"]];
var poly = (...p) => [...path(p), ["Z"]];
var MADE = {
  walker: [["main", [...ring(0.04, -0.86, 0.13), ["M", -0.1, -0.68], ["C", 0.02, -0.74, 0.14, -0.7, 0.16, -0.6], ["L", 0.32, -0.46], ["L", 0.26, -0.38], ["L", 0.12, -0.46], ["L", 0.1, -0.34], ["L", 0.24, -0.2], ["L", 0.27, 0], ["L", 0.15, 0], ["L", 0.12, -0.15], ["L", -0.02, -0.27], ["L", -0.14, 0], ["L", -0.27, 0], ["L", -0.11, -0.36], ["L", -0.08, -0.52], ["L", -0.18, -0.34], ["L", -0.27, -0.38], ["Z"]]]],
  boat: [["main", [["M", -0.5, -0.26], ["L", 0.5, -0.26], ["C", 0.42, -0.08, 0.32, 0, 0.22, 0], ["L", -0.26, 0], ["C", -0.38, 0, -0.46, -0.12, -0.5, -0.26], ["Z"]]], ["part", [...poly([0.04, -0.32], [0.04, -1], [0.42, -0.32]), ...poly([-0.03, -0.32], [-0.03, -0.84], [-0.32, -0.32])]]],
  bus: [["main", [["M", -0.5, -0.14], ["L", -0.5, -0.62], ["C", -0.5, -0.7, -0.46, -0.74, -0.4, -0.74], ["L", 0.26, -0.74], ["C", 0.36, -0.74, 0.4, -0.66, 0.42, -0.48], ["C", 0.48, -0.46, 0.5, -0.42, 0.5, -0.36], ["L", 0.5, -0.14], ["Z"], ...ring(-0.27, -0.12, 0.12), ...ring(0.28, -0.12, 0.12)]], ["ground", [...poly([-0.42, -0.64], [-0.42, -0.44], [-0.24, -0.44], [-0.24, -0.64]), ...poly([-0.18, -0.64], [-0.18, -0.44], [0, -0.44], [0, -0.64]), ...poly([0.06, -0.64], [0.06, -0.44], [0.33, -0.44], [0.28, -0.64]), ...ring(-0.27, -0.12, 0.05), ...ring(0.28, -0.12, 0.05)]]],
  bird: [["main", [["M", -0.5, -0.34], ["C", -0.34, -0.3, -0.24, -0.32, -0.14, -0.42], ["C", -0.24, -0.62, -0.24, -0.84, -0.12, -1], ["C", 0.02, -0.86, 0.12, -0.74, 0.18, -0.58], ["C", 0.26, -0.68, 0.36, -0.68, 0.4, -0.58], ["L", 0.52, -0.52], ["L", 0.4, -0.48], ["C", 0.36, -0.26, 0.14, -0.12, -0.1, -0.18], ["C", -0.24, -0.2, -0.38, -0.24, -0.5, -0.34], ["Z"]]]],
  dot: [["main", ring(0, -0.4, 0.4)]]
};

// web/project.mjs
var LOOKS = {
  Palm: ["#16382f", "#efcd86", "#eba27c", "#f6f3ea"],
  Marigold: ["#f7dfa9", "#8a3512", "#23528f", "#2a2014"],
  Lagoon: ["#e2eeee", "#a5401f", "#12616b", "#12292d"],
  Dawn: ["#faf5ec", "#1f4e8f", "#c2532f", "#1c1b1a"],
  ...Object.fromEntries(Object.entries(themes).map(([name, [bg, , ...rest]]) => [name, [bg, ...rest]]))
};
var MEMBERSHIP = {
  opening: ["Opening", "Opening membership"],
  baptism: ["Baptisms", "Baptisms", 1],
  former: ["Former members baptized", "Baptisms of former members", 1],
  faith: ["Profession of faith", "Professions of faith", 1],
  in: ["Letters in", "Letters in (transfers received)", 1],
  out: ["Letters out", "Letters out (transfers granted)", -1],
  death: ["Deaths", "Deaths", -1],
  dropped: ["Dropped", "Dropped", -1],
  missing: ["Missing", "Missing", -1],
  records: ["Record corrections", "Record corrections (use a minus sign to take away)", 0],
  closing: ["Closing", "Closing membership in your report (optional)"]
};
var flows = Object.entries(MEMBERSHIP).filter(([, line]) => line.length > 2);
var written = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });

// web/comfort.mjs
var KEY = "open-knots-comfort";
var CHOICES = {
  theme: { day: "Day", dark: "Dark", device: "My device" },
  family: { ocean: "Ocean", river: "River", garden: "Garden", vineyard: "Vineyard", sunrise: "Sunrise", stone: "Stone" },
  motion: { full: "Full", gentle: "Gentle", still: "Still" },
  colors: { bright: "Bright", soft: "Soft" }
};
var night = globalThis.matchMedia?.("(prefers-color-scheme: dark)");
var chosen = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
};
var picks = (now) => Object.fromEntries(Object.entries(CHOICES).map(([name, choices]) => [name, Object.hasOwn(choices, now[name]) ? now[name] : Object.keys(choices)[0]]));
function useComfort(now = chosen()) {
  const look = picks(now);
  if (look.theme === "device") look.theme = night?.matches ? "dark" : "day";
  Object.assign(document.documentElement.dataset, look);
}
night?.addEventListener("change", () => useComfort());
globalThis.addEventListener?.("beforeprint", () => {
  document.documentElement.dataset.theme = "day";
});
globalThis.addEventListener?.("afterprint", () => useComfort());
var MADE2 = "Made with Open Knots";

// web/office.mjs
var office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
var day = 864e5;
var epoch = Date.UTC(1899, 11, 30);
function clockwork(code) {
  const bare = code.replace(/"[^"]*"|\[(?!(?:h+|m+|s+)\])[^\]]*\]|\\./gi, "");
  return /[yd]/i.test(bare) ? "date" : /[hs]/i.test(bare) ? "time" : /m/i.test(bare) && !/[0#]/.test(bare) ? "date" : "";
}
function toTime(days) {
  const seconds = Math.round(days * 86400), two = (n) => String(n).padStart(2, "0");
  return Math.floor(seconds / 3600) + ":" + two(Math.floor(seconds / 60) % 60) + (seconds % 60 ? ":" + two(seconds % 60) : "");
}
var toDate = (days) => new Date(epoch + Math.floor(days) * day).toISOString().slice(0, 10);
var all = (node, name) => node ? [...node.getElementsByTagNameNS("*", name)] : [];
async function openPackage(bytes, limit, wrong) {
  let zip;
  try {
    zip = await JSZip.loadAsync(bytes);
  } catch {
    throw new Error(wrong);
  }
  const broken = "Part of this file is damaged. Open it in Office, save a new copy and try that one.";
  let used = 0;
  const unpack = (file) => new Promise((done, fail) => {
    const parts = [], stream = file.internalStream("uint8array");
    stream.on("data", (part) => {
      if ((used += part.length) > limit) {
        stream.pause();
        fail(new Error("This file is too large to open."));
      } else parts.push(part);
    }).on("error", () => fail(new Error(broken))).on("end", () => done(new Blob(parts))).resume();
  });
  return { zip, unpack, read: async (path2) => {
    const file = zip.file(path2.replace(/^\//, ""));
    const page = file && new DOMParser().parseFromString(await (await unpack(file)).text(), "application/xml");
    if (page?.getElementsByTagName("parsererror").length) throw new Error(broken);
    return page;
  } };
}
async function readWorkbook(bytes, plain) {
  const { read } = await openPackage(bytes, 15e7, "Open an .xlsx file. Save older .xls or .ods files as .xlsx first.");
  const words = (node) => all(node, "t").filter((t) => t.parentNode.localName !== "rPh").map((t) => t.textContent).join("").replace(/_x([0-9A-Fa-f]{4})_/g, (_, code) => String.fromCharCode(parseInt(code, 16)));
  const book = await read("xl/workbook.xml");
  if (!book) throw new Error("This file is not an Excel workbook.");
  const targets = new Map(all(await read("xl/_rels/workbook.xml.rels"), "Relationship").map((r) => [r.getAttribute("Id"), r.getAttribute("Target")]));
  const strings = all(await read("xl/sharedStrings.xml"), "si").map(words);
  const styles = await read("xl/styles.xml");
  const custom = new Map(all(styles, "numFmt").map((f) => [f.getAttribute("numFmtId"), f.getAttribute("formatCode")]));
  const dates = all(all(styles, "cellXfs")[0], "xf").map((xf) => {
    const id = xf.getAttribute("numFmtId");
    if (id === "9" || id === "10" || /%/.test((custom.get(id) ?? "").replace(/"[^"]*"|\\./g, ""))) return "percent";
    return id >= 14 && id <= 17 || id === "22" ? "date" : id >= 18 && id <= 21 || id >= 45 && id <= 47 ? "time" : clockwork(custom.get(id) ?? "");
  });
  const shift = ["1", "true"].includes(all(book, "workbookPr")[0]?.getAttribute("date1904")) ? 1462 : 0;
  const tables = [], hidden = [];
  let empty = 0;
  for (const sheet of all(book, "sheet")) {
    if (/hidden/i.test(sheet.getAttribute("state") ?? "")) {
      hidden.push(sheet.getAttribute("name"));
      continue;
    }
    const target = targets.get(sheet.getAttributeNS(office, "id")) ?? "";
    const page = await read(target.startsWith("/") ? target : "xl/" + target);
    const grid = all(page, "row").map((row) => {
      const line = [];
      let at = -1;
      for (const c of all(row, "c")) {
        const name = c.getAttribute("r")?.replace(/\d+/g, "");
        at = name ? [...name].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1 : at + 1;
        const type = c.getAttribute("t"), raw = all(c, "v")[0]?.textContent;
        if ((raw === void 0 || raw === "" && type !== "str") && all(c, "f").length) empty++;
        let value = type === "inlineStr" ? words(c) : raw === void 0 ? null : type === "s" ? strings[raw] : type === "b" ? raw === "1" ? "Yes" : "No" : raw;
        if ((!type || type === "n") && value) {
          value = Number(value);
          const shown = dates[c.getAttribute("s")];
          if (shown === "date" && value + shift >= 61) value = toDate(value + shift);
          else if (shown === "time" && value >= 0) value = toTime(value);
          else if (shown === "percent" && !plain) value = Number((value * 100).toPrecision(12)) + "%";
        }
        if (value === null || value === "") continue;
        if (at >= MAX_COLUMNS) throw new Error("A table can have up to " + MAX_COLUMNS + " columns.");
        line[at] = value;
      }
      return Array.from(line);
    }).filter((line) => line.length);
    if (grid.length > MAX_ROWS + 1) throw new Error("A table can have up to " + MAX_ROWS + " rows.");
    if (grid[0]?.filter(Boolean).join() === MADE2) continue;
    if (grid[0]?.join() === "Line,Base,Total,Added,Removed,Running total") continue;
    const from = plain ? 0 : headingRow(grid);
    if (grid.length > from + 1) tables.push(makeTable(sheet.getAttribute("name"), grid.slice(from)));
  }
  if (!tables.length) throw new Error("No " + (hidden.length ? "visible " : "") + "sheet in this workbook has a header row with data under it.");
  tables.notes = [
    hidden.length && "Hidden sheets were not opened: " + hidden.join(", ") + ".",
    empty && empty + (empty === 1 ? " formula has" : " formulas have") + " no saved result and came in blank. Open the file in Excel, save it and try again."
  ].filter(Boolean).join(" ");
  return tables;
}
export {
  headingRow,
  makeTable,
  parseDelimited,
  readWorkbook
};
