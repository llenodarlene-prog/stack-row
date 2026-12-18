<?php
// Stack Row calculators for the MCP server's run_calculator tool. Each entry
// repeats the math of the website version in src/scripts/tool-formulas.js;
// tests/mcp-calculators.test.mjs runs both on the same inputs and fails if any
// result differs. Keys match the tool page slugs in /mcp/data.json.
// Inputs are [min, max, 'label'] with optional 'default', 'integer' or 'choices'.
declare(strict_types=1);

// Guards let the file be loaded more than once (the server and tests both require it).
if (!defined('SR_MONEY')) define('SR_MONEY', 1e12);
if (!function_exists('sr_rate')) {
function sr_rate(float $part, float $whole): ?float { return $whole > 0 ? ($part / $whole) * 100 : null; }

// Abramowitz and Stegun 7.1.26 approximation of erf, as on the website.
function sr_normal_cdf(float $x): float {
    $t = 1 / (1 + 0.3275911 * abs($x) / M_SQRT2);
    $y = 1 - (((((1.061405429 * $t - 1.453152027) * $t) + 1.421413741) * $t - 0.284496736) * $t + 0.254829592) * $t * exp(-($x * $x) / 2);
    return $x >= 0 ? (1 + $y) / 2 : (1 - $y) / 2;
}
}

