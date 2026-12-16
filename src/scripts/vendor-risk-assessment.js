// Vendor risk assessment scorecard and questionnaire. Scoring lives in
// governance-tool-formulas.js.
(function () {
  'use strict';
  const G = window.StackRowGovernance;
  const T = window.StackRowTool;
  if (!G || !T) return;
  const { VendorRisk } = G;
  const csvCell = v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
  const CRITICAL = ['data', 'identity', 'incident'];
  T.mount({
    icon: 'shield',
    name: 'Vendor Risk Assessment', file: 'vendor-risk', storeKey: 'stackrow:vendor-risk:v1',
    private: ['vendor'],
    exporters: [
      { label: 'Download scorecard (CSV)', mime: 'text/csv;charset=utf-8', extension: 'csv', filename: last => `stack-row-vendor-risk-${last.date}`, build: last => last.csv },
      { label: 'Download questionnaire (Markdown)', mime: 'text/markdown;charset=utf-8', extension: 'md', filename: last => `stack-row-vendor-questionnaire-${last.date}`, build: last => last.questionnaire }
    ],
    example: { values: { vendor: 'Example HR SaaS', data: '3', access: '1', criticality: '1', s_data: '3', s_identity: '2', s_sdlc: '1', s_vuln: '2', s_resilience: '2', s_incident: '1', s_subs: '1', s_assurance: '3', s_contract: '2' } },
    compute(c, { viz }) {
      const weights = {}, scores = {};
      for (const [k] of VendorRisk.DOMAINS) {
        weights[k] = c.number(`w_${k}`, { fallback: 1, min: 0, max: 10 });
        if (Number.isNaN(weights[k])) return null;
        const raw = c.value(`s_${k}`);
        scores[k] = raw === '' ? null : Number(raw);
      }
      const scored = VendorRisk.DOMAINS.filter(([k]) => scores[k] !== null && weights[k] > 0);
      const inh = VendorRisk.inherent({ data: Number(c.value('data')) || 0, access: Number(c.value('access')) || 0, criticality: Number(c.value('criticality')) || 0 });
      const vendor = c.value('vendor').trim().slice(0, 80);
      const questionnaire = VendorRisk.questionnaire(vendor);
      if (!scored.length) {
        return { questionnaire, csv: '', nodes: [], metrics: [['Inherent risk', inh.tier, `${inh.points} of 8 points`, true], ['Control score', 'Score at least one domain']], lines: ['Send the questionnaire to the vendor, then score each domain from its answers and evidence.'], inputs: [['Inherent risk', inh.tier]], outputs: [] };
      }
      const use = Object.fromEntries(scored.map(([k]) => [k, scores[k]]));
      const w = Object.fromEntries(scored.map(([k]) => [k, weights[k]]));
      const ctl = VendorRisk.controls(Object.assign(Object.fromEntries(VendorRisk.DOMAINS.map(([k]) => [k, 3])), use), Object.assign(Object.fromEntries(VendorRisk.DOMAINS.map(([k]) => [k, 0])), w));
      const criticalGap = inh.tier !== 'Low' && CRITICAL.some(k => use[k] === 0);
      const priority = VendorRisk.priority(inh.tier, ctl.percent, criticalGap);
      const unscored = VendorRisk.DOMAINS.length - scored.length;
      const csv = [['Domain', 'Weight', 'Score (0 to 3)'], ...VendorRisk.DOMAINS.map(([k, label]) => [label, weights[k], scores[k] ?? 'Not scored']), ['Control score', '', `${ctl.percent}%`], ['Inherent risk', '', inh.tier], ['Follow-up priority', '', priority]].map(r => r.map(csvCell).join(',')).join('\n') + '\n';
      return {
        questionnaire, csv,
        nodes: [viz.bars('Control score by domain (out of 3)', scored.map(([k, label]) => ({ label, value: scores[k], display: String(scores[k]), tone: scores[k] <= 1 ? 'muted' : 'blue' })))],
        metrics: [['Follow-up priority', priority, 'Combines inherent risk and control score', true], ['Inherent risk', inh.tier, `${inh.points} of 8 points`], ['Control score', `${ctl.percent}%`, `${scored.length} of ${VendorRisk.DOMAINS.length} domains scored`]],
        lines: [`${vendor || 'This vendor'} has ${inh.tier.toLowerCase()} inherent risk and a ${ctl.percent}% control score, so follow-up priority is ${priority.toLowerCase()}.`, ...(ctl.gaps.length ? [`Gaps to resolve before signing: ${ctl.gaps.join(', ')}.`] : []), 'This is a structured review aid, not a certification or a universal risk rating.'],
        warning: criticalGap ? 'A critical domain (data protection, identity or incident response) scored 0. Resolve it before granting access.' : unscored ? `${unscored} domain${unscored === 1 ? ' is' : 's are'} not scored yet.` : '',
        inputs: [['Inherent risk', inh.tier], ['Domains scored', `${scored.length} of ${VendorRisk.DOMAINS.length}`]],
        outputs: [['Control score', `${ctl.percent}%`], ['Follow-up priority', priority]]
      };
    }
  });
})();
