import type { TranslationType } from '@/locales/types';

export const COVER_PRESETS = ['guideApply', 'guideScope', 'guideFeedback'] as const;
export const GUIDE_LANGUAGES = ['vi', 'en', 'ja', 'ko', 'zhcn'] as const;
export type GuideLanguage = (typeof GUIDE_LANGUAGES)[number];
export type GuideAudience = 'freelancer' | 'client' | 'all';

export const AUDIENCE_LABEL: Record<GuideAudience, keyof TranslationType> = {
  freelancer: 'blog.forFreelancer',
  client: 'blog.forClient',
  all: 'blog.forAll',
};

export interface Guide {
  slug: string;
  cover: string;
  audience: GuideAudience;
  title: string;
  lead: string;
  headings: string[];
  readMinutes: number;
  publishedAt: string | null;
}

export interface GuideContent {
  title: string;
  lead: string;
  sections: Array<{ heading: string; body: string }>;
}

export type GuideArticle = Omit<Guide, 'headings'> & GuideContent;

export interface GuideEdit {
  audience: GuideAudience;
  cover: string;
  published: boolean;
  version: number | null;
  translations: Partial<Record<GuideLanguage, GuideContent>>;
}