return [
    'roi-calculator' => [
        'name' => 'ROI Calculator', 'url' => '/tools/roi-calculator/',
        'summary' => 'gain, ROI % and annualized ROI from an amount invested and its final value',
        'inputs' => ['cost' => [0, SR_MONEY, 'amount invested'], 'value' => [0, SR_MONEY, 'final value'], 'years' => [0, 100, 'years held', 'default' => 0]],
        'run' => function (array $o): array {
            $gain = $o['value'] - $o['cost'];
            return ['gain' => $gain, 'roi' => sr_rate($gain, $o['cost']),
                'annualized' => $o['cost'] > 0 && $o['value'] >= 0 && $o['years'] > 0 ? (($o['value'] / $o['cost']) ** (1 / $o['years']) - 1) * 100 : null];
        },
    ],
    'profit-margin-calculator' => [
        'name' => 'Profit Margin Calculator', 'url' => '/tools/profit-margin-calculator/',
        'summary' => 'gross, operating and net profit and margins from revenue and costs',
        'inputs' => ['revenue' => [0, SR_MONEY, 'revenue'], 'cogs' => [0, SR_MONEY, 'cost of goods sold'], 'opex' => [0, SR_MONEY, 'operating expenses', 'default' => 0],
            'interest' => [0, SR_MONEY, 'interest', 'default' => 0], 'taxes' => [0, SR_MONEY, 'taxes', 'default' => 0]],
        'run' => function (array $o): array {
            $gross = $o['revenue'] - $o['cogs']; $operating = $gross - $o['opex']; $net = $operating - $o['interest'] - $o['taxes'];
            $pct = fn(float $v) => $o['revenue'] ? ($v / $o['revenue']) * 100 : null;
            return ['gross' => $gross, 'operating' => $operating, 'net' => $net, 'grossMargin' => $pct($gross), 'operatingMargin' => $pct($operating), 'netMargin' => $pct($net)];
        },
    ],
    'markup-calculator' => [
        'name' => 'Markup Calculator', 'url' => '/tools/markup-calculator/',
        'summary' => 'selling price, profit, markup and margin from a cost plus a markup %, a selling price or a target margin %, with discount, tax and quantity',
        'inputs' => ['mode' => [0, 0, 'markup, price or margin', 'choices' => ['markup', 'price', 'margin']], 'cost' => [0, SR_MONEY, 'unit cost'],
            'markup' => [0, 100000, 'markup % (mode markup)', 'default' => 0], 'price' => [0, SR_MONEY, 'selling price (mode price)', 'default' => 0],
            'margin' => [0, 99.99, 'margin % (mode margin)', 'default' => 0], 'quantity' => [1, 1e9, 'units', 'default' => 1, 'integer' => true],
            'discount' => [0, 100, 'discount %', 'default' => 0], 'tax' => [0, 100, 'sales tax %', 'default' => 0]],
        'run' => function (array $o): array {
            $cost = $o['cost']; $selling = $o['price'];
            if ($o['mode'] === 'markup') $selling = $cost * (1 + $o['markup'] / 100);
            if ($o['mode'] === 'margin') $selling = $cost / (1 - $o['margin'] / 100);
            $profit = $selling - $cost; $discounted = $selling * (1 - $o['discount'] / 100); $discountedProfit = $discounted - $cost; $taxAmount = $discounted * ($o['tax'] / 100);
            return ['price' => $selling, 'profit' => $profit, 'markup' => sr_rate($profit, $cost), 'margin' => sr_rate($profit, $selling), 'discounted' => $discounted,
                'discountedProfit' => $discountedProfit, 'discountedMargin' => sr_rate($discountedProfit, $discounted), 'taxAmount' => $taxAmount,
                'customerPrice' => $discounted + $taxAmount, 'totalRevenue' => $discounted * $o['quantity'], 'totalCost' => $cost * $o['quantity'], 'totalProfit' => $discountedProfit * $o['quantity']];
        },
    ],
    'roas-calculator' => [
        'name' => 'ROAS Calculator', 'url' => '/tools/roas-calculator/',
        'summary' => 'return on ad spend, break-even ROAS and profit after ads from ad revenue, spend and gross margin',
        'inputs' => ['revenue' => [0, SR_MONEY, 'revenue from ads'], 'spend' => [0, SR_MONEY, 'ad spend'], 'margin' => [0, 100, 'gross margin % (0 if unknown)', 'default' => 0]],
        'run' => function (array $o): array {
            $margin = $o['margin'] > 0 ? $o['margin'] : null;
            $roas = $o['spend'] > 0 ? $o['revenue'] / $o['spend'] : null;
            $breakEven = $margin ? 100 / $margin : null;
            $gross = $margin !== null ? $o['revenue'] * ($margin / 100) : null;
            return ['roas' => $roas, 'roasPct' => $roas === null ? null : $roas * 100, 'breakEven' => $breakEven, 'profitAfterAds' => $gross === null ? null : $gross - $o['spend'],
                'aboveBreakEven' => $breakEven === null || $roas === null ? null : $roas >= $breakEven];
        },
    ],
    'burn-rate-calculator' => [
        'name' => 'Burn Rate and Runway Calculator', 'url' => '/tools/burn-rate-calculator/',
        'summary' => 'gross and net monthly burn and months of runway, with optional monthly revenue and expense growth',
        'inputs' => ['cash' => [0, SR_MONEY, 'cash balance'], 'expenses' => [0, SR_MONEY, 'monthly expenses'], 'revenue' => [0, SR_MONEY, 'monthly revenue', 'default' => 0],
            'revenueGrowth' => [-50, 100, 'monthly revenue growth %', 'default' => 0], 'expenseGrowth' => [-50, 100, 'monthly expense growth %', 'default' => 0]],
        'run' => function (array $o): array {
            $balance = $o['cash']; $rev = $o['revenue']; $exp = $o['expenses']; $out = null;
            for ($m = 1; $m <= 120; $m++) {
                $net = $rev - $exp; $balance += $net;
                if ($balance < 0) { $out = ['month' => $m, 'net' => $net, 'balance' => $balance]; break; }
                $rev *= 1 + $o['revenueGrowth'] / 100; $exp *= 1 + $o['expenseGrowth'] / 100;
            }
            $runway = $out ? $out['month'] - 1 + ($out['balance'] - $out['net'] == 0 ? 0 : ($out['balance'] - $out['net']) / -$out['net']) : null;
            return ['grossBurn' => $o['expenses'], 'netBurn' => $o['expenses'] - $o['revenue'], 'runway' => $runway, 'profitable' => $out === null];
        },
    ],
    'billable-hours-calculator' => [
        'name' => 'Billable Hours Calculator', 'url' => '/tools/billable-hours-calculator/',
        'summary' => 'available and billable hours per year and the hourly rate needed to reach a target income',
        'inputs' => ['weeklyHours' => [0, 168, 'hours worked per week'], 'weeks' => [0, 52, 'working weeks per year'], 'utilization' => [0, 100, 'billable share %'],
            'income' => [0, SR_MONEY, 'target annual income'], 'expenses' => [0, SR_MONEY, 'annual business expenses', 'default' => 0], 'taxPct' => [0, 90, 'tax set-aside %', 'default' => 0]],
        'run' => function (array $o): array {
            $available = $o['weeklyHours'] * $o['weeks']; $billable = $available * ($o['utilization'] / 100);
            $needed = ($o['income'] + $o['expenses']) / (1 - $o['taxPct'] / 100);
            return ['available' => $available, 'billable' => $billable, 'nonBillable' => $available * (1 - $o['utilization'] / 100), 'needed' => $needed, 'rate' => $billable ? $needed / $billable : null];
        },
    ],
    'employee-cost-calculator' => [
        'name' => 'Employee Cost Calculator', 'url' => '/tools/employee-cost-calculator/',
        'summary' => 'fully loaded annual cost of a US employee with 2026 federal employer payroll taxes, state unemployment, benefits and overhead',
        'inputs' => ['wages' => [0, SR_MONEY, 'annual wages'], 'stateUiRate' => [0, 20, 'state unemployment rate %', 'default' => 0], 'stateUiBase' => [0, SR_MONEY, 'state unemployment wage base (0 = all wages)', 'default' => 0],
            'health' => [0, SR_MONEY, 'monthly health premium', 'default' => 0], 'retirementPct' => [0, 100, 'retirement match %', 'default' => 0],
            'otherBenefits' => [0, SR_MONEY, 'other annual benefits', 'default' => 0], 'overhead' => [0, SR_MONEY, 'annual overhead', 'default' => 0], 'hours' => [0, 8784, 'paid hours per year', 'default' => 2080]],
        'run' => function (array $o): array {
            $w = $o['wages'];
            $ss = min($w, 184500) * 0.062; $medicare = $w * 0.0145; $futa = min($w, 7000) * 0.006;
            $sui = min($w, $o['stateUiBase'] ?: $w) * ($o['stateUiRate'] / 100);
            $taxes = $ss + $medicare + $futa + $sui; $retirement = $w * ($o['retirementPct'] / 100);
            $benefits = $o['health'] * 12 + $retirement + $o['otherBenefits']; $total = $w + $taxes + $benefits + $o['overhead'];
            return ['ss' => $ss, 'medicare' => $medicare, 'futa' => $futa, 'sui' => $sui, 'taxes' => $taxes, 'retirement' => $retirement, 'benefits' => $benefits, 'total' => $total,
                'monthly' => $total / 12, 'hourly' => $o['hours'] ? $total / $o['hours'] : null, 'multiplier' => $w ? $total / $w : null];
        },
    ],
    'statistical-significance-calculator' => [
        'name' => 'A/B Test Statistical Significance Calculator', 'url' => '/tools/statistical-significance-calculator/',
        'summary' => 'two-proportion z-test: conversion rates, uplift, p-value, significance and confidence interval for an A/B test',
        'inputs' => ['visitorsA' => [1, 1e12, 'visitors A', 'integer' => true], 'conversionsA' => [0, 1e12, 'conversions A', 'integer' => true],
            'visitorsB' => [1, 1e12, 'visitors B', 'integer' => true], 'conversionsB' => [0, 1e12, 'conversions B', 'integer' => true],
            'confidence' => [90, 99, 'confidence level: 90, 95 or 99', 'default' => 95, 'integer' => true], 'sides' => [1, 2, '1 or 2 tailed', 'default' => 2, 'integer' => true]],
        'run' => function (array $o): array {
            $z2 = [90 => 1.6448536, 95 => 1.959964, 99 => 2.5758293]; $z1 = [90 => 1.2815516, 95 => 1.6448536, 99 => 2.3263479];
            $conf = (int) $o['confidence'];
            if (!isset($z2[$conf])) throw new InvalidArgumentException('confidence must be 90, 95 or 99');
            if ($o['conversionsA'] > $o['visitorsA'] || $o['conversionsB'] > $o['visitorsB']) throw new InvalidArgumentException('conversions cannot exceed visitors');
            [$va, $ca, $vb, $cb] = [$o['visitorsA'], $o['conversionsA'], $o['visitorsB'], $o['conversionsB']];
            $pA = $ca / $va; $pB = $cb / $vb; $pooled = ($ca + $cb) / ($va + $vb);
            $se = sqrt($pooled * (1 - $pooled) * (1 / $va + 1 / $vb));
            $z = $se > 0 ? ($pB - $pA) / $se : 0.0;
            $p = (int) $o['sides'] === 2 ? 2 * (1 - sr_normal_cdf(abs($z))) : 1 - sr_normal_cdf($z);
            $seDiff = sqrt(($pA * (1 - $pA)) / $va + ($pB * (1 - $pB)) / $vb); $diff = $pB - $pA;
            $small = min($ca, $va - $ca, $cb, $vb - $cb) < 5;
            return ['rateA' => $pA * 100, 'rateB' => $pB * 100, 'uplift' => $pA > 0 ? ($diff / $pA) * 100 : null, 'diff' => $diff * 100, 'z' => $z, 'p' => $p,
                'significant' => $p < 1 - $conf / 100, 'ciLow' => ($diff - $z2[$conf] * $seDiff) * 100, 'ciHigh' => ($diff + $z2[$conf] * $seDiff) * 100,
                'smallCells' => $small, 'criticalZ' => (int) $o['sides'] === 2 ? $z2[$conf] : $z1[$conf]];
        },
    ],
    'raid-calculator' => [
        'name' => 'RAID Calculator', 'url' => '/tools/raid-calculator/',
        'summary' => 'usable capacity, efficiency, fault tolerance and write penalty for RAID 0, 1, 5, 6, 10, 50, 60 or JBOD',
        'inputs' => ['level' => [0, 0, 'RAID level', 'choices' => ['0', '1', '5', '6', '10', '50', '60', 'jbod']], 'disks' => [1, 1000, 'number of disks', 'integer' => true],
            'size' => [0, 1e6, 'disk size in TB'], 'spares' => [0, 999, 'hot spares', 'default' => 0, 'integer' => true], 'groups' => [2, 500, 'groups (RAID 50/60)', 'default' => 2, 'integer' => true]],
        'run' => function (array $o): array {
            $lv = $o['level']; $n = (int) ($o['disks'] - $o['spares']); $g = (int) $o['groups'];
            $min = ['0' => 2, '1' => 2, '5' => 3, '6' => 4, '10' => 4, '50' => 6, '60' => 8, 'jbod' => 1][$lv];
            if ($o['spares'] >= $o['disks']) throw new InvalidArgumentException('Leave at least one disk for the array after hot spares.');
            if ($n < $min) throw new InvalidArgumentException("This RAID level needs at least $min active disks.");
            if ($lv === '10' && $n % 2) throw new InvalidArgumentException('RAID 10 needs an even number of active disks.');
            if ($lv === '50' || $lv === '60') {
                $gm = $lv === '50' ? 3 : 4;
                if ($n % $g) throw new InvalidArgumentException("Active disks must divide evenly into $g groups.");
                if ($n / $g < $gm) throw new InvalidArgumentException("Each group needs at least $gm disks.");
            }
            [$data, $tol, $read, $pen] = match ($lv) {
                '0' => [$n, [0, 0], $n, 1], '1' => [1, [$n - 1, $n - 1], $n, $n], '5' => [$n - 1, [1, 1], $n, 4], '6' => [$n - 2, [2, 2], $n, 6],
                '10' => [$n / 2, [1, $n / 2], $n, 2], '50' => [$n - $g, [1, $g], $n, 4], '60' => [$n - 2 * $g, [2, 2 * $g], $n, 6], 'jbod' => [$n, [0, 0], 1, 1],
            };
            $raw = $o['disks'] * $o['size']; $usable = $data * $o['size'];
            return ['active' => $n, 'dataDisks' => $data, 'raw' => $raw, 'usable' => $usable, 'usableTib' => $usable * 1e12 / 1024 ** 4,
                'redundancy' => ($n - $data) * $o['size'], 'spareCapacity' => $o['spares'] * $o['size'], 'efficiency' => sr_rate($usable, $raw),
                'guaranteed' => $tol[0], 'best' => $tol[1], 'readFactor' => $read, 'writePenalty' => $pen];
        },
    ],
    'download-time-calculator' => [
        'name' => 'Download Time Calculator', 'url' => '/tools/download-time-calculator/',
        'summary' => 'how long a file takes to transfer at a given connection speed, after protocol overhead',
        'inputs' => ['sizeGB' => [0, 1e9, 'file size in GB (decimal)'], 'speedMbps' => [0.001, 1e7, 'connection speed in Mbps'], 'overhead' => [0, 90, 'protocol overhead %', 'default' => 0]],
        'run' => function (array $o): array {
            $seconds = $o['sizeGB'] * 1e9 * 8 / ($o['speedMbps'] * 1e6 * (1 - $o['overhead'] / 100));
            return ['seconds' => $seconds, 'minutes' => $seconds / 60, 'hours' => $seconds / 3600];
        },
    ],
    'cpm-calculator' => [
        'name' => 'CPM Calculator', 'url' => '/tools/cpm-calculator/',
        'summary' => 'cost per thousand impressions, plus click-through rate, cost per click, cost per acquisition and conversion rate',
        'inputs' => ['cost' => [0, SR_MONEY, 'campaign cost'], 'impressions' => [0, 1e13, 'impressions', 'integer' => true],
            'clicks' => [0, 1e13, 'clicks', 'default' => 0, 'integer' => true], 'conversions' => [0, 1e13, 'conversions', 'default' => 0, 'integer' => true]],
        'run' => function (array $o): array {
            [$c, $i, $k, $v] = [$o['cost'], $o['impressions'], $o['clicks'], $o['conversions']];
            return ['cpm' => $i > 0 ? $c / $i * 1000 : null, 'ctr' => $i > 0 && $k ? $k / $i * 100 : null, 'cpc' => $k ? $c / $k : null,
                'cpa' => $v ? $c / $v : null, 'conversionRate' => $k && $v ? $v / $k * 100 : null];
        },
    ],
    'business-valuation-calculator' => [
        'name' => 'Business Valuation Calculator (DCF)', 'url' => '/tools/business-valuation-calculator/',
        'summary' => 'a simplified discounted cash flow value: present value of forecast cash flows plus a terminal value. An estimate, not an appraisal',
        'inputs' => ['cashFlow' => [-SR_MONEY, SR_MONEY, 'current annual free cash flow'], 'growth' => [-50, 100, 'annual growth % during the forecast'],
            'discount' => [0, 100, 'discount rate %'], 'years' => [1, 30, 'forecast years', 'integer' => true], 'terminalGrowth' => [-10, 20, 'terminal growth %']],
        'run' => function (array $o): array {
            $r = $o['discount'] / 100; $g = $o['growth'] / 100; $tg = $o['terminalGrowth'] / 100;
            if ($r <= $tg) throw new InvalidArgumentException('The discount rate must be higher than the terminal growth rate.');
            $pv = 0; $cf = $o['cashFlow'];
            for ($y = 1; $y <= $o['years']; $y++) { $cf *= 1 + $g; $pv += $cf / (1 + $r) ** $y; }
            $terminal = $cf * (1 + $tg) / ($r - $tg); $tpv = $terminal / (1 + $r) ** $o['years'];
            return ['pv' => $pv, 'terminal' => $terminal, 'terminalPv' => $tpv, 'total' => $pv + $tpv, 'terminalShare' => $tpv / ($pv + $tpv) * 100];
        },
    ],
    'ai-roi-calculator' => [
        'name' => 'AI ROI Calculator', 'url' => '/tools/ai-roi-calculator/',
        'summary' => 'first-year value, cost, net value, ROI and payback of an AI tool rollout from time saved, after rework, review and ramp-up',
        'inputs' => ['users' => [0, 1e7, 'licensed users'], 'adoptionPct' => [0, 100, 'active adoption %'], 'hoursPerWeek' => [0, 80, 'hours per user per week on affected tasks'],
            'weeks' => [1, 52, 'working weeks per year', 'default' => 48], 'changePct' => [-100, 100, 'time saved on those tasks %'], 'reworkPct' => [0, 100, 'saved time lost to rework %', 'default' => 0],
            'reviewHoursPerWeek' => [0, 1e5, 'team review hours per week', 'default' => 0], 'rate' => [0, 1e5, 'loaded hourly cost'],
            'licensePerUserMonth' => [0, 1e5, 'license per user per month', 'default' => 0], 'usagePerMonth' => [0, SR_MONEY, 'usage fees per month', 'default' => 0],
            'implementation' => [0, SR_MONEY, 'one-time implementation', 'default' => 0], 'trainingPerUser' => [0, 1e6, 'training per user', 'default' => 0], 'rampMonths' => [0, 12, 'ramp-up months', 'default' => 0]],
        'run' => function (array $o): array {
            $active = $o['users'] * $o['adoptionPct'] / 100; $taskHours = $active * $o['hoursPerWeek'] * $o['weeks'];
            $gross = $taskHours * $o['changePct'] / 100; $rework = $gross > 0 ? $gross * $o['reworkPct'] / 100 : 0;
            $review = $o['reviewHoursPerWeek'] * $o['weeks']; $net = $gross - $rework - $review; $value = $net * $o['rate'];
            $recurring = ($o['licensePerUserMonth'] * $o['users'] + $o['usagePerMonth']) * 12; $oneTime = $o['implementation'] + $o['trainingPerUser'] * $o['users'];
            $ramp = min(12, max(0, $o['rampMonths'])); $y1v = $value * (12 - $ramp / 2) / 12; $y1c = $recurring + $oneTime; $nv = $y1v - $y1c;
            $monthlyNet = ($value - $recurring) / 12; $perPoint = ($taskHours * (1 - $o['reworkPct'] / 100) / 100) * $o['rate'];
            return ['active' => $active, 'taskHours' => $taskHours, 'gross' => $gross, 'rework' => $rework, 'review' => $review, 'net' => $net, 'value' => $value,
                'recurring' => $recurring, 'oneTime' => $oneTime, 'yearOneValue' => $y1v, 'yearOneCost' => $y1c, 'netValue' => $nv, 'roi' => $y1c ? $nv / $y1c * 100 : null,
                'steadyNet' => $value - $recurring, 'payback' => $monthlyNet > 0 ? $oneTime / $monthlyNet + $ramp / 2 : null,
                'breakEven' => $perPoint > 0 ? ($recurring + $review * $o['rate']) / $perPoint : null];
        },
    ],
    'workflow-automation-roi-calculator' => [
        'name' => 'Workflow Automation ROI Calculator', 'url' => '/tools/workflow-automation-roi-calculator/',
        'summary' => 'hours returned, annual benefit, multi-year net value, ROI, payback and break-even volume for automating a manual process',
        'inputs' => ['volume' => [0, 1e9, 'items per month'], 'minutes' => [0, 1e4, 'manual minutes per item'], 'rate' => [0, 1e5, 'loaded hourly cost'],
            'automatablePct' => [0, 100, 'share automated %'], 'exceptionPct' => [0, 100, 'automated items needing manual handling %', 'default' => 0],
            'exceptionMinutes' => [0, 1e4, 'minutes per exception', 'default' => 0], 'errorPct' => [0, 100, 'manual error rate %', 'default' => 0],
            'errorCost' => [0, SR_MONEY, 'cost per error', 'default' => 0], 'errorReductionPct' => [0, 100, 'error reduction %', 'default' => 0],
            'software' => [0, SR_MONEY, 'annual software cost', 'default' => 0], 'maintenance' => [0, SR_MONEY, 'annual maintenance', 'default' => 0],
            'implementation' => [0, SR_MONEY, 'one-time implementation', 'default' => 0], 'rampMonths' => [0, 12, 'ramp-up months', 'default' => 0], 'years' => [1, 10, 'years', 'default' => 3, 'integer' => true]],
        'run' => function (array $o): array {
            $items = $o['volume'] * 12; $manualHours = $items * $o['minutes'] / 60; $automated = $items * $o['automatablePct'] / 100;
            $exc = $automated * $o['exceptionPct'] / 100 * $o['exceptionMinutes'] / 60; $hours = $automated * $o['minutes'] / 60 - $exc;
            $errSav = $items * $o['errorPct'] / 100 * $o['errorCost'] * $o['errorReductionPct'] / 100; $benefit = $hours * $o['rate'] + $errSav;
            $running = $o['software'] + $o['maintenance']; $ramp = min(12, max(0, $o['rampMonths'])); $cum = -$o['implementation'];
            for ($y = 1; $y <= $o['years']; $y++) $cum += ($y === 1 ? $benefit * (12 - $ramp / 2) / 12 : $benefit) - $running;
            $totalCost = $o['implementation'] + $running * $o['years']; $monthlyNet = ($benefit - $running) / 12; $perItem = $items ? $benefit / $items : 0;
            return ['items' => $items, 'manualHours' => $manualHours, 'manualCost' => $manualHours * $o['rate'], 'automated' => $automated, 'exceptionHours' => $exc,
                'hoursReturned' => $hours, 'laborValue' => $hours * $o['rate'], 'errorSavings' => $errSav, 'benefit' => $benefit, 'running' => $running, 'net' => $cum,
                'roi' => $totalCost ? $cum / $totalCost * 100 : null, 'payback' => $monthlyNet > 0 ? $o['implementation'] / $monthlyNet + $ramp / 2 : null,
                'breakEvenVolume' => $perItem > 0 ? $running / $perItem / 12 : null];
        },
    ],
    'customer-lifetime-value-calculator' => [
        'name' => 'Customer Lifetime Value Calculator (subscription)', 'url' => '/tools/customer-lifetime-value-calculator/',
        'summary' => 'subscription customer lifetime value from revenue per account, gross margin and monthly churn, with optional expansion, horizon and LTV:CAC',
        'inputs' => ['arpaMonthly' => [0, SR_MONEY, 'monthly revenue per account'], 'marginPct' => [0, 100, 'gross margin %'], 'churnMonthlyPct' => [0, 99.99, 'monthly churn %'],
            'horizonMonths' => [0, 600, 'horizon in months (needed when churn is 0)', 'default' => 0, 'integer' => true], 'expansionMonthlyPct' => [0, 100, 'monthly expansion %', 'default' => 0],
            'cac' => [0, SR_MONEY, 'customer acquisition cost', 'default' => 0]],
        'run' => function (array $o): array {
            $m = $o['arpaMonthly'] * $o['marginPct'] / 100; $c = $o['churnMonthlyPct']; $h = $o['horizonMonths']; $e = $o['expansionMonthlyPct'];
            $need = fn() => throw new InvalidArgumentException('Value never declines with these rates. Enter horizonMonths above zero.');
            if ($e) {
                $g = (1 + $e / 100) * (1 - $c / 100);
                if ($g >= 1) { if (!($h > 0)) $need(); $ltv = 0; for ($t = 0; $t < $h; $t++) $ltv += $m * $g ** $t; $life = $h; }
                else { $ltv = $m / (1 - $g); $life = $c > 0 ? 100 / $c : $h; }
            } elseif ($c <= 0) { if (!($h > 0)) $need(); $ltv = $m * $h; $life = $h; }
            else { $ltv = $m / ($c / 100); $life = 1 / ($c / 100); }
            $cac = $o['cac'];
            return ['monthlyContribution' => $m, 'lifetimeMonths' => $life, 'ltv' => $ltv, 'ltvToCac' => $cac > 0 ? $ltv / $cac : null, 'cacPaybackMonths' => $cac > 0 && $m > 0 ? $cac / $m : null];
        },
    ],
    'arr-mrr-calculator' => [
        'name' => 'ARR and MRR Calculator', 'url' => '/tools/arr-mrr-calculator/',
        'summary' => 'ending MRR and ARR, net new MRR, growth, gross churn, gross revenue retention and net revenue retention for a month',
        'inputs' => ['start' => [0, SR_MONEY, 'starting MRR'], 'newMrr' => [0, SR_MONEY, 'new MRR', 'default' => 0], 'expansion' => [0, SR_MONEY, 'expansion MRR', 'default' => 0],
            'reactivation' => [0, SR_MONEY, 'reactivation MRR', 'default' => 0], 'contraction' => [0, SR_MONEY, 'contraction MRR', 'default' => 0], 'churn' => [0, SR_MONEY, 'churned MRR', 'default' => 0]],
        'run' => function (array $o): array {
            $s = $o['start']; $net = $o['newMrr'] + $o['expansion'] + $o['reactivation'] - $o['contraction'] - $o['churn']; $end = $s + $net; $loss = $o['contraction'] + $o['churn']; $b = $s > 0;
            return ['ending' => $end, 'netNew' => $net, 'endingArr' => $end * 12, 'growthRate' => $b ? $net / $s * 100 : null, 'grossChurnRate' => $b ? $loss / $s * 100 : null,
                'grr' => $b ? min(100, ($s - $loss) / $s * 100) : null, 'nrr' => $b ? ($s + $o['expansion'] + $o['reactivation'] - $loss) / $s * 100 : null, 'lossesExceedStart' => $loss > $s];
        },
    ],
    'uptime-calculator' => [
        'name' => 'Uptime and SLA Calculator', 'url' => '/tools/uptime-calculator/',
        'summary' => 'allowed downtime in seconds per day, week, month, quarter and year for an availability target such as 99.9%',
        'inputs' => ['slaPct' => [0, 100, 'availability target %']],
        'run' => function (array $o): array {
            $down = 1 - $o['slaPct'] / 100; $out = [];
            foreach (['day' => 86400, 'week' => 604800, 'month' => 2629746, 'quarter' => 7889238, 'year' => 31556952] as $k => $s) $out[$k] = $s * $down;
            return $out;
        },
    ],
];
