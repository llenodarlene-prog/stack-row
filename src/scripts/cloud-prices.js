// Example AWS list prices, US East (N. Virginia), from the AWS Price List API
// offer files (AmazonEC2 2026-12-08, AmazonS3 2026-11-29, AWSELB 2026-11-25,
// AmazonVPC 2026-12-04, AmazonCloudWatch 2026-12-08, AWSDataTransfer
// 2026-11-19), checked 2026-12-09. Used only to fill the example; every rate
// stays editable. Update the rates and dates together.
(function (root) {
  'use strict';
  root.StackRowCloudPrices = {
    provider: 'AWS', region: 'US East (N. Virginia)', checked: '2026-12-09',
    source: 'https://aws.amazon.com/ec2/pricing/on-demand/',
    instance: { name: 'm7i.large (2 vCPU, 8 GiB, Linux)', hourly: 0.1008 },
    blockPerGb: 0.08, snapshotPerGb: 0.05, objectPerGb: 0.023,
    egressTiers: [[10240, 0.09], [40960, 0.085], [102400, 0.07], [Infinity, 0.05]], egressFreeGb: 100,
    lbHourly: 0.0225, lcuHourly: 0.008, ipv4Hourly: 0.005, logsPerGb: 0.5
  };
})(typeof window !== 'undefined' ? window : globalThis);
