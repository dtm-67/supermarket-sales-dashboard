# Supermarket Sales Dashboard (HTML · CSS · JavaScript)

An interactive sales dashboard built with **plain HTML, CSS and JavaScript** and **Chart.js**. It loads 1,000 supermarket transactions from a CSV file in the browser. Filters update all the KPIs, charts, the sortable table and the auto-generated insights.

🔗 **Live demo:** https://dtm-67.github.io/supermarket-sales-dashboard/

![Dashboard screenshot](images/dashboard.png)

## Features
- **5 filters:** branch/city, month, customer type, gender and payment method. Everything updates together.
- **6 KPI cards:** revenue, gross income, transactions, average basket, units sold, average rating.
- **5 charts:** daily revenue with a 7-day moving average, revenue by product line, payment-method share (doughnut with % tooltips), revenue by hour and by weekday.
- **Sortable summary table:** click any column header to sort by product line.
- **Auto insights:** plain-English findings that are recalculated for whatever filters are selected.
- **Responsive layout** using CSS Grid that works on mobile.
- **No framework and no build step.** It includes a small CSV parser, and the data is grouped with `Map`.

## Key findings (all data)
- Revenue of **$322,967** from 1,000 transactions; average basket **$322.97**.
- The six product lines are close. **Food & beverages leads (17.4%)** and **Health & beauty trails (15.2%)**.
- **19:00 is the busiest hour** and **Saturday the strongest day**, so staff those slots.
- Payment is split almost evenly: **Cash 34.7%, E-wallet 34.1%, Credit card 31.2%**.
- **Members spend about 3% more per visit** than normal customers.

## Project structure
```
supermarket-sales-dashboard/
├── index.html                 # layout
├── style.css                  # styling (CSS Grid, responsive)
├── app.js                     # CSV loading, filtering, KPIs, charts, table, insights
├── vendor/chart.umd.js        # Chart.js 4.4.1 (MIT), bundled so it works offline
├── data/supermarket_sales.csv # dataset
└── images/dashboard.png
```

## Run it locally
Browsers block `fetch()` on files opened directly, so start a small local server:
```bash
python -m http.server 8000
# then open http://localhost:8000
```

## Deploy on GitHub Pages
Go to **Settings → Pages → Source: Deploy from a branch → `main` / root**. The site goes live at the demo link above.

## Data source
Supermarket Sales dataset (3 branches, Jan-Mar 2019), from Kaggle and the [plotly/datasets](https://github.com/plotly/datasets) repository.
