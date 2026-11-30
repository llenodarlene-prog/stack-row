// Software TCO and vendor comparison interface. Formulas live in tool-formulas.js.
(function () {
  'use strict';
  const { Tco } = window.StackRowFormulas;
  const T = window.StackRowTool;
  if (!Tco || !T) return;
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  function table(title, results, years, money) {
    const fig = el('figure', undefined, 'viz');
    fig.style.minWidth = '0'; fig.style.maxWidth = '100%';
    fig.append(el('figcaption', title));
    const wrap = el('div', undefined, 'calc-table-wrap');
    const t = el('table');
    const head = el('tr'); head.append(el('th', 'Year'));
    for (const r of results) head.append(el('th', r.name));
    const thead = el('thead'); thead.append(head);
    const body = el('tbody');
    for (let y = 0; y < years; y++) {
      const row = el('tr'); row.append(el('th', `Year ${y + 1}`));
      for (const r of results) row.append(el('td', money(r.rows[y].total)));
      body.append(row);
    }
    const total = el('tr'); total.append(el('th', 'Total'));
    for (const r of results) total.append(el('td', money(r.total)));
    body.append(total);
    t.append(thead, body); wrap.append(t); fig.append(wrap);
    return fig;
  }
  T.mount({
    icon: 'scale',
    name: 'Software TCO Calculator', file: 'software-tco-comparison', storeKey: 'stackrow:tco:v1',
    example: { values: { users: '40', growth: '10', years: '3', rate: '50', disc: '', nameA: 'Vendor A', priceA: '15', upA: '7', implA: '5000', migA: '3000', trainA: '2000', adminA: '10', supA: '', exitA: '2000', nameB: 'Vendor B', priceB: '22', upB: '3', implB: '1000', migB: '1000', trainB: '500', adminB: '4', supB: '1200', exitB: '500' } },
    compute(c, { money, viz }) {
      const users = c.number('users', { required: true, label: 'the number of users', min: 1, max: 1e6 });
      const seatGrowthPct = c.number('growth', { negative: true, min: -50, max: 200 });
      const years = c.number('years', { fallback: 3, min: 1, max: 5 });
      const adminRate = c.number('rate');
      const discountPct = c.number('disc', { max: 50 });
      if ([users, seatGrowthPct, years, adminRate, discountPct].some(Number.isNaN)) return null;
      const vendors = [];
      for (const L of ['A', 'B', 'C']) {
        const price = c.number(`price${L}`, { required: L !== 'C', label: `a price for vendor ${L}`, fallback: NaN });
        if (L === 'C' && Number.isNaN(price) && !c.value('priceC').trim()) continue;
        const v = { name: (c.value(`name${L}`).trim() || `Vendor ${L}`).slice(0, 40), price, minSeats: c.number(`min${L}`), upliftPct: c.number(`up${L}`, { max: 100 }), implementation: c.number(`impl${L}`), migration: c.number(`mig${L}`), training: c.number(`train${L}`), adminHours: c.number(`admin${L}`, { max: 10000 }), support: c.number(`sup${L}`), exit: c.number(`exit${L}`) };
        if (Object.values(v).some(x => typeof x === 'number' && Number.isNaN(x))) return null;
        vendors.push(v);
      }
      const n = Math.round(years);
      const r = Tco.compare(vendors, { users, seatGrowthPct, years: n, adminRate, discountPct });
      const best = r.cheapest;
      const lines = r.results.map(v => `${v.name}: ${money(v.total)} over ${n} year${n === 1 ? '' : 's'}, ${money(v.perSeatMonth)} per user per month. Subscription is ${T.formatPercent(v.subscriptionShare)} of the total, and costs beyond the year-1 license price add ${money(v.hiddenGap)}.`);
      if (r.runnerUp) lines.unshift(`${best.name} is cheapest over ${n} year${n === 1 ? '' : 's'}, by ${money(r.savings)} against ${r.runnerUp.name}.${r.crossover && r.crossover > 1 ? ` It becomes cheaper on a cumulative basis from year ${r.crossover}.` : ''}`);
      const lowestPrice = [...r.results].sort((a, b) => a.rows[0].price - b.rows[0].price)[0];
      return {
        nodes: [viz.bars(`Total cost of ownership over ${n} years`, r.results.map(v => ({ label: v.name, value: v.total, display: money(v.total), tone: v === best ? 'blue' : 'muted' }))), table('Cost by year', r.results, n, money)],
        metrics: [[`Lowest total cost: ${best.name}`, money(best.total), 'Subscriptions + admin + support + one-time + exit', true], ['Savings against next option', r.savings === null ? 'Add a second vendor' : money(r.savings)], ['Cost per user per month', money(best.perSeatMonth), `${best.name}, all costs included`], ['Present value', discountPct ? money(best.discounted) : 'Add a discount rate', discountPct ? `${best.name} at ${T.formatPercent(discountPct)}` : '']],
        lines,
        warning: r.runnerUp && lowestPrice !== best ? `${lowestPrice.name} has the lowest seat price but not the lowest total cost.` : '',
        inputs: [['Users in year 1', T.formatNumber(users, 0)], ['Seat growth per year', T.formatPercent(seatGrowthPct)], ['Years', String(n)], ['Admin hourly cost', money(adminRate)], ['Discount rate', T.formatPercent(discountPct)], ...vendors.map(v => [`${v.name} price per user per month`, money(v.price)])],
        outputs: r.results.flatMap(v => [[`${v.name} total`, money(v.total)], ...v.rows.map(y => [`${v.name} year ${y.year}`, money(y.total)]), [`${v.name} per user per month`, money(v.perSeatMonth)], [`${v.name} costs beyond license`, money(v.hiddenGap)]])
      };
    }
  });
})();
