const test = require('node:test');
const assert = require('node:assert/strict');
const {parsePing, demoLog, demoTimes} = require('../docs/ping.js');

test('example numbers come from the displayed 64 probe sequence', () => {
  const r = parsePing(demoLog);
  assert.deepEqual(r.samples.map(s => s?.ms ?? null), demoTimes);
  assert.equal(r.count, 63);
  assert.equal(r.missed, 1);
  assert.equal(r.mean.toFixed(1), '32.4');
  assert.equal(r.peak, 131);
  assert.equal(r.loss, 100/64);
});

test('Windows treats a timeout as a gap, never as a zero', () => {
  const r = parsePing('Reply from 192.0.2.7: bytes=32 time=24ms TTL=55\r\nRequest timed out.\r\nReply from 192.0.2.7: bytes=32 time=56ms TTL=55\r\nPackets: Sent = 3, Received = 2, Lost = 1');
  assert.equal(r.mean, 40);
  assert.equal(r.samples[1], null);
  assert.equal(r.loss.toFixed(1), '33.3');
});

test('Linux decimals, duplicates and unprinted loss', () => {
  const r = parsePing('64 bytes from host: icmp_seq=1 ttl=52 time=6.25 ms\n64 bytes from host: icmp_seq=1 ttl=52 time=6.9 ms (DUP!)\n64 bytes from host: icmp_seq=4 ttl=52 time=12,75 ms\n4 packets transmitted, 2 received, 50% packet loss, time 3022ms');
  assert.equal(r.mean, 9.5);
  assert.equal(r.loss, 50);
  assert.equal(r.samples.length, 2);
});

test('less-than times remain upper bounds', () => {
  const r = parsePing('Reply from host: time<1ms\nReply from host: time=2ms');
  assert.equal(r.bounded, true);
  assert.equal(r.peakBounded, false);
  assert.equal(r.mean, 1.5);
  assert.equal(parsePing('time<1ms').peakBounded, true);
});

test('no summary means unknown loss, even with timeouts', () => {
  assert.equal(parsePing('time=1ms\nRequest timed out.').loss, null);
  assert.equal(parsePing('Request timed out.').mean, null);
});

test('no replies and zero loss are separate outcomes', () => {
  const none = parsePing('4 packets transmitted, 0 received, 100% packet loss');
  assert.equal(none.loss, 100);
  assert.equal(none.peak, null);
  assert.equal(parsePing('time=0ms\nSent = 1, Received = 1').loss, 0);
});

test('rejects unrelated text, inconsistent counts, huge or combined logs', () => {
  for (const bad of ['Hello', 'time=bogus ms','1 packets transmitted, 4 received',
    'Sent = 0, Received = 0', 'Sent = 4, Received = 2', 'time=1ms\nSent = 1, Received = 0',
    'Request timed out.\nSent = 1, Received = 1', demoLog + '\n' + demoLog,'x'.repeat(240001)]) {
    assert.throws(() => parsePing(bad));
  }
});
