import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ChatMascotProps extends React.SVGProps<SVGSVGElement> {
  /** Nhún nhảy, chớp mắt, vẫy tay (CSS `wn-pet-*` trong index.css; tắt khi giảm chuyển động). */
  animated?: boolean;
}

/** Linh vật trợ lý ảo WorkNest: chú giọt nước xanh. SVG vẽ tay, sắc nét ở mọi cỡ. */
export function ChatMascot({ animated = true, className, ...props }: ChatMascotProps) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bodyId = `wn-pet-body-${uid}`;
  const anim = (name: string) => (animated ? name : undefined);

  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
      className={cn('overflow-visible', className)}
      {...props}
    >
      <defs>
        <radialGradient id={bodyId} cx="0.38" cy="0.42" r="0.75">
          <stop offset="0" stopColor="#A8DEFF" />
          <stop offset="0.5" stopColor="#3FA6F6" />
          <stop offset="1" stopColor="#1A64C8" />
        </radialGradient>
      </defs>

      {/* Bóng dưới chân */}
      <ellipse className={anim('wn-pet-shadow')} cx="50" cy="96" rx="22" ry="3.5" fill="#0F172A" opacity="0.14" />

      <g className={anim('wn-pet-bounce')}>
        {/* Chân */}
        <ellipse cx="40" cy="91" rx="6" ry="3.5" fill="#1A64C8" />
        <ellipse cx="60" cy="91" rx="6" ry="3.5" fill="#1A64C8" />

        {/* Tay trái (buông) */}
        <path d="M24 70 Q16 74 15 80" fill="none" stroke="#2C86E6" strokeWidth="5" strokeLinecap="round" />
        {/* Tay phải (vẫy) */}
        <path
          className={anim('wn-pet-wave')}
          d="M76 68 Q85 63 88 55"
          fill="none"
          stroke="#2C86E6"
          strokeWidth="5"
          strokeLinecap="round"
        />

        {/* Thân giọt nước */}
        <path
          d="M50 6 C46 16 21 42 21 61 A29 29 0 0 0 79 61 C79 42 54 16 50 6 Z"
          fill={`url(#${bodyId})`}
          stroke="#1658B0"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Ánh bóng */}
        <ellipse cx="37" cy="44" rx="6" ry="10" fill="#FFFFFF" opacity="0.6" transform="rotate(28 37 44)" />
        <circle cx="44" cy="31" r="2.6" fill="#FFFFFF" opacity="0.75" />

        {/* Mắt (chớp) */}
        <g className={anim('wn-pet-blink')}>
          <ellipse cx="40" cy="62" rx="4.6" ry="5.8" fill="#13213F" />
          <ellipse cx="60" cy="62" rx="4.6" ry="5.8" fill="#13213F" />
          <circle cx="41.6" cy="59.8" r="1.7" fill="#FFFFFF" />
          <circle cx="61.6" cy="59.8" r="1.7" fill="#FFFFFF" />
        </g>

        {/* Má hồng + miệng cười */}
        <ellipse cx="31" cy="71" rx="5" ry="3" fill="#FF8FB1" opacity="0.6" />
        <ellipse cx="69" cy="71" rx="5" ry="3" fill="#FF8FB1" opacity="0.6" />
        <path d="M45 71 Q50 76.5 55 71" fill="none" stroke="#13213F" strokeWidth="2.4" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export default ChatMascot;
