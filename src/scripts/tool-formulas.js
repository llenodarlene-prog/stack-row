// Pure formulas for the Stack Row calculators. Nothing here touches the
// document, so the same functions run in the browser and in unit tests.
(function (root) {
  'use strict';
  const rate = (part, whole) => (whole > 0 ? (part / whole) * 100 : null);

  // Markup and margin. Markup is profit over cost; margin is profit over price.
  const Markup = {
    markupToMargin: markup => (markup > -100 ? (markup / (100 + markup)) * 100 : null),
    marginToMarkup: margin => (margin < 100 ? (margin / (100 - margin)) * 100 : null),
    // mode: 'markup' (cost + markup %), 'price' (cost + selling price), 'margin' (cost + target margin %).
    calculate({ mode, cost, markup = 0, price = 0, margin = 0, quantity = 1, discount = 0, tax = 0 }) {
      let selling = price;
      if (mode === 'markup') selling = cost * (1 + markup / 100);
      if (mode === 'margin') selling = margin < 100 ? cost / (1 - margin / 100) : NaN;
      const profit = selling - cost;
      const discounted = selling * (1 - discount / 100);
      const discountedProfit = discounted - cost;
      const taxAmount = discounted * (tax / 100);
      return {
        price: selling,
        profit,
        markup: rate(profit, cost),
        margin: rate(profit, selling),
        discounted,
        discountedProfit,
        discountedMargin: rate(discountedProfit, discounted),
        taxAmount,
        customerPrice: discounted + taxAmount,
        totalRevenue: discounted * quantity,
        totalCost: cost * quantity,
        totalProfit: discountedProfit * quantity
      };
    }
  };

  // Number bases with BigInt so 64-bit and larger values stay exact.
  const BASES = { 2: /^[01]+$/, 8: /^[0-7]+$/, 10: /^\d+$/, 16: /^[0-9a-f]+$/i };
  const PREFIX = { 2: /^0b/i, 8: /^0o/i, 16: /^0x/i };
  const MAX_BITS = 128;
  const Base = {
    WIDTHS: [8, 16, 32, 64, 128],
    // Reads text in a base. A leading minus sign is allowed in any base.
    parse(text, base) {
      let clean = String(text ?? '').trim().replace(/[\s_]/g, '');
      if (!clean) return { empty: true };
      const negative = clean.startsWith('-');
      if (negative) clean = clean.slice(1);
      if (PREFIX[base]) clean = clean.replace(PREFIX[base], '');
      if (!BASES[base] || !BASES[base].test(clean)) return { error: `Use only ${{ 2: '0 and 1', 8: 'digits 0 to 7', 10: 'digits 0 to 9', 16: 'digits 0 to 9 and letters A to F' }[base]}.` };
      const digits = clean.toLowerCase();
      let value = 0n;
      for (const digit of digits) value = value * BigInt(base) + BigInt(parseInt(digit, 16));
      if (value >= 1n << BigInt(MAX_BITS)) return { error: `Use a value under ${MAX_BITS} bits.` };
      return { value: negative ? -value : value };
    },
    format(value, base) { return value < 0n ? `-${(-value).toString(base)}` : value.toString(base); },
    // Smallest standard width that holds the value (signed or unsigned).
    fitWidth(value, signed) {
      for (const width of Base.WIDTHS) if (Base.fits(value, width, signed)) return width;
      return null;
    },
    fits(value, width, signed) {
      const w = BigInt(width);
      return signed ? value >= -(1n << (w - 1n)) && value < 1n << (w - 1n) : value >= 0n && value < 1n << w;
    },
    // Reinterprets raw bits as a two's complement signed value.
    fromTwos(bits, width) {
      const w = BigInt(width);
      return bits >= 1n << (w - 1n) ? bits - (1n << w) : bits;
    },
    // Two's complement bit pattern of a value at a width.
    twos(value, width) {
      const modulus = 1n << BigInt(width);
      return (((value % modulus) + modulus) % modulus).toString(2).padStart(width, '0');
    },
    bitLength(value) { const abs = value < 0n ? -value : value; return abs === 0n ? 1 : abs.toString(2).length; },
    group(text, size) {
      const sign = text.startsWith('-') ? '-' : '';
      const body = sign ? text.slice(1) : text;
      const parts = [];
      for (let end = body.length; end > 0; end -= size) parts.unshift(body.slice(Math.max(0, end - size), end));
      return sign + parts.join(' ');
    },
    // Integer arithmetic. Division truncates toward zero and reports the remainder.
    operate(a, b, op) {
      if (op === 'add') return { value: a + b };
      if (op === 'subtract') return { value: a - b };
      if (op === 'multiply') return { value: a * b };
      if (op === 'divide') return b === 0n ? { error: 'Division by zero is undefined.' } : { value: a / b, remainder: a % b };
      return { error: 'Unknown operation.' };
    }
  };

  // RAID capacity and redundancy. Sizes are in decimal terabytes.
  const LEVELS = {
    0: { min: 2, data: n => n, tolerance: () => [0, 0], read: n => n, penalty: () => 1 },
    1: { min: 2, data: () => 1, tolerance: n => [n - 1, n - 1], read: n => n, penalty: n => n },
    5: { min: 3, data: n => n - 1, tolerance: () => [1, 1], read: n => n, penalty: () => 4 },
    6: { min: 4, data: n => n - 2, tolerance: () => [2, 2], read: n => n, penalty: () => 6 },
    10: { min: 4, even: true, data: n => n / 2, tolerance: n => [1, n / 2], read: n => n, penalty: () => 2 },
    50: { min: 6, groupMin: 3, data: (n, g) => n - g, tolerance: (n, g) => [1, g], read: n => n, penalty: () => 4 },
    60: { min: 8, groupMin: 4, data: (n, g) => n - 2 * g, tolerance: (n, g) => [2, 2 * g], read: n => n, penalty: () => 6 },
    jbod: { min: 1, data: n => n, tolerance: () => [0, 0], read: () => 1, penalty: () => 1 }
  };
  const TB_TO_TIB = 1e12 / 1024 ** 4;
  const Raid = {
    LEVELS: Object.keys(LEVELS),
    TB_TO_TIB,
    calculate({ level, disks, size, spares = 0, groups = 2 }) {
      const spec = LEVELS[level];
      if (!spec) return { error: 'Choose a RAID level.' };
      const n = disks - spares;
      if (spares >= disks) return { error: 'Leave at least one disk for the array after hot spares.' };
      if (n < spec.min) return { error: `RAID ${level === 'jbod' ? 'JBOD' : level} needs at least ${spec.min} active disks.` };
      if (spec.even && n % 2) return { error: 'RAID 10 needs an even number of active disks.' };
      if (spec.groupMin) {
        if (groups < 2) return { error: 'Use at least 2 groups.' };
        if (n % groups) return { error: `Active disks must divide evenly into ${groups} groups.` };
        if (n / groups < spec.groupMin) return { error: `Each group needs at least ${spec.groupMin} disks.` };
      }
      const data = spec.data(n, groups);
      const [guaranteed, best] = spec.tolerance(n, groups);
      const raw = disks * size;
      const usable = data * size;
      return {
        active: n,
        dataDisks: data,
        raw,
        usable,
        usableTib: usable * TB_TO_TIB,
        redundancy: (n - data) * size,
        spareCapacity: spares * size,
        efficiency: rate(usable, raw),
        guaranteed,
        best,
        readFactor: spec.read(n),
        writePenalty: spec.penalty(n)
      };
    }
  };

  // Transfer time. Sizes use bytes, speeds use bits per second.
  const SIZE_UNITS = { B: 1, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, PB: 1e15, KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3, TiB: 1024 ** 4 };
  const SPEED_UNITS = { Kbps: 1e3, Mbps: 1e6, Gbps: 1e9, 'MB/s': 8e6, 'GB/s': 8e9 };
  const TIME_UNITS = { seconds: 1, minutes: 60, hours: 3600, days: 86400 };
  // Bandwidth planning: peak need = people × per-person rate × share active
  // at peak × (1 + headroom). Monthly data uses the average share active.
  const Bandwidth = {
    plan({ users, rateMbps, peakPct, headroomPct = 0, averagePct = 0 }) {
      const peakMbps = users * rateMbps * (peakPct / 100);
      const required = peakMbps * (1 + headroomPct / 100);
      const monthlyBytes = users * rateMbps * 1e6 * (averagePct / 100) * 2629746 / 8;
      return { peakMbps, required, monthlyBytes };
    }
  };

  const Transfer = {
    SIZE_UNITS, SPEED_UNITS, TIME_UNITS,
    efficiency: overhead => 1 - overhead / 100,
    time: (bytes, bps, overhead = 0) => (bytes * 8) / (bps * Transfer.efficiency(overhead)),
    speed: (bytes, seconds, overhead = 0) => (bytes * 8) / (seconds * Transfer.efficiency(overhead)),
    data: (bps, seconds, overhead = 0) => (bps * Transfer.efficiency(overhead) * seconds) / 8,
    duration(seconds) {
      if (!Number.isFinite(seconds)) return 'Not available';
      if (seconds < 1) return `${(seconds * 1000).toFixed(0)} milliseconds`;
      const parts = [];
      let rest = Math.round(seconds);
      for (const [label, size] of [['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]]) {
        const count = Math.floor(rest / size);
        rest -= count * size;
        if (count) parts.push(`${count} ${label}${count === 1 ? '' : 's'}`);
      }
      return parts.slice(0, 3).join(' ');
    },
    // Picks a readable unit for a byte count or a bit rate.
    bytes(value) {
      for (const unit of ['PB', 'TB', 'GB', 'MB', 'KB']) if (value >= SIZE_UNITS[unit]) return `${(value / SIZE_UNITS[unit]).toFixed(2)} ${unit}`;
      return `${value.toFixed(0)} B`;
    },
    rate(bps) {
      for (const unit of ['Gbps', 'Mbps', 'Kbps']) if (bps >= SPEED_UNITS[unit]) return `${(bps / SPEED_UNITS[unit]).toFixed(2)} ${unit}`;
      return `${bps.toFixed(0)} bps`;
    }
  };

  // Return on investment.
  const Roi = {
    simple({ cost, value, years = 0 }) {
      const gain = value - cost;
      return {
        gain,
        roi: rate(gain, cost),
        annualized: cost > 0 && value >= 0 && years > 0 ? ((value / cost) ** (1 / years) - 1) * 100 : null
      };
    },
    project({ implementation = 0, training = 0, licensing = 0, operating = 0, revenue = 0, hours = 0, hourly = 0, months }) {
      const upfront = implementation + training;
      const monthlyCost = licensing + operating;
      const monthlyBenefit = revenue + hours * hourly;
      const totalCost = upfront + monthlyCost * months;
      const totalBenefit = monthlyBenefit * months;
      const net = totalBenefit - totalCost;
      const monthlyNet = monthlyBenefit - monthlyCost;
      const roi = rate(net, totalCost);
      const cumulative = [];
      for (let month = 1; month <= months; month++) cumulative.push(monthlyNet * month - upfront);
      return {
        upfront, monthlyCost, monthlyBenefit, totalCost, totalBenefit, net, monthlyNet, roi, cumulative,
        payback: monthlyNet > 0 ? upfront / monthlyNet : null,
        annualized: roi !== null && roi > -100 && months > 0 ? ((1 + roi / 100) ** (12 / months) - 1) * 100 : null
      };
    }
  };


  // Advertising cost per thousand impressions.
  const Cpm = {
    cpm: (cost, impressions) => (impressions > 0 ? (cost / impressions) * 1000 : null),
    cost: (cpm, impressions) => (cpm * impressions) / 1000,
    impressions: (cost, cpm) => (cpm > 0 ? (cost / cpm) * 1000 : null),
    extras(cost, impressions, clicks, conversions) {
      return {
        ctr: impressions > 0 && clicks ? (clicks / impressions) * 100 : null,
        cpc: clicks ? cost / clicks : null,
        cpa: conversions ? cost / conversions : null,
        conversionRate: clicks && conversions ? (conversions / clicks) * 100 : null
      };
    }
  };

  // Return on ad spend. Break-even ROAS is 1 / gross margin.
  const Roas = {
    calculate({ revenue, spend, margin = null }) {
      const roas = spend > 0 ? revenue / spend : null;
      const breakEven = margin && margin > 0 ? 100 / margin : null;
      const grossProfit = margin !== null ? revenue * (margin / 100) : null;
      return { roas, roasPct: roas === null ? null : roas * 100, breakEven, profitAfterAds: grossProfit === null ? null : grossProfit - spend, aboveBreakEven: breakEven === null || roas === null ? null : roas >= breakEven };
    },
    targetRevenue: (spend, target) => spend * target,
    maxSpend: (revenue, target) => (target > 0 ? revenue / target : null)
  };

  // Two-proportion z-test for A/B tests.
  function normalCdf(x) {
    // Abramowitz and Stegun 7.1.26 approximation of erf; absolute error below 1.5e-7.
    const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(x * x) / 2);
    return x >= 0 ? (1 + y) / 2 : (1 - y) / 2;
  }
  const Z = { 90: 1.6448536, 95: 1.959964, 99: 2.5758293 };
  const Significance = {
    normalCdf,
    test({ visitorsA, conversionsA, visitorsB, conversionsB, confidence = 95, sides = 2 }) {
      const pA = conversionsA / visitorsA;
      const pB = conversionsB / visitorsB;
      const pooled = (conversionsA + conversionsB) / (visitorsA + visitorsB);
      const sePooled = Math.sqrt(pooled * (1 - pooled) * (1 / visitorsA + 1 / visitorsB));
      const z = sePooled > 0 ? (pB - pA) / sePooled : 0;
      const p = sides === 2 ? 2 * (1 - normalCdf(Math.abs(z))) : 1 - normalCdf(z);
      const seDiff = Math.sqrt((pA * (1 - pA)) / visitorsA + (pB * (1 - pB)) / visitorsB);
      const zc = sides === 2 ? Z[confidence] : { 90: 1.2815516, 95: 1.6448536, 99: 2.3263479 }[confidence];
      const diff = pB - pA;
      const smallCells = [conversionsA, visitorsA - conversionsA, conversionsB, visitorsB - conversionsB].some(n => n < 5);
      return { rateA: pA * 100, rateB: pB * 100, uplift: pA > 0 ? (diff / pA) * 100 : null, diff: diff * 100, z, p, significant: p < 1 - confidence / 100, ciLow: (diff - Z[confidence] * seDiff) * 100, ciHigh: (diff + Z[confidence] * seDiff) * 100, smallCells, criticalZ: zc };
    }
  };

  // Simplified business valuation methods, each giving a range.
  const Valuation = {
    multiple: (base, low, high) => ({ low: base * low, high: base * high }),
    dcf({ cashFlow, growth, discount, years, terminalGrowth }) {
      const r = discount / 100, g = growth / 100, tg = terminalGrowth / 100;
      if (r <= tg) return { error: 'The discount rate must be higher than the terminal growth rate.' };
      let pv = 0, cf = cashFlow;
      const rows = [];
      for (let y = 1; y <= years; y++) {
        cf *= 1 + g;
        const value = cf / (1 + r) ** y;
        pv += value;
        rows.push({ year: y, cashFlow: cf, presentValue: value });
      }
      const terminal = (cf * (1 + tg)) / (r - tg);
      const terminalPv = terminal / (1 + r) ** years;
      return { pv, terminal, terminalPv, total: pv + terminalPv, rows, terminalShare: (terminalPv / (pv + terminalPv)) * 100 };
    }
  };

  // Token estimates and model cost. Providers publish about 4 characters per
  // token for English text; exact counts depend on each model's tokenizer.
  const Tokens = {
    estimate(text) {
      const chars = [...String(text || '')].length;
      const words = (String(text || '').trim().match(/\S+/g) || []).length;
      return { chars, words, tokens: Math.ceil(chars / 4) };
    },
    cost(model, inputTokens, outputTokens, cachedShare = 0) {
      const tier = model.longOver && inputTokens > model.longOver ? model.long : model;
      const cached = inputTokens * (cachedShare / 100);
      const fresh = inputTokens - cached;
      const input = (fresh * tier.input + cached * tier.cached) / 1e6;
      const output = (outputTokens * tier.output) / 1e6;
      return { input, output, total: input + output, tier: tier === model ? 'standard' : 'long prompt', overShort: Boolean(model.maxShort && inputTokens > model.maxShort) };
    }
  };

  // IPv4 and IPv6 subnetting. IPv4 uses unsigned 32-bit math; IPv6 uses BigInt.
  const Subnet = {
    parse4(text) {
      const parts = String(text).trim().split('.');
      // Leading zeros (010) are rejected: some systems read them as octal.
      if (parts.length !== 4 || parts.some(p => !/^(0|[1-9]\d{0,2})$/.test(p) || Number(p) > 255)) return null;
      return parts.reduce((n, p) => n * 256 + Number(p), 0);
    },
    format4: n => [24, 16, 8, 0].map(s => Math.floor(n / 2 ** s) % 256).join('.'),
    mask4: prefix => (prefix === 0 ? 0 : (2 ** 32 - 2 ** (32 - prefix))),
    prefixFromMask(mask) {
      const bits = mask.toString(2).padStart(32, '0');
      return /^1*0*$/.test(bits) ? bits.indexOf('0') === -1 ? 32 : bits.indexOf('0') : null;
    },
    ipv4(address, prefix) {
      const mask = Subnet.mask4(prefix);
      const size = 2 ** (32 - prefix);
      const network = Math.floor(address / size) * size;
      const broadcast = network + size - 1;
      const usable = prefix >= 31 ? size : size - 2;
      const first = prefix >= 31 ? network : network + 1;
      const last = prefix >= 31 ? broadcast : broadcast - 1;
      const a = Math.floor(address / 2 ** 24);
      const b = Math.floor(address / 2 ** 16) % 256;
      const scope = a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ? 'Private (RFC 1918)'
        : a === 127 ? 'Loopback' : a === 169 && b === 254 ? 'Link-local' : a === 100 && b >= 64 && b <= 127 ? 'Shared address space (RFC 6598)'
        : a >= 224 && a <= 239 ? 'Multicast' : a >= 240 ? 'Reserved' : 'Public';
      return { network, broadcast, first, last, size, usable, mask, wildcard: 2 ** 32 - 1 - mask, scope };
    },
    binary4: n => n.toString(2).padStart(32, '0').match(/.{8}/g).join('.'),
    parse6(text) {
      let s = String(text).trim().toLowerCase();
      if (!/^[0-9a-f:]+$/.test(s) || (s.match(/::/g) || []).length > 1) return null;
      let groups;
      if (s.includes('::')) {
        const [l, r] = s.split('::');
        const left = l ? l.split(':') : [], right = r ? r.split(':') : [];
        if (left.length + right.length > 7) return null;
        groups = [...left, ...Array(8 - left.length - right.length).fill('0'), ...right];
      } else groups = s.split(':');
      if (groups.length !== 8 || groups.some(g => !/^[0-9a-f]{1,4}$/.test(g))) return null;
      return groups.reduce((n, g) => (n << 16n) + BigInt(parseInt(g, 16)), 0n);
    },
    format6(n) {
      const groups = [];
      for (let i = 7; i >= 0; i--) groups.push(((n >> BigInt(i * 16)) & 0xffffn).toString(16));
      // Compress the longest run of zero groups (RFC 5952).
      let best = [-1, 0], cur = [-1, 0];
      groups.forEach((g, i) => { if (g === '0') { if (cur[0] < 0) cur = [i, 0]; cur[1]++; if (cur[1] > best[1]) best = [...cur]; } else cur = [-1, 0]; });
      if (best[1] < 2) return groups.join(':');
      return `${groups.slice(0, best[0]).join(':')}::${groups.slice(best[0] + best[1]).join(':')}`;
    },
    ipv6(address, prefix) {
      const hostBits = BigInt(128 - prefix);
      const size = 1n << hostBits;
      const network = (address >> hostBits) << hostBits;
      return { network, last: network + size - 1n, size };
    },
    expand6(n) { const groups = []; for (let i = 7; i >= 0; i--) groups.push(((n >> BigInt(i * 16)) & 0xffffn).toString(16).padStart(4, '0')); return groups.join(':'); },
    // "addr/prefix" for either family. Values are BigInt for both, so splitting
    // and aggregation share one code path.
    parseCidr(text) {
      const raw = String(text ?? '').trim();
      if (!raw) return { error: 'empty', message: 'Enter a network in CIDR form, such as 10.0.0.0/16.' };
      if (raw.includes('%')) return { error: 'zone', message: 'Remove the zone identifier (the part after %). It names a local interface, not part of the network.' };
      const [addr, prefixText, extra] = raw.split('/');
      if (extra !== undefined || prefixText === undefined) return { error: 'format', message: `"${raw.slice(0, 50)}" needs a prefix length, such as /24.` };
      const v6 = addr.includes(':');
      const bits = v6 ? 128 : 32;
      const value = v6 ? Subnet.parse6(addr) : Subnet.parse4(addr);
      if (value === null) return { error: 'address', message: `"${addr.slice(0, 50)}" is not a valid ${v6 ? 'IPv6' : 'IPv4'} address${!v6 && /(^|\.)0\d/.test(addr) ? ' (leading zeros are not allowed)' : ''}.` };
      if (!/^\d{1,3}$/.test(prefixText) || Number(prefixText) > bits) return { error: 'prefix', message: `Use a prefix from /0 to /${bits}.` };
      const prefix = Number(prefixText);
      const address = BigInt(value);
      const host = BigInt(bits - prefix);
      const network = (address >> host) << host;
      return { family: v6 ? 6 : 4, bits, prefix, address, network, last: network + (1n << host) - 1n, hostBitsSet: network !== address };
    },
    formatBig(family, n) { return family === 6 ? Subnet.format6(n) : Subnet.format4(Number(n)); },
    // Splits a block into equal subnets of newPrefix. Only the first `limit`
    // are listed; the exact total is returned as a BigInt.
    split(cidr, newPrefix, limit = 1024) {
      if (!Number.isInteger(newPrefix) || newPrefix <= cidr.prefix || newPrefix > cidr.bits) return { error: 'split', message: `The new prefix must be longer than /${cidr.prefix} and at most /${cidr.bits}.` };
      const total = 1n << BigInt(newPrefix - cidr.prefix);
      const step = 1n << BigInt(cidr.bits - newPrefix);
      const shown = total < BigInt(limit) ? Number(total) : limit;
      const subnets = [];
      for (let i = 0; i < shown; i++) { const start = cidr.network + step * BigInt(i); subnets.push({ network: start, last: start + step - 1n, prefix: newPrefix }); }
      return { total, subnets, truncated: total > BigInt(limit), step };
    },
    // Combines aligned, adjacent blocks of equal size, repeating until nothing
    // more can merge. Overlaps and mixed families are reported, not merged.
    aggregate(list, { max = 1000 } = {}) {
      const items = list.map(s => s.trim()).filter(Boolean);
      if (!items.length) return { error: 'empty', message: 'Paste at least one network, one per line.' };
      if (items.length > max) return { error: 'count', message: `Paste at most ${max} networks.` };
      const parsed = [];
      for (const [i, item] of items.entries()) { const c = Subnet.parseCidr(item); if (c.error) return { error: c.error, message: `Line ${i + 1}: ${c.message}`, line: i + 1 }; parsed.push(c); }
      if (new Set(parsed.map(c => c.family)).size > 1) return { error: 'family', message: 'The list mixes IPv4 and IPv6 networks. Aggregate each family separately.' };
      parsed.sort((a, b) => (a.network < b.network ? -1 : a.network > b.network ? 1 : a.prefix - b.prefix));
      for (let i = 1; i < parsed.length; i++) {
        if (parsed[i].network <= parsed[i - 1].last) return { error: 'overlap', message: `${Subnet.formatBig(parsed[i].family, parsed[i].network)}/${parsed[i].prefix} overlaps ${Subnet.formatBig(parsed[i - 1].family, parsed[i - 1].network)}/${parsed[i - 1].prefix}. Remove the overlap first.` };
      }
      let blocks = parsed.map(c => ({ network: c.network, prefix: c.prefix }));
      const bits = parsed[0].bits; let steps = 0;
      for (let changed = true; changed && steps < 256; steps++) {
        changed = false;
        const next = [];
        for (let i = 0; i < blocks.length; i++) {
          const a = blocks[i]; const b = blocks[i + 1];
          const size = 1n << BigInt(bits - a.prefix);
          if (b && a.prefix > 0 && b.prefix === a.prefix && b.network === a.network + size && a.network % (size * 2n) === 0n) { next.push({ network: a.network, prefix: a.prefix - 1 }); i++; changed = true; }
          else next.push(a);
        }
        blocks = next;
      }
      return { family: parsed[0].family, input: parsed.length, blocks, hostBitsFixed: parsed.filter(c => c.hostBitsSet).length };
    }
  };

  // Profit margins. Gross uses cost of goods; operating and net subtract more.
  const Margin = {
    fromCost(revenue, cost) {
      const profit = revenue - cost;
      return { profit, margin: revenue ? (profit / revenue) * 100 : null, markup: cost ? (profit / cost) * 100 : null };
    },
    statement({ revenue, cogs, opex = 0, interest = 0, taxes = 0 }) {
      const gross = revenue - cogs, operating = gross - opex, net = operating - interest - taxes;
      const pct = v => (revenue ? (v / revenue) * 100 : null);
      return { gross, operating, net, grossMargin: pct(gross), operatingMargin: pct(operating), netMargin: pct(net) };
    },
    priceForMargin: (cost, margin) => (margin < 100 ? cost / (1 - margin / 100) : null)
  };

  // Fully loaded employee cost with 2026 US federal employer payroll taxes.
  const Employee = {
    SS_RATE: 0.062, SS_WAGE_BASE: 184500, MEDICARE_RATE: 0.0145, FUTA_RATE: 0.006, FUTA_WAGE_BASE: 7000,
    cost({ wages, stateUiRate = 0, stateUiBase = 0, health = 0, retirementPct = 0, otherBenefits = 0, overhead = 0, hours = 2080 }) {
      const ss = Math.min(wages, Employee.SS_WAGE_BASE) * Employee.SS_RATE;
      const medicare = wages * Employee.MEDICARE_RATE;
      const futa = Math.min(wages, Employee.FUTA_WAGE_BASE) * Employee.FUTA_RATE;
      const sui = Math.min(wages, stateUiBase || wages) * (stateUiRate / 100);
      const taxes = ss + medicare + futa + sui;
      const retirement = wages * (retirementPct / 100);
      const benefits = health * 12 + retirement + otherBenefits;
      const total = wages + taxes + benefits + overhead;
      return { ss, medicare, futa, sui, taxes, retirement, benefits, total, monthly: total / 12, hourly: hours ? total / hours : null, multiplier: wages ? total / wages : null };
    }
  };

  // Burn rate and runway. Projects month by month when growth rates are set.
  const Runway = {
    simulate({ cash, revenue, expenses, revenueGrowth = 0, expenseGrowth = 0, maxMonths = 120 }) {
      const months = [];
      let balance = cash, rev = revenue, exp = expenses;
      for (let m = 1; m <= maxMonths; m++) {
        balance += rev - exp;
        months.push({ month: m, revenue: rev, expenses: exp, net: rev - exp, balance });
        if (balance < 0) break;
        rev *= 1 + revenueGrowth / 100; exp *= 1 + expenseGrowth / 100;
      }
      const out = months.find(r => r.balance < 0);
      // Fractional runway for the month cash runs out.
      const runway = out ? out.month - 1 + (out.balance - out.net === 0 ? 0 : (out.balance - out.net) / -out.net) : null;
      return { grossBurn: expenses, netBurn: expenses - revenue, runway, months, profitable: !out };
    }
  };

  // Billable hours, utilization and the hourly rate a target income needs.
  const Billable = {
    hours({ weeklyHours, weeks, utilization }) {
      const available = weeklyHours * weeks;
      return { available, billable: available * (utilization / 100), nonBillable: available * (1 - utilization / 100) };
    },
    requiredRate({ income, expenses = 0, billableHours, taxPct = 0 }) {
      const gross = taxPct < 100 ? (income + expenses) / (1 - taxPct / 100) : null;
      return { needed: gross, rate: gross !== null && billableHours ? gross / billableHours : null };
    }
  };


  // Tiered per-million pricing: tiers are [size of tier in units, USD per million].
  const tiered = (units, tiers) => {
    let left = Math.max(0, units), cost = 0;
    for (const [size, rate] of tiers) { const used = Math.min(left, size); cost += used / 1e6 * rate; left -= used; if (left <= 0) break; }
    return cost;
  };

  // Amazon API Gateway monthly cost from a dated price table.
  const ApiGateway = {
    tiered,
    estimate(prices, { type, requests, sizeKb = 0, minutes = 0, cacheGb = '', cacheHours = 730, transferGb = 0, freeTier = false }) {
      let metered = requests, request = 0, connection = 0, cache = 0;
      if (type === 'http') {
        metered = requests * Math.max(1, Math.ceil(sizeKb / prices.httpMeterKb));
        request = tiered(Math.max(0, metered - (freeTier ? prices.freeTier.http : 0)), prices.http);
      } else if (type === 'websocket') {
        metered = requests * Math.max(1, Math.ceil(sizeKb / prices.websocketMeterKb));
        request = tiered(Math.max(0, metered - (freeTier ? prices.freeTier.messages : 0)), prices.websocketMessages);
        connection = Math.max(0, minutes - (freeTier ? prices.freeTier.minutes : 0)) / 1e6 * prices.websocketMinutes;
      } else {
        request = tiered(Math.max(0, requests - (freeTier ? prices.freeTier.rest : 0)), prices.rest);
        if (cacheGb && prices.cache[cacheGb] !== undefined) cache = prices.cache[cacheGb] * cacheHours;
      }
      const transfer = transferGb * prices.transferPerGb;
      const total = request + connection + cache + transfer;
      return { metered, request, connection, cache, transfer, total, annual: total * 12, perMillion: requests ? total / (requests / 1e6) : null };
    }
  };

  // AI adoption business case: time change can be negative, and rework and
  // review time reduce the claimed savings.
  const AiRoi = {
    value({ users, adoptionPct, hoursPerWeek, weeks = 48, changePct, reworkPct = 0, reviewHoursPerWeek = 0, rate }) {
      const active = users * adoptionPct / 100;
      const taskHours = active * hoursPerWeek * weeks;
      const gross = taskHours * changePct / 100;
      const rework = gross > 0 ? gross * reworkPct / 100 : 0;
      const review = reviewHoursPerWeek * weeks;
      const net = gross - rework - review;
      return { active, taskHours, gross, rework, review, net, value: net * rate };
    },
    business(input) {
      const { users, licensePerUserMonth = 0, usagePerMonth = 0, implementation = 0, trainingPerUser = 0, rampMonths = 0, rate } = input;
      const v = AiRoi.value(input);
      const recurring = (licensePerUserMonth * users + usagePerMonth) * 12;
      const oneTime = implementation + trainingPerUser * users;
      const ramp = Math.min(12, Math.max(0, rampMonths));
      const yearOneValue = v.value * (12 - ramp / 2) / 12;
      const yearOneCost = recurring + oneTime;
      const netValue = yearOneValue - yearOneCost;
      const monthlyNet = (v.value - recurring) / 12;
      const perPoint = (v.taskHours * (1 - (input.reworkPct || 0) / 100) / 100) * rate;
      const breakEven = perPoint > 0 ? (recurring + v.review * rate) / perPoint : null;
      return { ...v, recurring, oneTime, yearOneValue, yearOneCost, netValue, roi: yearOneCost ? netValue / yearOneCost * 100 : null, steadyNet: v.value - recurring, payback: monthlyNet > 0 ? oneTime / monthlyNet + ramp / 2 : null, breakEven };
    }
  };

  // Workflow automation savings after exceptions, errors, ramp-up and running costs.
  const Automation = {
    annual({ volume, minutes, rate, automatablePct, exceptionPct = 0, exceptionMinutes = 0, errorPct = 0, errorCost = 0, errorReductionPct = 0 }) {
      const items = volume * 12;
      const manualHours = items * minutes / 60;
      const automated = items * automatablePct / 100;
      const exceptionHours = automated * exceptionPct / 100 * exceptionMinutes / 60;
      const hoursReturned = automated * minutes / 60 - exceptionHours;
      const errorSavings = items * errorPct / 100 * errorCost * errorReductionPct / 100;
      return { items, manualHours, manualCost: manualHours * rate, automated, exceptionHours, hoursReturned, laborValue: hoursReturned * rate, errorSavings, benefit: hoursReturned * rate + errorSavings };
    },
    roi(input) {
      const { software = 0, implementation = 0, maintenance = 0, rampMonths = 0, years = 3 } = input;
      const a = Automation.annual(input);
      const running = software + maintenance;
      const ramp = Math.min(12, Math.max(0, rampMonths));
      const yearly = [];
      let cumulative = -implementation;
      for (let y = 1; y <= years; y++) {
        const benefit = y === 1 ? a.benefit * (12 - ramp / 2) / 12 : a.benefit;
        cumulative += benefit - running;
        yearly.push({ year: y, benefit, cost: running + (y === 1 ? implementation : 0), cumulative });
      }
      const totalCost = implementation + running * years;
      const monthlyNet = (a.benefit - running) / 12;
      const perItem = a.items ? a.benefit / a.items : 0;
      return { ...a, running, yearly, net: cumulative, roi: totalCost ? cumulative / totalCost * 100 : null, payback: monthlyNet > 0 ? implementation / monthlyNet + ramp / 2 : null, breakEvenVolume: perItem > 0 ? running / perItem / 12 : null };
    }
  };

  // Multi-year software total cost of ownership for one vendor.
  const Tco = {
    vendor(v, { users, seatGrowthPct = 0, years = 3, adminRate = 0, discountPct = 0 }) {
      const rows = [];
      let cumulative = 0, discounted = 0, seatMonths = 0;
      for (let y = 1; y <= years; y++) {
        const seats = Math.max(v.minSeats || 0, Math.ceil(users * (1 + seatGrowthPct / 100) ** (y - 1) - 1e-9));
        const price = v.price * (1 + (v.upliftPct || 0) / 100) ** (y - 1);
        const subscription = seats * price * 12;
        const admin = (v.adminHours || 0) * 12 * adminRate;
        const support = v.support || 0;
        const oneTime = y === 1 ? (v.implementation || 0) + (v.migration || 0) + (v.training || 0) : 0;
        const exit = y === years ? (v.exit || 0) : 0;
        const total = subscription + admin + support + oneTime + exit;
        cumulative += total; discounted += total / (1 + discountPct / 100) ** (y - 1); seatMonths += seats * 12;
        rows.push({ year: y, seats, price, subscription, admin, support, oneTime, exit, total, cumulative });
      }
      const subscriptionTotal = rows.reduce((a, r) => a + r.subscription, 0);
      const quoted = rows[0].seats * v.price * 12 * years;
      return { name: v.name, rows, total: cumulative, discounted, subscriptionTotal, subscriptionShare: cumulative ? subscriptionTotal / cumulative * 100 : null, perSeatMonth: seatMonths ? cumulative / seatMonths : null, quoted, hiddenGap: cumulative - quoted };
    },
    compare(vendors, shared) {
      const results = vendors.map(v => Tco.vendor(v, shared));
      const ranked = [...results].sort((a, b) => a.total - b.total);
      // First year from which the overall cheapest option stays cheaper on a cumulative basis than the runner-up.
      let crossover = null;
      if (ranked.length > 1) {
        const [a, b] = ranked;
        for (let i = a.rows.length - 1; i >= 0; i--) { if (a.rows[i].cumulative <= b.rows[i].cumulative) crossover = i + 1; else break; }
      }
      return { results, cheapest: ranked[0], runnerUp: ranked[1] || null, savings: ranked[1] ? ranked[1].total - ranked[0].total : null, crossover };
    }
  };

  // Software RFP document and weighted vendor scorecard.
  const Rfp = {
    CATEGORIES: {
      'help-desk': ['Help desk software', ['Shared inbox and ticket creation from email, chat, web forms and phone', 'Ticket assignment, priorities, SLAs and escalation rules', 'Knowledge base with internal and public articles', 'Self-service portal for end users', 'Reporting on volume, first response, resolution time and satisfaction', 'Automation for routing, tagging and canned replies', 'AI features for drafting, summarizing or deflecting tickets, with controls']],
      'document-management': ['Document management software', ['Folder and metadata structure, search and full-text indexing', 'Version control, check-in and check-out, and audit history', 'Permissions by user, group, folder and document', 'Retention schedules, legal hold and records management', 'External sharing with expiry and access controls', 'Approval and review workflows', 'Scanning, OCR and email capture']],
      'inventory': ['Inventory management software', ['Stock levels across locations, bins and warehouses', 'Purchase orders, receiving and supplier records', 'Barcode scanning and mobile app use', 'Reorder points, low-stock alerts and forecasting', 'Lot, batch and serial number tracking', 'Sync with sales channels, point of sale and accounting', 'Inventory valuation and stock movement reports']],
      'workflow-automation': ['Workflow automation software', ['Visual builder with branching, loops and data transformation', 'Connectors for the applications in scope, including premium connectors', 'Error handling, retries, alerts and run history', 'Approvals, forms and human-in-the-loop steps', 'Environments, versioning and change control', 'Credential management and service accounts', 'Usage limits and the billing unit (tasks, runs, credits or bots)']],
      'business-intelligence': ['Business intelligence software', ['Connections to the data sources in scope', 'Semantic layer or shared metric definitions', 'Dashboard building for analysts and business users', 'Row-level security and governed sharing', 'Scheduled reports, alerts and embedding', 'Performance on the expected data volumes', 'AI or natural-language query features, with controls']],
      'data-integration': ['Data integration software', ['Connectors for the sources and destinations in scope', 'Batch, incremental and change data capture options', 'Transformation support (in-tool or with dbt or SQL)', 'Schema change handling and data quality checks', 'Monitoring, alerting and lineage', 'Deployment model: cloud, hybrid or self-hosted', 'Pricing unit (rows, credits, compute) at expected volume']],
      'password-manager': ['Company password manager', ['Shared vaults, collections and granular permissions', 'SSO, SCIM provisioning and directory sync', 'Admin policies for password strength, MFA and sharing', 'Account recovery that does not expose vault contents', 'Activity logs and reporting', 'Browser, desktop and mobile apps for all supported platforms', 'Secrets, passkeys and developer credential support']],
      'other': ['Software', ['Core functions the product must perform', 'User roles and permissions', 'Reporting and exports', 'Mobile and offline use, if needed', 'Administration and configuration', 'Integrations with current systems', 'Roadmap items that affect the decision']]
    },
    CRITERIA: [['fit', 'Functional fit'], ['security', 'Security and privacy'], ['integration', 'Integration and migration'], ['implementation', 'Implementation and support'], ['cost', 'Total cost'], ['vendor', 'Vendor viability and contract terms']],
    score(weights, vendors) {
      const total = Object.values(weights).reduce((a, b) => a + b, 0);
      const results = vendors.map(v => {
        let sum = 0; const parts = {};
        for (const [key] of Rfp.CRITERIA) { const w = total ? weights[key] / total : 0; parts[key] = (v.scores[key] || 0) * w; sum += parts[key]; }
        sum = Math.round(sum * 1000) / 1000;
        return { name: v.name, weighted: sum, percent: sum / 5 * 100, parts };
      }).sort((a, b) => b.weighted - a.weighted);
      return { totalWeight: total, results, margin: results.length > 1 ? Math.round((results[0].weighted - results[1].weighted) * 1000) / 1000 : null };
    },
    markdown({ org, category, project, users, deadline, decision, contact, budget, weights }) {
      const [label, functions] = Rfp.CATEGORIES[category] || Rfp.CATEGORIES.other;
      const total = Object.values(weights).reduce((a, b) => a + b, 0) || 1;
      const L = [];
      const who = org || 'Our organization';
      L.push(`# Request for Proposal: ${project || label}`, '', `**Issued by:** ${who}`);
      if (deadline) L.push(`**Response deadline:** ${deadline}`);
      if (decision) L.push(`**Target decision date:** ${decision}`);
      if (contact) L.push(`**Contact for questions:** ${contact}`);
      L.push('', '## 1. Purpose and Outcomes', '', `${who} is seeking proposals for ${label.toLowerCase()}${users ? ` for about ${users} users` : ''}. Describe how your product will help us achieve these outcomes:`, '', '- [Outcome 1, for example faster response times]', '- [Outcome 2]', '- [Outcome 3]');
      L.push('', '## 2. Users and Scope', '', `- Number of users: ${users || '[number]'}`, '- User groups and roles: [list]', '- Locations, languages and time zones: [list]', '- Systems this product will replace: [list]');
      L.push('', '## 3. Functional Requirements', '', 'For each item, state whether it is standard, configurable, available at extra cost, on the roadmap, or not supported. Name the plan or edition that includes it.', '', '| Requirement | Must have or nice to have | Vendor response |', '|---|---|---|');
      for (const f of functions) L.push(`| ${f} | [Must / Nice] | |`);
      L.push('', '## 4. Security and Privacy', '', '- Current SOC 2 Type II, ISO 27001 or equivalent reports, and how to obtain them', '- Encryption in transit and at rest, and key management options', '- SSO (SAML or OIDC), MFA enforcement and SCIM provisioning', '- Data residency options and the regions where customer data is stored', '- Subprocessors, and how customers are told about changes', '- Incident notification commitments and the last three years of material security incidents', '- How customer data is used to train or improve AI features, and how to opt out');
      L.push('', '## 5. Integration and Migration', '', '- Native integrations and API coverage for: [list current systems]', '- API rate limits, webhooks and authentication methods', '- Migration approach, tools and services for existing data', '- Data that cannot be migrated, and known limits');
      L.push('', '## 6. Implementation and Support', '', '- Proposed implementation plan, timeline and customer responsibilities', '- Training options for administrators and end users', '- Support channels, hours, response-time commitments and escalation', '- Customer success or account management included in the price');
      L.push('', '## 7. Pricing', '', `Provide a three-year cost breakdown${budget ? ` (our planning budget is ${budget})` : ''}:`, '', '- Price per user or unit, minimum commitments and billing terms', '- Implementation, migration, training and premium support fees', '- Add-ons and usage-based charges at our expected volumes', '- Price increase caps at renewal', '- Discounts for term length or volume');
      L.push('', '## 8. Contract Terms', '', '- Standard agreement, data processing agreement and service level agreement', '- Uptime commitment, service credits and how they are claimed', '- Termination rights, notice periods and auto-renewal terms', '- Data export format and timing at the end of the contract, and deletion confirmation', '- Liability caps and insurance');
      L.push('', '## 9. Evaluation Criteria', '', 'Proposals will be scored from 1 to 5 on each criterion, weighted as follows:', '', '| Criterion | Weight |', '|---|---|');
      for (const [key, name] of Rfp.CRITERIA) L.push(`| ${name} | ${Math.round(weights[key] / total * 100)}% |`);
      L.push('', 'Shortlisted vendors may be asked for a demonstration using our scenarios, reference customers and a trial.');
      L.push('', '## 10. Response Instructions', '', `- Submit your response${deadline ? ` by ${deadline}` : ''}${contact ? ` to ${contact}` : ''}`, '- Answer each section in order and keep the requirement table format', '- Send questions in writing; answers will be shared with all respondents', '- This RFP does not commit us to purchase');
      return L.join('\n') + '\n';
    }
  };

  // Cloud planning estimate from entered rates. Tiered egress uses [tier size in GB, $ per GB].
  const Cloud = {
    egress(gb, tiers, freeGb = 0) {
      let left = Math.max(0, gb - freeGb), cost = 0;
      for (const [size, rate] of tiers) { const used = Math.min(left, size); cost += used * rate; left -= used; if (left <= 0) break; }
      return cost;
    },
    estimate(i) {
      const hours = i.hours ?? 730, disc = 1 - (i.commitPct || 0) / 100;
      const computeAt = h => (i.instances || 0) * (i.hourly || 0) * h * disc;
      const compute = computeAt(hours);
      const storage = (i.blockGb || 0) * (i.blockRate || 0) + (i.snapGb || 0) * (i.snapRate || 0) + (i.objectGb || 0) * (i.objectRate || 0);
      const database = i.database || 0;
      const egress = i.egressTiers ? Cloud.egress(i.egressGb || 0, i.egressTiers, i.egressFreeGb || 0) : (i.egressGb || 0) * (i.egressRate || 0);
      const network = egress + (i.lbs || 0) * ((i.lbHourly || 0) + (i.lcus || 0) * (i.lcuHourly || 0)) * 730 + (i.ips || 0) * (i.ipHourly || 0) * 730;
      const operations = (i.logsGb || 0) * (i.logsRate || 0) + (i.otherOps || 0);
      const base = compute + storage + database + network + operations;
      const support = base * (i.supportPct || 0) / 100;
      const total = base + support;
      let scheduled = null;
      if (i.scheduledHours > 0 && i.scheduledHours < hours) {
        const sc = computeAt(i.scheduledHours);
        const t2 = (base - compute + sc) * (1 + (i.supportPct || 0) / 100);
        scheduled = { compute: sc, total: t2, saving: total - t2 };
      }
      return { compute, storage, database, network, egress, operations, support, total, annual: total * 12, perUser: i.users ? total / i.users : null, scheduled };
    }
  };

  // CI/CD cost estimate for one monthly workload across hosted providers.
  // os: linux | windows | macos; vcpu: 2 | 4 | 8 (macOS uses each provider's standard machine).
  const Cicd = {
    estimate(P, { minutes, os, vcpu, concurrency = 1, cacheGb = 0, githubPlan = 'team', gitlabTier = 'premium' }) {
      const key = os === 'macos' ? 'std' : vcpu;
      const out = [];
      const gh = P.github, ghRate = gh.rates[os]?.[key];
      if (ghRate === undefined) out.push({ id: 'github', name: 'GitHub Actions', available: false, reason: 'No GitHub-hosted runner of this size' });
      else if (os !== 'macos' && vcpu > 2 && !gh.larger.includes(githubPlan)) out.push({ id: 'github', name: 'GitHub Actions', available: false, reason: 'Larger runners need GitHub Team or Enterprise' });
      else {
        const usage = minutes * ghRate, included = gh.included[githubPlan], compute = Math.max(0, usage - included);
        const storage = Math.max(0, cacheGb - gh.cacheFreeGb) * gh.cachePerGb;
        const limit = os === 'macos' ? gh.macConcurrency[githubPlan] : gh.concurrency[githubPlan];
        out.push({ id: 'github', name: 'GitHub Actions', available: true, base: 0, usage, included, compute, storage, total: compute + storage, limit, overLimit: concurrency > limit });
      }
      const gl = P.gitlab, factor = gl.factors[os]?.[key];
      if (factor === undefined) out.push({ id: 'gitlab', name: 'GitLab CI/CD', available: false, reason: 'No GitLab-hosted runner of this size' });
      else if (gitlabTier === 'free' && (gl.paidOnly[os] || []).includes(key)) out.push({ id: 'gitlab', name: 'GitLab CI/CD', available: false, reason: 'This runner needs GitLab Premium or Ultimate' });
      else {
        const used = minutes * factor, included = gl.included[gitlabTier], extra = Math.max(0, used - included);
        const packs = Math.ceil(extra / gl.packMinutes), compute = packs * gl.packPrice;
        out.push({ id: 'gitlab', name: 'GitLab CI/CD', available: true, base: 0, computeMinutes: used, included, packs, compute, storage: 0, storageModeled: false, total: compute, limit: null, overLimit: false });
      }
      const cc = P.circleci, cpm = cc.credits[os]?.[key];
      if (cpm === undefined) out.push({ id: 'circleci', name: 'CircleCI', available: false, reason: 'No CircleCI resource class of this size' });
      else {
        const storageCredits = Math.max(0, cacheGb - cc.storageFreeGb) * cc.storageCreditsPerGb;
        const credits = minutes * cpm + storageCredits, blocks = Math.ceil(Math.max(0, credits - cc.includedCredits) / cc.blockCredits);
        const extra = blocks * cc.blockPrice, limit = os === 'macos' ? cc.macConcurrency : cc.concurrency;
        out.push({ id: 'circleci', name: 'CircleCI', available: true, base: cc.base, credits, blocks, compute: extra, storage: 0, total: cc.base + extra, limit, overLimit: concurrency > limit, freeEligible: credits <= cc.includedCredits && concurrency <= cc.freeConcurrency && os !== 'macos' });
      }
      const d = P.depot;
      if (os === 'windows' || (os === 'linux' && !d.linux.includes(vcpu))) out.push({ id: 'depot', name: 'Depot CI', available: false, reason: os === 'windows' ? 'Depot CI has no Windows sandboxes' : 'No Depot sandbox of this size' });
      else {
        const perVcpuMinute = d.perVcpuSecond * 60, usage = os === 'macos' ? minutes * d.macPerMinute : minutes * vcpu * perVcpuMinute;
        const included = d.includedMinutes * d.includedVcpu * perVcpuMinute, compute = Math.max(0, usage - included);
        out.push({ id: 'depot', name: 'Depot CI', available: true, base: d.base, usage, included, compute, storage: 0, storageModeled: false, total: d.base + compute, limit: null, overLimit: false });
      }
      const priced = out.filter(r => r.available);
      const cheapest = priced.length ? priced.reduce((a, b) => (b.total < a.total ? b : a)) : null;
      return { providers: out, cheapest };
    }
  };

  root.StackRowFormulas = { Cicd, Cloud, Rfp, Tco, ApiGateway, AiRoi, Automation, Markup, Base, Raid, Transfer, Bandwidth, Roi, Cpm, Roas, Significance, Valuation, Tokens, Subnet, Margin, Employee, Runway, Billable };
})(typeof window !== 'undefined' ? window : globalThis);
