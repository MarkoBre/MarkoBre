// Pinglog is an AI-assisted project. The demo uses synthetic data, never a live probe.
'use strict';

// Synthetic TEST-NET-1 replies. The profile sparkline uses this same sequence.
const demoTimes = [
  27,28,26,26,27,30,27,29,27,26,25,25,24,25,27,29,
  37,62,91,46,37,29,26,27,27,27,29,27,26,26,25,26,
  29,26,27,25,28,31,53,131,78,44,32,null,29,28,25,24,
  28,26,27,29,28,31,28,26,24,27,28,26,27,26,25,28
];
const demoLog = demoTimes.map(ms => ms === null
  ? 'Request timed out.'
  : 'Reply from 192.0.2.7: bytes=32 time=' + ms + 'ms TTL=55'
).join('\n') + '\nPackets: Sent = 64, Received = 63, Lost = 1 (1% loss)';

function parsePing(log) {
  if (log.length > 240000) throw Error('Paste a shorter run (up to 240,000 characters).');
  const windows = /\b(?:Sent|Gesendet|Poslato)\s*=\s*(\d+)\s*,\s*(?:Received|Empfangen|Primljeno)\s*=\s*(\d+)/i;
  const unix = /^\s*(\d{1,12})\s+packets? transmitted,\s*(\d{1,12})\s+(?:packets? )?received/i;
  const reply = /\b(?:time|zeit|vreme)\s*([=<])\s*(\d{1,9}(?:[.,]\d{1,9})?)\s*ms\b/i;
  const timeout = /request timed out|zeitüberschreitung der anforderung|request timeout for icmp_seq/i;

  // Keep explicit timeouts. A missing sequence number alone might just be a partial paste.
  const samples = [];
  let sent = null, received = null, count = 0, missed = 0, headers = 0;
  let sum = 0, peak = 0, bounded = false, peakBounded = false;
  const mixed = 'Paste just one complete ping run at a time.';
  for (const line of log.split(/\r?\n/)) {
    if (/^\s*(?:Pinging\s|PING\s.+bytes of data)/i.test(line) && ++headers > 1) throw Error(mixed);
    const summary = line.match(unix) || line.match(windows);
    if (summary) {
      if (sent !== null) throw Error(mixed);
      sent = Number(summary[1]);
      received = Number(summary[2]);
      if (!Number.isSafeInteger(sent) || sent < 1 || received > sent) throw Error('Invalid packet counts.');
      continue;
    }
    if (/\(DUP!\)|no answer yet for icmp_seq/i.test(line)) continue;
    if (timeout.test(line)) {
      samples.push(null);
      missed++;
      continue;
    }
    const match = line.match(reply);
    if (!match) continue;
    const ms = Number(match[2].replace(',', '.'));
    const below = match[1] === '<';
    bounded ||= below;
    if (ms > peak || (ms === peak && !below)) peakBounded = below;
    peak = Math.max(peak, ms);
    sum += ms;
    count++;
    samples.push({ms, below});
  }
  if (sent !== null && (received < count || missed > sent - received)) {
    throw Error('The summary and the individual lines disagree. Check for mixed runs.');
  }
  if (!samples.length && received !== 0) {
    throw Error('Include the individual replies with times in ms. A summary alone has no graph.');
  }
  return {
    samples, sent, received, count, missed, bounded, peakBounded,
    mean: count ? sum / count : null,
    peak: count ? peak : null,
    loss: sent === null ? null : (sent - received) / sent * 100
  };
}

if (typeof module !== 'undefined') module.exports = {parsePing, demoLog, demoTimes};
