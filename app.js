// Supermarket Sales Dashboard
// Loads the CSV, lets the user filter it, and redraws KPIs, charts, table and insights.

const COLORS = ["#1f3864", "#e07b39", "#2e86ab", "#6a994e", "#bc4749", "#8e7dbe"];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const filters = {
  fCity: "city",
  fMonth: "month",
  fCustomer: "customerType",
  fGender: "gender",
  fPayment: "payment",
};

let allRows = [];
const charts = {};
let sortState = { key: "revenue", asc: false };

// ---------- helpers ----------
const money = (v) => "$" + v.toLocaleString("en-US", { maximumFractionDigits: 0 });
const money2 = (v) => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sum = (arr, f) => arr.reduce((s, r) => s + f(r), 0);

function groupBy(rows, keyFn) {
  const map = new Map();
  for (const r of rows) {
    const k = keyFn(r);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(r);
  }
  return map;
}

// Minimal CSV parser (handles quoted fields)
function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/);
  const headers = splitLine(lines[0]);
  return lines.slice(1).map((line) => {
    const vals = splitLine(line);
    return Object.fromEntries(headers.map((h, i) => [h, vals[i]]));
  });
}
function splitLine(line) {
  const out = [];
  let cur = "", inQ = false;
  for (const ch of line) {
    if (ch === '"') inQ = !inQ;
    else if (ch === "," && !inQ) { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

function toRecord(r) {
  const [m, d, y] = r["Date"].split("/").map(Number);
  const date = new Date(y, m - 1, d);
  return {
    city: `${r["Branch"]} - ${r["City"]}`,
    customerType: r["Customer type"],
    gender: r["Gender"],
    productLine: r["Product line"],
    quantity: Number(r["Quantity"]),
    total: Number(r["Total"]),
    grossIncome: Number(r["Gross income"]),
    payment: r["Payment"],
    rating: Number(r["Customer stratification rating"]),
    date,
    // build the key from the parts directly - toISOString() converts to UTC and can shift the day
    dayKey: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
    month: MONTHS[m - 1] + " " + y,
    hour: Number(r["Time"].split(":")[0]),
    weekday: WEEKDAYS[(date.getDay() + 6) % 7],
  };
}

// ---------- filters ----------
function fillFilterOptions() {
  for (const [id, field] of Object.entries(filters)) {
    const select = document.getElementById(id);
    const values = [...new Set(allRows.map((r) => r[field]))];
    if (field === "month") values.sort((a, b) => new Date("1 " + a) - new Date("1 " + b));
    else values.sort();
    for (const v of values) select.add(new Option(v, v));
    select.addEventListener("change", render);
  }
  document.getElementById("resetBtn").addEventListener("click", () => {
    Object.keys(filters).forEach((id) => (document.getElementById(id).value = ""));
    render();
  });
}

function filteredRows() {
  return allRows.filter((r) =>
    Object.entries(filters).every(([id, field]) => {
      const v = document.getElementById(id).value;
      return !v || r[field] === v;
    })
  );
}

// ---------- charts ----------
function upsertChart(id, config) {
  if (charts[id]) {
    charts[id].data = config.data;
    charts[id].update();
  } else {
    charts[id] = new Chart(document.getElementById(id), config);
  }
}

const baseOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { display: false } },
};

function drawCharts(rows) {
  // Daily revenue + 7-day moving average
  const byDay = [...groupBy(rows, (r) => r.dayKey).entries()].sort();
  const dayLabels = byDay.map(([k]) => k.slice(5));
  const dayVals = byDay.map(([, rs]) => sum(rs, (r) => r.total));
  const ma = dayVals.map((_, i) => {
    const win = dayVals.slice(Math.max(0, i - 6), i + 1);
    return win.reduce((a, b) => a + b, 0) / win.length;
  });
  upsertChart("cDaily", {
    type: "line",
    data: {
      labels: dayLabels,
      datasets: [
        { label: "Revenue", data: dayVals, borderColor: "#9db4d8", backgroundColor: "rgba(31,56,100,0.08)", fill: true, pointRadius: 0, tension: 0.2 },
        { label: "7-day avg", data: ma, borderColor: COLORS[1], borderWidth: 2.5, pointRadius: 0, tension: 0.3 },
      ],
    },
    options: { ...baseOptions, plugins: { legend: { display: true, position: "top", align: "end" } },
      scales: { y: { ticks: { callback: (v) => "$" + v / 1000 + "k" } }, x: { ticks: { maxTicksLimit: 12 } } } },
  });

  // Product line
  const byLine = [...groupBy(rows, (r) => r.productLine).entries()]
    .map(([k, rs]) => [k, sum(rs, (r) => r.total)])
    .sort((a, b) => b[1] - a[1]);
  upsertChart("cProduct", {
    type: "bar",
    data: { labels: byLine.map((d) => d[0]), datasets: [{ data: byLine.map((d) => d[1]), backgroundColor: COLORS[0], borderRadius: 4 }] },
    options: { ...baseOptions, indexAxis: "y", scales: { x: { ticks: { callback: (v) => "$" + v / 1000 + "k" } } } },
  });

  // Payment
  const byPay = [...groupBy(rows, (r) => r.payment).entries()].map(([k, rs]) => [k, sum(rs, (r) => r.total)]);
  upsertChart("cPayment", {
    type: "doughnut",
    data: { labels: byPay.map((d) => d[0]), datasets: [{ data: byPay.map((d) => d[1]), backgroundColor: COLORS }] },
    options: { ...baseOptions, plugins: { legend: { display: true, position: "right" },
      tooltip: { callbacks: { label: (c) => {
        const total = c.dataset.data.reduce((a, b) => a + b, 0);
        return ` ${c.label}: ${money(c.raw)} (${((c.raw / total) * 100).toFixed(1)}%)`;
      } } } } },
  });

  // Hour
  const hours = Array.from({ length: 11 }, (_, i) => i + 10); // store open 10:00-20:59
  const byHour = groupBy(rows, (r) => r.hour);
  upsertChart("cHour", {
    type: "bar",
    data: { labels: hours.map((h) => h + ":00"), datasets: [{ data: hours.map((h) => sum(byHour.get(h) || [], (r) => r.total)), backgroundColor: COLORS[2], borderRadius: 4 }] },
    options: { ...baseOptions, scales: { y: { ticks: { callback: (v) => "$" + v / 1000 + "k" } } } },
  });

  // Weekday
  const byWd = groupBy(rows, (r) => r.weekday);
  upsertChart("cWeekday", {
    type: "bar",
    data: { labels: WEEKDAYS, datasets: [{ data: WEEKDAYS.map((d) => sum(byWd.get(d) || [], (r) => r.total)), backgroundColor: COLORS[3], borderRadius: 4 }] },
    options: { ...baseOptions, scales: { y: { ticks: { callback: (v) => "$" + v / 1000 + "k" } } } },
  });
}

// ---------- KPIs ----------
function drawKPIs(rows) {
  const revenue = sum(rows, (r) => r.total);
  document.getElementById("kRevenue").textContent = money(revenue);
  document.getElementById("kIncome").textContent = money(sum(rows, (r) => r.grossIncome));
  document.getElementById("kTx").textContent = rows.length.toLocaleString();
  document.getElementById("kBasket").textContent = rows.length ? money2(revenue / rows.length) : "-";
  document.getElementById("kUnits").textContent = sum(rows, (r) => r.quantity).toLocaleString();
  document.getElementById("kRating").textContent = rows.length ? (sum(rows, (r) => r.rating) / rows.length).toFixed(2) + " / 10" : "-";
}

// ---------- table ----------
function productStats(rows) {
  const total = sum(rows, (r) => r.total);
  return [...groupBy(rows, (r) => r.productLine).entries()].map(([line, rs]) => {
    const revenue = sum(rs, (r) => r.total);
    return {
      line,
      revenue,
      share: total ? revenue / total : 0,
      tx: rs.length,
      units: sum(rs, (r) => r.quantity),
      basket: revenue / rs.length,
      rating: sum(rs, (r) => r.rating) / rs.length,
    };
  });
}

function drawTable(rows) {
  const stats = productStats(rows);
  const { key, asc } = sortState;
  stats.sort((a, b) => (typeof a[key] === "string" ? a[key].localeCompare(b[key]) : a[key] - b[key]) * (asc ? 1 : -1));
  document.querySelector("#tProducts tbody").innerHTML = stats.map((s) => `
    <tr>
      <td>${s.line}</td>
      <td class="num">${money(s.revenue)}</td>
      <td class="num">${(s.share * 100).toFixed(1)}%</td>
      <td class="num">${s.tx}</td>
      <td class="num">${s.units.toLocaleString()}</td>
      <td class="num">${money2(s.basket)}</td>
      <td class="num">${s.rating.toFixed(2)}</td>
    </tr>`).join("");
  document.querySelectorAll("#tProducts th").forEach((th) => {
    th.classList.toggle("sorted", th.dataset.key === key);
    th.classList.toggle("asc", th.dataset.key === key && asc);
  });
}

function setupSorting() {
  document.querySelectorAll("#tProducts th").forEach((th) =>
    th.addEventListener("click", () => {
      const k = th.dataset.key;
      sortState = { key: k, asc: sortState.key === k ? !sortState.asc : k === "line" };
      render();
    })
  );
}

// ---------- insights ----------
function drawInsights(rows) {
  const ul = document.getElementById("insights");
  if (!rows.length) { ul.innerHTML = "<li>No transactions match these filters.</li>"; return; }
  const top = (map) => [...map.entries()].map(([k, rs]) => [k, sum(rs, (r) => r.total)]).sort((a, b) => b[1] - a[1]);
  const total = sum(rows, (r) => r.total);
  const lines = top(groupBy(rows, (r) => r.productLine));
  const hours = top(groupBy(rows, (r) => r.hour));
  const days = top(groupBy(rows, (r) => r.weekday));
  const pays = top(groupBy(rows, (r) => r.payment));
  const members = rows.filter((r) => r.customerType === "Member");
  const normals = rows.filter((r) => r.customerType === "Normal");
  const items = [
    `<b>${lines[0][0]}</b> is the top product line (${money(lines[0][1])}, ${((lines[0][1] / total) * 100).toFixed(1)}% of revenue); <b>${lines.at(-1)[0]}</b> is the lowest.`,
    `The busiest hour is <b>${hours[0][0]}:00</b> and the strongest weekday is <b>${days[0][0]}</b>.`,
    `<b>${pays[0][0]}</b> is the most-used payment method by value (${((pays[0][1] / total) * 100).toFixed(1)}%).`,
  ];
  if (members.length && normals.length) {
    const mb = sum(members, (r) => r.total) / members.length;
    const nb = sum(normals, (r) => r.total) / normals.length;
    items.push(`Members spend <b>${money2(mb)}</b> per visit vs <b>${money2(nb)}</b> for normal customers (${mb >= nb ? "+" : ""}${(((mb - nb) / nb) * 100).toFixed(1)}%).`);
  }
  ul.innerHTML = items.map((t) => `<li>${t}</li>`).join("");
}

// ---------- main ----------
function render() {
  const rows = filteredRows();
  drawKPIs(rows);
  drawCharts(rows);
  drawTable(rows);
  drawInsights(rows);
}

fetch("data/supermarket_sales.csv")
  .then((res) => res.text())
  .then((text) => {
    allRows = parseCSV(text).map(toRecord);
    fillFilterOptions();
    setupSorting();
    render();
  })
  .catch((err) => {
    document.querySelector(".grid").innerHTML =
      `<p class="card">Could not load the data (${err.message}). If you opened index.html directly, run a local server instead - see the README.</p>`;
  });
