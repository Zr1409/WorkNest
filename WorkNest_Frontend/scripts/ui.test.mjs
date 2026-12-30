import test from 'node:test';
import assert from 'node:assert/strict';
import { filterLedger, NO_FILTER, isValidTopUp, MAX_TOPUP } from '../src/lib/walletLedger.ts';
import { notificationTarget } from '../src/lib/notificationTarget.ts';
import { rememberReturnTo, takeReturnTo } from '../src/lib/returnTo.ts';
import { checkFaceRegistered } from '../src/lib/faceService.ts';
import { parseChatbotReply, parseJobLine } from '../src/lib/chatbotReply.ts';
import { activeHomeBanners, visibleBannerMedia } from '../src/lib/homeBanners.ts';
import { workPhotos } from '../src/config/assets.ts';
import { followedProfiles, postFromJob } from '../src/lib/feed.ts';
import { projectBudget, splitBudget } from '../src/lib/paymentPlan.ts';
import { acceptanceBlocker, groupMilestoneTasks, taskStatusOptions } from '../src/lib/milestoneTasks.ts';
import { deliveryFileError, deliveryAttachment } from '../src/lib/deliveryFile.ts';

test('tệp bàn giao đúng định dạng, không trống và tối đa 100 MB', () => {
  const max = 100 * 1024 * 1024;
  assert.equal(deliveryFileError({ name: 'Bản nộp.ZIP', size: max }), undefined);
  assert.equal(deliveryFileError({ name: 'báo cáo.docx', size: 100 }), undefined);
  assert.equal(deliveryFileError({ name: 'ảnh.zip', size: max + 1 }), 'wp.fileTooLarge');
  for (const [name, size] of [['x.txt', 0], ['.pdf', 4], ['x.pdf.exe', 40], ['abc', 2]]) {
    assert.equal(deliveryFileError({ name, size }), 'wp.fileInvalid');
  }
});

test('chỉ tải có xác thực khi đường dẫn thuộc đúng dự án và lần bàn giao', () => {
  const key = 'd1b8d7e2-6224-4329-8c49-4177deb7a8ba';
  const url = '/api/v1/work-projects/2/deliverables/3/file/' + key + '#name=B%E1%BA%A3n+n%E1%BB%99p.pdf';
  assert.deepEqual(deliveryAttachment(url, 2, 3), { key, name: 'Bản nộp.pdf' });
  assert.equal(deliveryAttachment(url, 4, 3), undefined);
  assert.equal(deliveryAttachment(url, 2, 4), undefined);
  assert.equal(deliveryAttachment('https://example.org' + url, 2, 3), undefined);
  assert.equal(deliveryAttachment(url.replace(key, '../file'), 2, 3), undefined);
});

test('nghiệm thu cần đủ mốc đã duyệt và đúng tổng ngân sách dù tiến độ là 100%', () => {
  const project = { paymentType: 'MILESTONE', budget: 6000000, progressPercent: 100 };
  const approved = { status: 'APPROVED', amount: 4000000 };
  assert.equal(acceptanceBlocker(project, []), 'wp.milestonesNotApproved');
  for (const status of ['PENDING', 'IN_PROGRESS', 'SUBMITTED', 'REJECTED']) {
    assert.equal(acceptanceBlocker(project, [approved, { status, amount: 2000000 }]), 'wp.milestonesNotApproved');
  }
  for (const amount of [1999999, 2000001]) {
    assert.equal(acceptanceBlocker(project, [approved, { ...approved, amount }]), 'wp.milestoneBudgetMismatch');
  }
  assert.equal(acceptanceBlocker(project, [approved, { ...approved, amount: 2000000 }]), undefined);
  for (const paymentType of ['FULL', 'HOURLY']) {
    assert.equal(acceptanceBlocker({ ...project, paymentType }, []), undefined);
  }
});

test('mỗi bên chỉ có đúng hai lựa chọn trạng thái công việc', () => {
  assert.deepEqual(taskStatusOptions('freelancer'), ['IN_PROGRESS', 'DONE']);
  assert.deepEqual(taskStatusOptions('client'), ['TODO', 'DONE']);
  assert.deepEqual(taskStatusOptions('other'), []);
});

test('ghép đúng hai bước của từng mốc và giữ nguyên việc tự thêm', () => {
  const milestones = [{ id: 3, title: 'Kiểm thử' }, { id: 4, title: 'Kiểm thử' }];
  const execution = { milestoneId: 3, title: 'Thực hiện: kiểm thử', assigneeUserId: 2 };
  const review = { milestoneId: 3, title: 'Rà soát: kiểm thử', assigneeUserId: 3 };
  const extra = [{ title: review.title }, { milestoneId: 3, title: 'Rà soát: tài liệu' }];
  const groups = groupMilestoneTasks(milestones, [review, ...extra, { ...execution, milestoneId: 4 }, execution]);
  assert.deepEqual(groups.steps.get(3), { execution, review });
  assert.equal(groups.steps.get(4).review, undefined);
  assert.deepEqual(groups.extra, extra);
});

