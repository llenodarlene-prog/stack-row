import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const context = vm.createContext({});
context.window = context;
vm.runInContext(await readFile('src/scripts/governance-tool-formulas.js', 'utf8'), context);
const G = context.StackRowGovernance || context.window.StackRowGovernance;

test('addMonths clamps to month end', () => {
  assert.equal(G.addMonths('2027-01-31', 1), '2027-02-28');
  assert.equal(G.addMonths('2027-01-04', 12), '2028-01-04');
});

test('incident severity rules', () => {
  assert.equal(G.IrPlan.severity({ ransomware: true }), 1);
  assert.equal(G.IrPlan.severity({ critical: true, spreading: true, users: 40 }), 1);
  assert.equal(G.IrPlan.severity({ sensitive: true }), 2);
  assert.equal(G.IrPlan.severity({ users: 100 }), 2);
  assert.equal(G.IrPlan.severity({ users: 10 }), 3);
  assert.equal(G.IrPlan.severity({ users: 2 }), 4);
});

test('vendor risk tiers, controls and priority', () => {
  assert.equal(G.VendorRisk.inherent({ data: 3, access: 1, criticality: 1 }).tier, 'Medium');
  const scores = { data: 3, identity: 2, sdlc: 1, vuln: 2, resilience: 2, incident: 1, subs: 1, assurance: 3, contract: 2 };
  const weights = Object.fromEntries(Object.keys(scores).map((k) => [k, 1]));
  const c = G.VendorRisk.controls(scores, weights);
  assert.equal(Math.round(c.percent), 63);
  assert.equal(G.VendorRisk.priority('Medium', c.percent, false), 'Medium');
  assert.equal(G.VendorRisk.priority('High', 80, false), 'Medium');
  assert.equal(G.VendorRisk.priority('High', 80, true), 'High');
  assert.equal(G.VendorRisk.priority('Low', 40, false), 'Medium');
});

test('word export escapes html', () => {
  assert.ok(!G.wordHtml('# T\n\n<script>x</script>', 'T').includes('<script>x'));
});
