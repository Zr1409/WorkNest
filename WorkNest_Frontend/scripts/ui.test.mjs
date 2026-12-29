import test from 'node:test';
import assert from 'node:assert/strict';
import { filterLedger, NO_FILTER, isValidTopUp, MAX_TOPUP } from '../src/lib/walletLedger.ts';
import { notificationTarget } from '../src/lib/notificationTarget.ts';
import { rememberReturnTo, takeReturnTo } from '../src/lib/returnTo.ts';
import { checkFaceRegistered } from '../src/lib/faceService.ts';
import { parseChatbotReply, parseJobLine } from '../src/lib/chatbotReply.ts';
import { activeHomeBanners, visibleBannerMedia } from '../src/lib/homeBanners.ts';

const ad = {
  id: 1, status: true, title: 'WorkNest', image: 'https://example.org/banner.webp',
  startTime: '2026-12-20T00:00:00', endTime: '2027-01-06T00:00:00',
};

test('home banners follow the inclusive admin calendar in Vietnam, including the last day', () => {
  const count = timestamp => activeHomeBanners([ad], Date.parse(timestamp)).length;
  assert.equal(count('2026-12-19T16:59:59Z'), 0);
  assert.equal(count('2026-12-19T17:00:00Z'), 1);
  assert.equal(count('2027-01-06T16:59:59.999Z'), 1);
  assert.equal(count('2027-01-06T17:00:00Z'), 0);
});

test('home banners skip inactive, out-of-window and invalid rows without losing valid neighbors', () => {
  const now = Date.parse('2026-12-29T09:00:00+07:00');
  const rows = [
    null, { ...ad, status: false }, { ...ad, status: 'false' },
    { ...ad, startTime: '2026-12-29T09:00:01' }, { ...ad, endTime: '2026-12-29T08:59:59' },
    { ...ad, startTime: 'bad' }, { ...ad, endTime: null },
    ...[undefined, '', '  ', 'null', 'javascript:void(0)', '//example.org/image.jpg'].map(image => ({ ...ad, image })),
    ad,
    { ...ad, id: 2, image: ' /ads/local.png ' },
  ];
  assert.deepEqual(activeHomeBanners(rows, now), [
    { id: 1, title: 'WorkNest', image: ad.image },
    { id: 2, title: 'WorkNest', image: '/ads/local.png' },
  ]);
  assert.deepEqual(activeHomeBanners(null, now), []);
});

test('the hero only uses scheduled artwork and skips repeated images', () => {
  const now = Date.parse('2026-12-29T09:00:00+07:00');
  const image = '/assets/worknest/homepage/hero/freelancer-at-studio-1920.webp';
  const hidden = { ...ad, image, status: false };
  const future = { ...ad, startTime: '2026-12-30' };
  const expired = { ...ad, endTime: '2026-12-28' };
  assert.deepEqual(activeHomeBanners([hidden, future, expired], now), []);
  const visible = { ...ad, id: 3, image };
  const banners = activeHomeBanners([hidden, visible, { ...visible, id: 4 }], now);
  assert.deepEqual(visibleBannerMedia(banners, new Set([image])).images, [
    { id: 3, title: ad.title, image },
  ]);
});

test('home logos follow active banners, ignore broken assets and deduplicate separately from backgrounds', () => {
  const now = Date.parse('2026-12-29T09:00:00+07:00');
  const rows = activeHomeBanners([
    { ...ad, logo: '/one.png', vendor: 'One' },
    { ...ad, id: 2, image: '/second.png', logo: '/one.png' },
    { ...ad, id: 3, logo: ' /two.png ', vendor: 'Two' },
    { ...ad, id: 4, image: '/third.png', logo: '/broken.png' },
    { ...ad, id: 5, image: '/bad-image.png', logo: '/unused.png' },
    { ...ad, id: 6, image: '/fourth.png', logo: '' },
    { ...ad, id: 7, status: false, logo: '/hidden.png' },
  ], now);
  const loaded = new Set([ad.image, '/second.png', '/third.png', '/fourth.png', '/one.png', '/two.png', '/hidden.png', '/unused.png']);
  const { images, logos } = visibleBannerMedia(rows, loaded);
  assert.deepEqual(images.map(item => item.id), [1, 2, 4, 6]);
  assert.deepEqual(logos, [{ src: '/one.png', name: 'One' }, { src: '/two.png', name: 'Two' }]);
  assert.deepEqual(visibleBannerMedia(rows, new Set([ad.image])).logos, []);
  assert.deepEqual(visibleBannerMedia(rows, new Set()), { images: [], logos: [] });
});

