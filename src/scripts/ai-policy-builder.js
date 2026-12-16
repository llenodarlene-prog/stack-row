// AI policy template builder. Policy text lives in governance-tool-formulas.js;
// the preview is built with text nodes only.
(function () {
  'use strict';
  const G = window.StackRowGovernance;
  const T = window.StackRowTool;
  if (!G || !T) return;
  const { AiPolicy } = G;
  T.mount({
    icon: 'file-text',
    name: 'AI Policy Builder', file: 'ai-policy', storeKey: 'stackrow:ai-policy:v1',
    private: ['org', 'owner', 'contact', 'tools'],
    exporters: [
      { label: 'Download policy (Markdown)', mime: 'text/markdown;charset=utf-8', extension: 'md', filename: last => `stack-row-ai-policy-${last.date}`, build: last => last.markdown },
      { label: 'Download for Word (.doc)', mime: 'application/msword', extension: 'doc', filename: last => `stack-row-ai-policy-${last.date}`, build: last => G.wordHtml(last.markdown, 'AI Acceptable Use Policy') }
    ],
    example: { values: { org: 'Example Co', owner: 'Head of IT', effective: '2027-01-04', reviewMonths: '12', contact: 'security@example.com', tools: 'ChatGPT Enterprise\nMicrosoft 365 Copilot', use_drafting: '1', use_summaries: '1', use_code: '1', use_research: '1', data_personal: '1', data_confidential: '1', data_secrets: '1', data_health: '1', data_financial: '1', review: 'impact', personal: 'no', disclose: 'required' } },
    compute(c, { viz }) {
      const uses = AiPolicy.USES.map(([k]) => k).filter(k => c.checked(`use_${k}`));
      const data = AiPolicy.DATA.map(([k]) => k).filter(k => c.checked(`data_${k}`));
      const effective = c.value('effective');
      const reviewMonths = Number(c.value('reviewMonths')) || 12;
      const tools = c.value('tools').split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
      const markdown = AiPolicy.markdown({ org: c.value('org'), owner: c.value('owner'), contact: c.value('contact'), tools: c.value('tools'), effective, reviewMonths, uses, data, review: c.value('review'), personal: c.value('personal'), disclose: c.value('disclose') });
      const next = G.longDate(G.addMonths(effective, reviewMonths));
      const preview = T.el('figure', 'viz');
      preview.append(T.el('figcaption', '', 'Policy preview'));
      const pre = T.el('pre', 'calc-pre', markdown);
      pre.style.whiteSpace = 'pre-wrap'; pre.style.fontSize = '0.8rem'; pre.style.lineHeight = '1.5'; pre.style.maxHeight = '28rem'; pre.style.overflow = 'auto'; pre.tabIndex = 0;
      preview.append(pre);
      const missing = [!tools.length && 'approved tools', !uses.length && 'approved uses', !data.length && 'prohibited data'].filter(Boolean);
      return {
        markdown,
        nodes: [preview],
        metrics: [['Policy sections', '12', 'Ready to download', true], ['Prohibited data types', String(data.length)], ['Next review', next || 'Set an effective date']],
        lines: [`The policy lists ${tools.length} approved tool${tools.length === 1 ? '' : 's'}, ${uses.length} approved use${uses.length === 1 ? '' : 's'} and ${data.length} prohibited data type${data.length === 1 ? '' : 's'}.`, 'Edit the bracketed placeholders before you adopt it. This is a starting template, not legal advice.'],
        warning: missing.length ? `Add ${missing.join(', ')} so staff know exactly what is allowed.` : '',
        inputs: [['Review cycle', `${reviewMonths} months`], ['Human review', c.value('review') === 'all' ? 'Before any use outside the team' : 'Before high-impact use'], ['Approved uses', String(uses.length)], ['Prohibited data types', String(data.length)]],
        outputs: [['Sections', '12'], ['Next review', next || 'Not set']]
      };
    }
  });
})();
