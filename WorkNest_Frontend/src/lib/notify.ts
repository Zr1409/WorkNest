import React from 'react';
import { toast as sonnerToast } from 'sonner';
import { tr } from '@/lib/i18n';

export interface NotificationArgs {
  message?: React.ReactNode;
  description?: React.ReactNode;
  duration?: number;
  key?: string | number;
  placement?: string;
  onClick?: () => void;
  onClose?: () => void;
}

type NotifyInput = NotificationArgs | string;

function normalize(input: NotifyInput, fallbackDescription?: string) {
  if (typeof input === 'string') {
    return {
      title: input,
      description: fallbackDescription,
      duration: 4000,
      id: undefined,
    };
  }
  return {
    title: input.message ?? tr('common.notice'),
    description: input.description,
    duration: input.duration !== undefined ? input.duration * 1000 : 4000,
    id: input.key,
  };
}

export const notification = {
  success(input: NotifyInput, description?: string) {
    const { title, description: desc, duration, id } = normalize(input, description);
    return sonnerToast.success(title, { description: desc, duration, id });
  },
  error(input: NotifyInput, description?: string) {
    const { title, description: desc, duration, id } = normalize(input, description);
    return sonnerToast.error(title, { description: desc, duration, id });
  },
  warning(input: NotifyInput, description?: string) {
    const { title, description: desc, duration, id } = normalize(input, description);
    return sonnerToast.warning(title, { description: desc, duration, id });
  },
  warn(input: NotifyInput, description?: string) {
    const { title, description: desc, duration, id } = normalize(input, description);
    return sonnerToast.warning(title, { description: desc, duration, id });
  },
  info(input: NotifyInput, description?: string) {
    const { title, description: desc, duration, id } = normalize(input, description);
    return sonnerToast.info(title, { description: desc, duration, id });
  },
  open(input: NotifyInput, description?: string) {
    const { title, description: desc, duration, id } = normalize(input, description);
    return sonnerToast(title, { description: desc, duration, id });
  },
  destroy(key?: string | number) {
    sonnerToast.dismiss(key);
  },
};

export const message = {
  success(content: React.ReactNode, duration = 3) {
    return sonnerToast.success(content, { duration: duration * 1000 });
  },
  error(content: React.ReactNode, duration = 3) {
    return sonnerToast.error(content, { duration: duration * 1000 });
  },
  warning(content: React.ReactNode, duration = 3) {
    return sonnerToast.warning(content, { duration: duration * 1000 });
  },
  warn(content: React.ReactNode, duration = 3) {
    return sonnerToast.warning(content, { duration: duration * 1000 });
  },
  info(content: React.ReactNode, duration = 3) {
    return sonnerToast.info(content, { duration: duration * 1000 });
  },
  loading(content: React.ReactNode, duration = 3) {
    return sonnerToast.loading(content, { duration: duration * 1000 });
  },
  open(args: { type?: 'success' | 'error' | 'warning' | 'info' | 'loading'; content: React.ReactNode; duration?: number }) {
    const fn = args.type && sonnerToast[args.type] ? sonnerToast[args.type] : sonnerToast;
    return fn(args.content, { duration: (args.duration ?? 3) * 1000 });
  },
  destroy(key?: string | number) {
    sonnerToast.dismiss(key);
  },
};

export const notify = notification;
export { sonnerToast as toast };