test('chatbot keeps the job ID separate from its public code and shows the matching skills', () => {
  const intro = 'Mình tìm thấy 2 việc đang mở phù hợp với Java hoặc Python.';
  const first = '• [API \\[Java\\] Python](/jobs/45) · JOB-2026-000001 · 13.000.000–20.000.000 đ · REMOTE · Java, Python';
  const second = '• [Thiết kế báo cáo](/jobs/80) · #80 · 150.000 đ/giờ · HYBRID – TP.HCM';
  const blocks = parseChatbotReply([intro, first, second].join('\n'));
  assert.equal(blocks[0], intro);
  assert.deepEqual(blocks[1], {
    path: '/jobs/45', title: 'API [Java] Python', code: 'JOB-2026-000001',
    price: '13.000.000–20.000.000 đ', mode: 'REMOTE', location: '', skills: ['Java', 'Python'],
  });
  assert.equal(blocks[2].location, 'TP.HCM');
  assert.equal(blocks[2].price, '150.000 đ/giờ');
  assert.deepEqual(blocks[2].skills, []);
});

test('chatbot only links to local numeric job paths and preserves other replies as text', () => {
  for (const url of ['https://example.com', '//example.com', '/jobs/0', '/jobs/1?x', '/jobs/1/../2', '/admin']) {
    assert.equal(parseJobLine('• [Title](' + url + ') · #1 · 100 đ · REMOTE'), null);
  }
  const reply = 'Tìm thấy 1 việc.\n• JOB-2026-000057 · Công việc · REMOTE\n\nHãy hỏi thêm nhé.';
  assert.deepEqual(parseChatbotReply(reply), [reply]);
});

test('face lookup distinguishes enrollment from verification only on confirmed success', async t => {
  const origin = 'http://localhost:5000';
  const email = 'demo+face@example.invalid';
  const signal = new AbortController().signal;
  const fetch = t.mock.method(globalThis, 'fetch');
  for (const registered of [true, false]) {
    fetch.mock.mockImplementation(async (url, options) => {
      assert.equal(new URL(url).searchParams.get('userId'), email);
      assert.equal(options.signal, signal);
      return Response.json({ success: true, registered });
    });
    assert.equal(await checkFaceRegistered(origin, email, signal), registered);
  }
});

test('face lookup retries a gateway failure once within the same request deadline', async t => {
  const signal = new AbortController().signal;
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ success: true, registered: true }));
  fetch.mock.mockImplementationOnce(async () => new Response(null, { status: 502 }));
  assert.equal(await checkFaceRegistered('http://localhost:5000', 'demo@example.invalid', signal), true);
  assert.equal(fetch.mock.callCount(), 2);
  for (const call of fetch.mock.calls) assert.equal(call.arguments[1].signal, signal);
});

test('a persistent gateway failure or cancelled lookup never authorizes login', async t => {
  const controller = new AbortController();
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 504 }));
  const lookup = () => checkFaceRegistered('http://localhost:5000', 'demo@example.invalid', controller.signal);
  await assert.rejects(lookup(), /504/);
  assert.equal(fetch.mock.callCount(), 2);
  fetch.mock.mockImplementation(async () => {
    controller.abort();
    return new Response(null, { status: 502 });
  });
  await assert.rejects(lookup(), /502/);
  assert.equal(fetch.mock.callCount(), 3);
});

test('an unavailable or invalid face lookup cannot continue login or enrollment', async t => {
  const fetch = t.mock.method(globalThis, 'fetch');
  for (const response of [
    () => Promise.reject(new TypeError('offline')),
    () => Promise.reject(new DOMException('timeout', 'AbortError')),
    () => Response.json({ success: true, registered: false }, { status: 503 }),
    () => Response.json({ success: false, registered: false }),
    () => Response.json({ success: true, registered: 'false' }),
    () => new Response('invalid JSON'),
  ]) {
    fetch.mock.mockImplementation(response);
    await assert.rejects(checkFaceRegistered('http://localhost:5000', 'demo@example.invalid', new AbortController().signal));
  }
});

test('reject external, malformed or ambiguous notice links', () => {
  for (const link of ['https://example.org', '//example.org', ' //example.org', 'a\\b', 'http:\n//example.org', null]) {
    assert.equal(notificationTarget(link), null);
  }
});

