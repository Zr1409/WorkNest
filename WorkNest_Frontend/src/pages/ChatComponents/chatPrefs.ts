import type { TranslationType } from '@/locales/types';
import { tr } from '@/lib/i18n';

export type ChatThemeId = 'worknest' | 'navy' | 'sky' | 'teal';

export interface ChatThemeOption {
  id: ChatThemeId;
  /** Khóa ngôn ngữ của tên chủ đề; hiển thị bằng t(label). */
  label: keyof TranslationType;
  swatch: string;
  bubbleClass: string;
}

export const CHAT_THEMES: ChatThemeOption[] = [
  {
    id: 'worknest',
    label: 'chat.theme.worknest',
    swatch: '#2457C5',
    bubbleClass: 'bg-primary text-primary-foreground',
  },
  {
    id: 'navy',
    label: 'chat.theme.navy',
    swatch: '#14284B',
    bubbleClass: 'bg-ink text-white',
  },
  {
    id: 'sky',
    label: 'chat.theme.sky',
    swatch: '#0284C7',
    bubbleClass: 'bg-sky-600 text-white',
  },
  {
    id: 'teal',
    label: 'chat.theme.teal',
    swatch: '#0D9488',
    bubbleClass: 'bg-teal-600 text-white',
  },
];

export const QUICK_REACTION_OPTIONS = ['👍', '❤️', '🔥', '🎉', '👏', '😊', '🤝', '✅'];

export interface ConversationPrefs {
  theme: ChatThemeId;
  quickEmoji: string;
  nickname: string;
  pinnedIds: string[];
}

export const DEFAULT_PREFS: ConversationPrefs = {
  theme: 'worknest',
  quickEmoji: '👍',
  nickname: '',
  pinnedIds: [],
};

const keyFor = (contactId: string) => `worknest.chatPrefs.${contactId}`;

export function loadConversationPrefs(contactId: string): ConversationPrefs {
  if (!contactId) return DEFAULT_PREFS;
  try {
    const raw = localStorage.getItem(keyFor(contactId));
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<ConversationPrefs>;
    const validTheme = CHAT_THEMES.some((t) => t.id === parsed.theme)
      ? (parsed.theme as ChatThemeId)
      : 'worknest';
    return {
      theme: validTheme,
      quickEmoji: typeof parsed.quickEmoji === 'string' && parsed.quickEmoji ? parsed.quickEmoji : '👍',
      nickname: typeof parsed.nickname === 'string' ? parsed.nickname : '',
      pinnedIds: Array.isArray(parsed.pinnedIds) ? parsed.pinnedIds.map(String) : [],
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveConversationPrefs(contactId: string, prefs: ConversationPrefs): void {
  if (!contactId) return;
  try {
    localStorage.setItem(keyFor(contactId), JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function getThemeBubbleClass(themeId: ChatThemeId): string {
  return CHAT_THEMES.find((t) => t.id === themeId)?.bubbleClass ?? CHAT_THEMES[0].bubbleClass;
}

const URL_REGEX = /https?:\/\/[^\s<>"{}|\\^`[\]]+/gi;
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|bmp|svg)([?#].*)?$/i;
const FILE_EXT = /\.(pdf|docx?|xlsx?|pptx?|zip|rar|7z|csv|txt)([?#].*)?$/i;
const UUID_PREFIX = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}-/i;

export function getChatAttachmentName(url: string, fallback = tr('chat.attachment')): string {
  try {
    const parsed = new URL(url);
    const originalName = new URLSearchParams(parsed.hash.slice(1)).get('name');
    if (originalName) return originalName;

    const segment = parsed.pathname.split('/').filter(Boolean).pop();
    return segment ? decodeURIComponent(segment).replace(UUID_PREFIX, '') : fallback;
  } catch {
    return fallback;
  }
}

export interface ExtractedAttachment {
  id: string;
  url: string;
  name: string;
  timestamp: Date;
  senderName: string;
}

export function extractSharedItems(
  messages: Array<{ id: string; content: string; timestamp: Date; senderName?: string; isMe: boolean }>
) {
  const media: ExtractedAttachment[] = [];
  const files: ExtractedAttachment[] = [];

  for (const msg of messages) {
    const urls = msg.content.match(URL_REGEX);
    if (!urls) continue;
    for (const url of urls) {
      const name = getChatAttachmentName(url, url);
      const item: ExtractedAttachment = {
        id: `${msg.id}-${url}`,
        url,
        name,
        timestamp: msg.timestamp,
        senderName: msg.isMe ? tr('chat.you') : (msg.senderName || ''),
      };
      if (IMAGE_EXT.test(url) || url.includes('/image/upload/')) {
        media.push(item);
      } else if (FILE_EXT.test(url)) {
        files.push(item);
      }
    }
  }

  return { media: media.reverse(), files: files.reverse() };
}
