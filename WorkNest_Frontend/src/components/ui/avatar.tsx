import * as React from 'react';
import * as AvatarPrimitive from '@radix-ui/react-avatar';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';
import { tr } from "@/lib/i18n";

const AVATAR_GRADIENTS = [
  'bg-primary-500',
  'bg-primary-700',
  'bg-primary-900',
  'bg-info',
  'bg-success',
  'bg-secondary-600',
] as const;

export function getAvatarGradient(seed?: string): string {
  if (!seed) return AVATAR_GRADIENTS[0];
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
}

const avatarVariants = cva(
  'relative flex shrink-0 overflow-hidden rounded-full ring-2 ring-background',
  {
    variants: {
      size: {
        xs: 'h-6 w-6 text-xs',
        sm: 'h-8 w-8 text-xs',
        md: 'h-10 w-10 text-sm',
        default: 'h-10 w-10 text-sm',
        lg: 'h-14 w-14 text-base',
        xl: 'h-24 w-24 text-2xl',
      },
    },
    defaultVariants: {
      size: 'default',
    },
  }
);

export interface AvatarProps
  extends React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Root>,
    VariantProps<typeof avatarVariants> {
  online?: boolean;
}

const Avatar = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Root>,
  AvatarProps
>(({ className, size, online, children, ...props }, ref) => (
  <div className="relative inline-flex shrink-0">
    <AvatarPrimitive.Root
      ref={ref}
      className={cn(avatarVariants({ size }), className)}
      {...props}
    >
      {children}
    </AvatarPrimitive.Root>
    {online !== undefined && (
      <span
        className={cn(
          'absolute bottom-0 right-0 block rounded-full ring-2 ring-card',
          size === 'lg' || size === 'xl' ? 'h-3.5 w-3.5' : 'h-2.5 w-2.5',
          online ? 'bg-success' : 'bg-muted-foreground/50'
        )}
        aria-label={online ? tr("presence.online") : tr("presence.offline")}
      />
    )}
  </div>
));
Avatar.displayName = AvatarPrimitive.Root.displayName;

const AvatarImage = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Image>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Image>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Image
    ref={ref}
    loading="lazy"
    decoding="async"
    className={cn('aspect-square h-full w-full object-cover', className)}
    {...props}
  />
));
AvatarImage.displayName = AvatarPrimitive.Image.displayName;

export interface AvatarFallbackProps
  extends React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Fallback> {
  seed?: string;
}

const AvatarFallback = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Fallback>,
  AvatarFallbackProps
>(({ className, seed, children, ...props }, ref) => {
  const computedSeed =
    seed || (typeof children === 'string' ? children : undefined);
  return (
    <AvatarPrimitive.Fallback
      ref={ref}
      className={cn(
        'flex h-full w-full items-center justify-center rounded-full font-display font-semibold text-white',
        computedSeed ? getAvatarGradient(computedSeed) : 'bg-muted text-foreground',
        className
      )}
      {...props}
    >
      {children}
    </AvatarPrimitive.Fallback>
  );
});
AvatarFallback.displayName = AvatarPrimitive.Fallback.displayName;

export interface AvatarGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  max?: number;
}

function AvatarGroup({
  children,
  max = 4,
  className,
  ...props
}: AvatarGroupProps) {
  const items = React.Children.toArray(children);
  const visible = items.slice(0, max);
  const remaining = items.length - visible.length;

  return (
    <div
      className={cn('flex items-center -space-x-2.5', className)}
      {...props}
    >
      {visible}
      {remaining > 0 && (
        <span className="relative inline-flex h-10 w-10 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground ring-2 ring-background">
          +{remaining}
        </span>
      )}
    </div>
  );
}

export { Avatar, AvatarImage, AvatarFallback, AvatarGroup };
