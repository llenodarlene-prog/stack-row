// Software RFP builder and weighted vendor scorecard. Templates and scoring
// live in tool-formulas.js. The RFP preview is built with text nodes only.
(function () {
  'use strict';
  const { Rfp } = window.StackRowFormulas;
  const T = window.StackRowTool;
  if (!Rfp || !T) return;
  const csvCell = v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
  T.mount({
    icon: 'file-text',
    name: 'Software RFP Builder', file: 'software-rfp', storeKey: 'stackrow:rfp:v1',
    private: ['org', 'project', 'contact', 'budget', 'deadline', 'decision'],
    exporters: [
      { label: 'Download RFP (Markdown)', mime: 'text/markdown;charset=utf-8', extension: 'md', filename: last => `stack-row-rfp-${last.date}`, build: last => last.markdown },
      { label: 'Download scorecard (CSV)', mime: 'text/csv;charset=utf-8', extension: 'csv', filename: last => `stack-row-vendor-scorecard-${last.date}`, build: last => last.csv }
    ],
    example: { values: { org: 'Example Co', project: 'Help desk replacement', category: 'help-desk', users: '50', deadline: 'January 15, 2027', decision: 'February 26, 2027', contact: 'procurement@example.com', w_fit: '30', w_security: '20', w_integration: '15', w_implementation: '10', w_cost: '15', w_vendor: '10', nA: 'Vendor A', sA_fit: '4', sA_security: '5', sA_integration: '3', sA_implementation: '4', sA_cost: '4', sA_vendor: '4', nB: 'Vendor B', sB_fit: '5', sB_security: '3', sB_integration: '4', sB_implementation: '3', sB_cost: '4', sB_vendor: '3' } },
    compute(c, { viz }) {
      const weights = {};
      for (const [key] of Rfp.CRITERIA) weights[key] = c.number(`w_${key}`, { fallback: 1, max: 1000 });
      const users = c.number('users', { max: 1e7 });
      if ([users, ...Object.values(weights)].some(Number.isNaN)) return null;
      if (!Object.values(weights).some(w => w > 0)) { c.fail('w_fit', 'Give at least one criterion a weight.'); return null; }
      const text = name => c.value(name).trim().slice(0, 120);
      const vendors = [];
      for (const L of ['A', 'B', 'C']) {
        const scores = {}; let any = false;
        for (const [key] of Rfp.CRITERIA) { const v = c.number(`s${L}_${key}`, { min: 1, max: 5, fallback: NaN }); if (!Number.isNaN(v)) any = true; scores[key] = v; }
        if (!any && !text(`n${L}`)) continue;
        for (const [key] of Rfp.CRITERIA) if (Number.isNaN(scores[key])) { c.fail(`s${L}_${key}`, 'Score 1 to 5.'); return null; }
        vendors.push({ name: text(`n${L}`) || `Vendor ${L}`, scores });
      }
      const category = c.value('category');
      const markdown = Rfp.markdown({ org: text('org'), project: text('project'), category, users: users || '', deadline: text('deadline'), decision: text('decision'), contact: text('contact'), budget: text('budget'), weights });
      const s = Rfp.score(weights, vendors);
      const pct = key => `${Math.round(weights[key] / s.totalWeight * 100)}%`;
      const csv = [['Criterion', 'Weight', ...s.results.map(r => r.name)], ...Rfp.CRITERIA.map(([key, name]) => [name, pct(key), ...s.results.map(r => vendors.find(v => v.name === r.name).scores[key])]), ['Weighted score (out of 5)', '', ...s.results.map(r => r.weighted.toFixed(2))]].map(row => row.map(csvCell).join(',')).join('\n') + '\n';
      const preview = T.el('figure', 'viz');
      preview.append(T.el('figcaption', '', 'RFP preview'));
      const pre = T.el('pre', 'calc-pre', markdown);
      pre.style.whiteSpace = 'pre-wrap'; pre.style.fontSize = '0.8rem'; pre.style.lineHeight = '1.5'; pre.style.maxHeight = '28rem'; pre.style.overflow = 'auto'; pre.tabIndex = 0;
      preview.append(pre);
      const top = s.results[0];
      const tie = s.margin !== null && s.margin < 0.1;
      return {
        markdown, csv,
        nodes: [...(s.results.length ? [viz.bars('Weighted score out of 5', s.results.map(r => ({ label: r.name, value: r.weighted, display: r.weighted.toFixed(2), tone: r === top ? 'blue' : 'muted' })))] : []), preview],
        metrics: top ? [[`Top score: ${top.name}`, `${top.weighted.toFixed(2)} / 5`, 'Sum of score × weight', true], ['Lead over next vendor', s.margin === null ? 'Add a second vendor' : s.margin.toFixed(2)], ['RFP sections', '10', 'Ready to download as Markdown']] : [['RFP sections', '10', 'Ready to download as Markdown', true], ['Scorecard', 'Add vendor scores to rank proposals']],
        lines: [`The RFP uses the ${Rfp.CATEGORIES[category]?.[0] || 'software'} requirements list and your weights: ${Rfp.CRITERIA.map(([key, name]) => `${name.toLowerCase()} ${pct(key)}`).join(', ')}.`, ...(top ? s.results.map(r => `${r.name}: ${r.weighted.toFixed(2)} out of 5 (${Math.round(r.percent)}%).`) : []), 'Edit the bracketed placeholders before sending. A score is a decision aid, not a decision.'],
        warning: tie ? 'The top two vendors are within 0.1 points. Use demos, references or a trial to separate them.' : '',
        inputs: [['Category', Rfp.CATEGORIES[category]?.[0] || 'Software'], ['Users', users ? T.formatNumber(users, 0) : 'Not set'], ...Rfp.CRITERIA.map(([key, name]) => [`${name} weight`, pct(key)])],
        outputs: s.results.map(r => [r.name, `${r.weighted.toFixed(2)} / 5`])
      };
    }
  });
})();