test('cho phép nộp trực tiếp mốc đang làm và mốc đã làm xong, khóa các mốc khác', () => {
  const rows = ['PENDING', 'IN_PROGRESS', 'IN_PROGRESS', 'SUBMITTED', 'APPROVED'].map((status, id) =>
    ({ id, status, title: 'Kiểm thử' }));
  const tasks = ['TODO', 'IN_PROGRESS', 'DONE', 'DONE', 'DONE'].map((status, milestoneId) =>
    ({ status, milestoneId, title: 'Thực hiện: kiểm thử' }));
  assert.deepEqual(groupMilestoneTasks(rows, tasks).ready, [rows[1], rows[2]]);
  tasks[1].status = 'TODO';
  tasks[2].status = 'TODO';
  assert.deepEqual(groupMilestoneTasks(rows, tasks).ready, []);
});

test('lấy đúng tổng tiền của tin đã đăng dù mức tối đa cao hơn', () => {
  const milestones = [20, 50, 30].map((percent) => ({ title: 'Mốc', percent, amount: 60000 * percent }));
  const job = { fromPrice: 4000000, toPrice: 8000000, milestones };
  assert.equal(projectBudget(job), 6000000);
  assert.deepEqual(splitBudget(milestones, 8000000), [1600000, 4000000, 2400000]);
  assert.deepEqual(splitBudget(milestones, 8000001), [1600000, 4000001, 2400000]);
  assert.equal(projectBudget({ ...job, fromPrice: 6000001 }), null);
  assert.equal(projectBudget({ ...job, toPrice: 5999999 }), null);
});

test('chặn tạo dự án khi kế hoạch bị thiếu hoặc sai tỷ lệ', () => {
  const job = { fromPrice: 1000, toPrice: 5000 };
  assert.equal(projectBudget(job), null);
  assert.equal(projectBudget({ ...job, milestones: [] }), null);
  assert.equal(projectBudget({ ...job, milestones: [{title:'A', percent:100}] }), null);
  assert.equal(projectBudget({ ...job, milestones: [{title:'A', percent:50, amount:2000}] }), null);
  assert.equal(projectBudget({ ...job, milestones: [{title:'A', percent:50, amount:1000}, {title:'B', percent:50, amount:3000}] }), null);
  assert.equal(projectBudget({ ...job, milestones: [{title:'A', amount:2000}, {title:'B', amount:3000}] }), 5000);
});

test('theo dõi dùng mã bên thuê và vẫn hiện công ty chưa có bài đăng', () => {
  const clients = [{ clientId: 12, companies: [{ id: 49, companyName: 'Studio', companyImage: '/logo.webp' }] }];
  const [company] = followedProfiles(['company:12'], clients, [], []);
  assert.equal(company.name, 'Studio');
  assert.equal(company.image, '/logo.webp');
  assert.equal(company.to, '/companies/12');
  assert.deepEqual(followedProfiles([], clients, [], []), []);
});

test('danh sách theo dõi tách riêng người và công ty trùng mã, không lặp theo số tin', () => {
  const job = postFromJob({ id: 10, title: 'Design', client: { id: 2 }, companyName: 'Studio' });
  const people = [{ id: 2, name: 'Mai' }];
  const profiles = followedProfiles(['person:2', 'company:2', 'company:2'], [], people, [job, job]);
  assert.deepEqual(profiles.map(({ name, to }) => [name, to]), [['Mai', '/freelancers/2'], ['Studio', '/companies/2']]);
  assert.deepEqual(followedProfiles(['person:2'], [], people, [job]).map((p) => p.name), ['Mai']);
});

test('ảnh tin tuyển dụng ưu tiên nội dung công việc hơn nhóm ngành', () => {
  const category = 'Sản xuất video & Chỉnh sửa phim';
  assert.equal(workPhotos('Chỉnh sửa ảnh cưới chuyên nghiệp', category)[0], 'bride');
  assert.equal(workPhotos('Biên tập video highlight đám cưới', category)[0], 'timeline');
  assert.equal(workPhotos('Chỉnh sửa ảnh sự kiện', category)[0], 'studio');
  assert.equal(workPhotos('Sáng tác nhạc nền cho game')[0], 'audio');
});

test('ảnh hồ sơ phân biệt chuyên môn, dùng ảnh ngành hoặc ảnh chung khi thiếu dữ liệu', () => {
  assert.equal(workPhotos('Backend Developer')[0], 'code');
  assert.equal(workPhotos('Data Engineer')[0], 'data');
  assert.equal(workPhotos('Mobile Developer')[0], 'mobile');
  assert.equal(workPhotos('UI/UX Designer', 'Thiết kế đồ họa')[0], 'mobile');
  assert.equal(workPhotos('Thiết kế bộ nhận diện thương hiệu')[0], 'design');
  assert.equal(workPhotos('Studio ảnh cưới và thời trang')[0], 'bride');
  assert.equal(workPhotos('Game Development')[0], 'controller');
  assert.equal(workPhotos(undefined, 'Thiết kế đồ họa')[0], 'design');
  assert.equal(workPhotos(undefined, undefined, 'companies')[0], 'companies');
  assert.equal(workPhotos()[0], 'jobs');
});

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
