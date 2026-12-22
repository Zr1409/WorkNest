type CallLabel = 'chat.callVoice' | 'chat.callVideo' | 'chat.callDeclined' | 'chat.callUnanswered'
  | 'chat.missedVoice' | 'chat.missedVideo';

function durationLabel(total: number, locale?: string) {
  if (!locale) {
    const parts = [Math.floor(total / 60) % 60, total % 60];
    if (total >= 3600) parts.unshift(Math.floor(total / 3600));
    return parts.map(value => String(value).padStart(2, '0')).join(':');
  }
  const units = [['hour', Math.floor(total / 3600)], ['minute', Math.floor(total / 60) % 60], ['second', total % 60]] as const;
  return units
    .filter(([unit, value]) => value || (unit === 'second' && total === 0))
    .map(([unit, value]) => new Intl.NumberFormat(locale === 'zhcn' ? 'zh-CN' : locale, {
      style: 'unit', unit, unitDisplay: 'long',
    }).format(value))
    .join(' ');
}

export function callSummary(content: string, translate: (key: CallLabel) => string, incomingLocale?: string) {
  const match = /^\[\[worknest:call:v1:(audio|video):(ended|unanswered|declined):(\d{1,6})\]\]$/.exec(content);
  if (!match) return null;
  const [, media, status, seconds] = match;
  const video = media === 'video';
  const total = Number(seconds);
  if (incomingLocale && status === 'unanswered') {
    const title = translate(video ? 'chat.missedVideo' : 'chat.missedVoice');
    return { video, title, detail: '', status, text: title };
  }
  const detail = status === 'ended'
    ? durationLabel(total, incomingLocale)
    : translate(status === 'declined' ? 'chat.callDeclined' : 'chat.callUnanswered');
  const title = translate(video ? 'chat.callVideo' : 'chat.callVoice');
  return { video, title, detail, status, text: title + ', ' + detail };
}

// Conversation summaries omit the sender. Repeated calls can have identical content.
export function matchesLastMessage(content: string, timestamp: Date, message?: {
  content: string;
  timestamp: string | Date;
}) {
  return message?.content === content && new Date(message.timestamp).getTime() === timestamp.getTime();
}

export type CallSummary = NonNullable<ReturnType<typeof callSummary>>;
