import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

// The MCP server's PHP calculators must give the same answers as the website.
const context = vm.createContext({});
vm.runInContext(await readFile('src/scripts/tool-formulas.js', 'utf8'), context);
const F = context.StackRowFormulas;
const php = (code, input) => JSON.parse(execFileSync('php', ['-r', code], { input: JSON.stringify(input), encoding: 'utf8' }));
const runPhp = (id, o) => php(`$c = require 'src/mcp/calculators.php'; $in = json_decode(stream_get_contents(STDIN), true); echo json_encode(($c[$in['id']]['run'])($in['o']), JSON_PRESERVE_ZERO_FRACTION);`, { id, o });
const same = (a, b, label) => {
  if (a === null || typeof a === 'boolean' || b === null || typeof b === 'boolean') return assert.equal(a, b, label);
  assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${label}: PHP ${a} != JS ${b}`);
};

const cases = {
  'roi-calculator': [o => F.Roi.simple(o), [{ cost: 1000, value: 1600, years: 3 }, { cost: 2000, value: 0, years: 1 }, { cost: 0, value: 10, years: 0 }]],
  'profit-margin-calculator': [o => F.Margin.statement(o), [{ revenue: 500000, cogs: 300000, opex: 120000, interest: 5000, taxes: 15000 }, { revenue: 0, cogs: 10, opex: 0, interest: 0, taxes: 0 }]],
  'markup-calculator': [o => F.Markup.calculate(o), [
    { mode: 'markup', cost: 40, markup: 50, price: 0, margin: 0, quantity: 10, discount: 10, tax: 8 },
    { mode: 'price', cost: 25, markup: 0, price: 60, margin: 0, quantity: 1, discount: 0, tax: 0 },
    { mode: 'margin', cost: 70, markup: 0, price: 0, margin: 30, quantity: 3, discount: 5, tax: 7.25 }]],
  'roas-calculator': [o => F.Roas.calculate({ ...o, margin: o.margin > 0 ? o.margin : null }), [{ revenue: 12000, spend: 3000, margin: 40 }, { revenue: 500, spend: 0, margin: 0 }, { revenue: 900, spend: 1000, margin: 25 }]],
  'burn-rate-calculator': [o => F.Runway.simulate(o), [
    { cash: 500000, expenses: 80000, revenue: 30000, revenueGrowth: 0, expenseGrowth: 0 },
    { cash: 250000, expenses: 60000, revenue: 20000, revenueGrowth: 8, expenseGrowth: 2 },
    { cash: 100000, expenses: 10000, revenue: 15000, revenueGrowth: 0, expenseGrowth: 0 }]],
  'billable-hours-calculator': [o => { const h = F.Billable.hours({ weeklyHours: o.weeklyHours, weeks: o.weeks, utilization: o.utilization }); return { ...h, ...F.Billable.requiredRate({ income: o.income, expenses: o.expenses, billableHours: h.billable, taxPct: o.taxPct }) }; },
    [{ weeklyHours: 40, weeks: 46, utilization: 70, income: 120000, expenses: 15000, taxPct: 25 }, { weeklyHours: 0, weeks: 46, utilization: 70, income: 1000, expenses: 0, taxPct: 0 }]],
  'employee-cost-calculator': [o => F.Employee.cost(o), [
    { wages: 85000, stateUiRate: 2.7, stateUiBase: 9000, health: 650, retirementPct: 4, otherBenefits: 1200, overhead: 6000, hours: 2080 },
    { wages: 250000, stateUiRate: 0, stateUiBase: 0, health: 0, retirementPct: 0, otherBenefits: 0, overhead: 0, hours: 0 }]],
  'statistical-significance-calculator': [o => F.Significance.test(o), [
    { visitorsA: 10000, conversionsA: 300, visitorsB: 10000, conversionsB: 360, confidence: 95, sides: 2 },
    { visitorsA: 500, conversionsA: 3, visitorsB: 480, conversionsB: 9, confidence: 90, sides: 1 },
    { visitorsA: 2000, conversionsA: 100, visitorsB: 2000, conversionsB: 100, confidence: 99, sides: 2 }]]
};

for (const [id, [js, inputs]] of Object.entries(cases)) {
  test(`MCP ${id} matches the website formulas`, () => {
    for (const o of inputs) {
      const expected = js(o); const out = runPhp(id, o);
      assert.ok(Object.keys(out).length > 0, `${id} returned nothing`);
      for (const [key, value] of Object.entries(out)) same(value, expected[key], `${id}.${key} for ${JSON.stringify(o)}`);
    }
  });
}

test('every MCP calculator has a website test case and a live tool page', async () => {
  const ids = php(`echo json_encode(array_keys(require 'src/mcp/calculators.php'));`, {});
  assert.deepEqual([...ids].sort(), Object.keys(cases).sort());
  for (const id of ids) assert.match(await readFile(`content/pages/${(await import('node:fs')).readdirSync('content/pages').find(f => f.startsWith(id.replace(/-calculator$/, '')) && f.endsWith('.md'))}`, 'utf8'), new RegExp(`slug: /tools/${id}/`));
});

test('run_calculator rejects out-of-range and missing inputs', () => {
  const out = php(`require 'src/mcp/server.php'; $c = require 'src/mcp/calculators.php'; $d = ['site' => ['url' => 'https://stackrow.org', 'disclaimer' => '']];
    $r = [];
    foreach ([['roi-calculator', ['cost' => -5, 'value' => 1]], ['markup-calculator', ['mode' => 'cheap', 'cost' => 1]], ['statistical-significance-calculator', ['visitorsA' => 10, 'conversionsA' => 20, 'visitorsB' => 10, 'conversionsB' => 1]], ['roi-calculator', ['value' => 1]]] as [$id, $in]) {
      try { tool_run_calculator($d, $c, ['calculator' => $id, 'inputs' => $in]); $r[] = 'accepted'; } catch (InvalidArgumentException $e) { $r[] = 'rejected'; }
    }
    $ok = tool_run_calculator($d, $c, ['calculator' => 'roi-calculator', 'inputs' => ['cost' => 100, 'value' => 150]]);
    echo json_encode(['r' => $r, 'roi' => $ok['results']['roi'], 'url' => $ok['url'], 'names' => array_column(mcp_tools(['site' => ['name' => 'x'], 'articles' => [], 'calculators' => [1]], $c), 'name')]);`, {});
  assert.deepEqual(out.r, ['rejected', 'rejected', 'rejected', 'rejected']);
  same(out.roi, 50, 'roi');
  assert.equal(out.url, 'https://stackrow.org/tools/roi-calculator/');
  assert.deepEqual(out.names, ['search_articles', 'get_article', 'list_calculators', 'run_calculator']);
});
