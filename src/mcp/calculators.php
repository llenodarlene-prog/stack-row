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
];