test('route legacy notifications according to current role', () => {
  globalThis.localStorage = { getItem: () => JSON.stringify({ role: 'CLIENT' }) };
  assert.equal(notificationTarget('jobs/details'), '/client/posted-jobs');
  globalThis.localStorage = { getItem: () => JSON.stringify({ role: 'FREELANCER' }) };
  assert.equal(notificationTarget('/jobs/details'), '/applications');
  assert.equal(notificationTarget('payments'), '/wallet');
});

test('consume only a valid internal return destination once', () => {
  const entries = new Map();
  globalThis.sessionStorage = {
    getItem: key => entries.get(key), removeItem: key => entries.delete(key),
    setItem: (key, value) => entries.set(key, value),
  };
  rememberReturnTo('//example.org');
  assert.equal(takeReturnTo(), '/');
  rememberReturnTo('/jobs?keyword=React');
  assert.equal(takeReturnTo(), '/jobs?keyword=React');
  assert.equal(takeReturnTo(), '/');
});

test('generic topup validation requires whole amounts within bounds', () => {
  for (const invalid of [NaN, Infinity, -1, 9999, 10000.1, MAX_TOPUP + 1]) assert.equal(isValidTopUp(invalid), false);
  assert.ok(isValidTopUp(10000) && isValidTopUp(MAX_TOPUP));
});

test('ledger combines inclusive local dates with method and status without mutating input', () => {
  const row = { paymentMethod: 'MOMO', status: 'SUCCESS', createdAt: '2026-01-01T23:59:59' };
  const input = [{ ...row, status: 'PENDING' }, row, { ...row, paymentMethod: 'VNPAY' }];
  const result = filterLedger(input, { ...NO_FILTER, method: 'MOMO', status: 'SUCCESS', from: '2026-01-01', to: '2026-01-01' });
  assert.deepEqual(result, [row]);
  assert.equal(input.length, 3);
});

import { callSummary, matchesLastMessage } from '../src/lib/callHistory.ts';

test('call history formats answered, declined and unanswered signals', () => {
  const label = key => key;
  assert.deepEqual(callSummary('[[worknest:call:v1:video:ended:15]]', label),
    { video: true, title: 'chat.callVideo', status: 'ended', detail: '00:15', text: 'chat.callVideo, 00:15' });
  assert.equal(callSummary('[[worknest:call:v1:audio:ended:3661]]', label).text, 'chat.callVoice, 01:01:01');
  assert.equal(callSummary('[[worknest:call:v1:audio:declined:0]]', label).text, 'chat.callVoice, chat.callDeclined');
  for (const media of ['video', 'audio']) {
    const title = media === 'video' ? 'chat.callVideo' : 'chat.callVoice';
    assert.deepEqual(callSummary(`[[worknest:call:v1:${media}:unanswered:0]]`, label), {
      video: media === 'video', title, status: 'unanswered', detail: 'chat.callUnanswered',
      text: `${title}, chat.callUnanswered`,
    });
  }
  assert.equal(callSummary('regular chat', label), null);
  assert.equal(callSummary('[[worknest:call:v1:audio:ended:-5]]', label), null);
});

test('call previews only reuse the sender of the same call, even after repeated calls', () => {
  const content = '[[worknest:call:v1:audio:unanswered:0]]';
  const timestamp = new Date('2026-12-22T20:05:00');
  const message = { content, timestamp: '2026-12-22T20:05:00' };
  assert.equal(matchesLastMessage(content, timestamp, message), true);
  assert.equal(matchesLastMessage(content, timestamp, { content, timestamp }), true);
  assert.equal(matchesLastMessage(content, new Date(timestamp.getTime() + 1000), message), false);
  assert.equal(matchesLastMessage(content.replace('audio', 'video'), timestamp, message), false);
  assert.equal(matchesLastMessage(content, timestamp, undefined), false);
});

test('incoming calls distinguish missed, declined and answered calls in the conversation', () => {
  const incoming = (value, locale = 'vi') => callSummary(`[[worknest:call:v1:${value}]]`, key => key, locale);
  assert.equal(incoming('audio:ended:28').detail, '28 giây');
  assert.equal(incoming('video:ended:3661').detail, '1 giờ 1 phút 1 giây');
  assert.equal(incoming('audio:ended:0', 'en').detail, '0 seconds');
  assert.equal(incoming('audio:unanswered:0').title, 'chat.missedVoice');
  assert.equal(incoming('video:unanswered:0').title, 'chat.missedVideo');
  assert.equal(incoming('video:declined:0').detail, 'chat.callDeclined');
  for (const locale of ['vi', 'en', 'ja', 'ko', 'zhcn']) {
    assert.match(incoming('video:ended:28', locale).detail, /28/);
  }
});
