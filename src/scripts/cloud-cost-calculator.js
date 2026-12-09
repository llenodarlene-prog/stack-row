// Cloud computing cost planner interface. Formulas live in tool-formulas.js;
// example AWS rates live in cloud-prices.js.
(function () {
  'use strict';
  const { Cloud } = window.StackRowFormulas;
  const P = window.StackRowCloudPrices;
  const T = window.StackRowTool;
  if (!Cloud || !P || !T) return;
  T.mount({
    icon: 'cloud',
    name: 'Cloud Cost Planner', file: 'cloud-cost-plan', storeKey: 'stackrow:cloudcost:v1',
    example: { values: { inst: '4', rate: String(P.instance.hourly), hours: '730', commit: '', sched: '250', block: '400', blockr: String(P.blockPerGb), snap: '200', snapr: String(P.snapshotPerGb), obj: '2000', objr: String(P.objectPerGb), db: '350', egress: '1500', egressr: '', free: String(P.egressFreeGb), lb: '1', lbr: String(P.lbHourly), lcu: '2', lcur: String(P.lcuHourly), ip: '2', ipr: String(P.ipv4Hourly), logs: '50', logsr: String(P.logsPerGb), other: '', support: '10', users: '500' } },
    compute(c, { money, viz }) {
      const n = (k, o = {}) => c.number(k, o);
      const i = { instances: n('inst', { max: 1e5 }), hourly: n('rate'), hours: n('hours', { fallback: 730, max: 744 }), commitPct: n('commit', { max: 90 }), scheduledHours: n('sched', { max: 744 }), blockGb: n('block'), blockRate: n('blockr'), snapGb: n('snap'), snapRate: n('snapr'), objectGb: n('obj'), objectRate: n('objr'), database: n('db'), egressGb: n('egress'), egressRate: n('egressr', { fallback: NaN }), egressFreeGb: n('free'), lbs: n('lb', { max: 1e4 }), lbHourly: n('lbr'), lcus: n('lcu'), lcuHourly: n('lcur'), ips: n('ip', { max: 1e5 }), ipHourly: n('ipr'), logsGb: n('logs'), logsRate: n('logsr'), otherOps: n('other'), supportPct: n('support', { max: 100 }), users: n('users') };
      const usesTiers = Number.isNaN(i.egressRate) && !c.value('egressr').trim();
      if (usesTiers) { i.egressTiers = P.egressTiers; delete i.egressRate; }
      if (Object.values(i).some(v => typeof v === 'number' && Number.isNaN(v))) return null;
      const r = Cloud.estimate(i);
      if (!r.total) { c.fail('inst', 'Enter at least one cost, or load the example.'); return null; }
      const parts = [['Compute', r.compute, 'blue'], ['Storage', r.storage, 'cyan'], ['Database', r.database, 'navy'], ['Network', r.network, 'muted'], ['Operations', r.operations, 'cyan'], ['Support', r.support, 'navy']].filter(p => p[1] > 0);
      const metrics = [['Monthly estimate', money(r.total), 'Compute + storage + database + network + operations + support', true], ['Annual estimate', money(r.annual)], ...(r.perUser === null ? [] : [['Cost per unit per month', money(r.perUser), `${money(r.total)} ÷ ${T.formatNumber(i.users, 0)}`]]), ...(r.scheduled ? [['Running on a schedule', money(r.scheduled.total), `Saves ${money(r.scheduled.saving)} a month at ${T.formatNumber(i.scheduledHours, 0)} compute hours`]] : [])];
      const largest = [...parts].sort((a, b) => b[1] - a[1])[0];
      return {
        nodes: [viz.stack('Monthly cost by category', parts.map(([label, value, tone]) => ({ label, value, display: money(value), tone })))],
        metrics,
        lines: [`${largest[0]} is the largest line at ${money(largest[1])}, or ${T.formatPercent(largest[1] / r.total * 100)} of the estimate.`, usesTiers ? `Egress uses AWS internet transfer tiers starting at $0.09 per GB after the free allowance.` : '', 'This is a planning estimate from the rates you enter. Taxes, credits, negotiated discounts and services not listed are excluded, so confirm with the provider calculator before you commit.'].filter(Boolean),
        warning: r.egress > r.compute && r.egress > 50 ? 'Data transfer costs more than compute here. Check caching, a CDN or keeping traffic inside one region.' : '',
        inputs: [['Instances', T.formatNumber(i.instances, 0)], ['Hourly rate', T.formatNumber(i.hourly, 4)], ['Hours per month', T.formatNumber(i.hours, 0)], ['Commitment discount', T.formatPercent(i.commitPct)], ['Block storage GB', T.formatNumber(i.blockGb, 0)], ['Object storage GB', T.formatNumber(i.objectGb, 0)], ['Database per month', money(i.database)], ['Egress GB', T.formatNumber(i.egressGb, 0)], ['Support', T.formatPercent(i.supportPct)]],
        outputs: [['Monthly estimate', money(r.total)], ['Compute', money(r.compute)], ['Storage', money(r.storage)], ['Database', money(r.database)], ['Network', money(r.network)], ['Operations', money(r.operations)], ['Support', money(r.support)], ['Annual estimate', money(r.annual)], ...(r.scheduled ? [['Scheduled monthly estimate', money(r.scheduled.total)]] : [])]
      };
    }
  });
})();
