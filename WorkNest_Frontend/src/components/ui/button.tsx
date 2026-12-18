import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex max-md:min-h-11 max-md:min-w-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-transform duration-150 ease-out-soft motion-safe:active:translate-y-0 motion-safe:active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 select-none",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-xs hover:bg-primary-600 hover:shadow-sm motion-safe:hover:-translate-y-[1px] active:bg-primary-700",
        accent:
          "bg-roof text-ink shadow-xs hover:bg-roof-hover hover:shadow-sm motion-safe:hover:-translate-y-[1px] active:bg-roof-active",
        gradient:
          "bg-primary text-primary-foreground shadow-xs hover:bg-primary-600 hover:shadow-sm motion-safe:hover:-translate-y-[1px] active:bg-primary-700",
        soft:
          "bg-primary-50 text-primary-text hover:bg-primary-100",
        outline:
          "border border-primary/70 bg-card text-primary-text shadow-xs hover:border-primary hover:bg-primary-50 hover:shadow-sm motion-safe:hover:-translate-y-[1px]",
        secondary:
          "border border-border bg-card text-foreground shadow-xs hover:border-border-strong hover:bg-background",
        ghost:
          "text-foreground hover:bg-accent hover:text-primary-text",
        link:
          "text-primary-text underline-offset-4 hover:underline",
        destructive:
          "bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive-600 hover:shadow-sm motion-safe:hover:-translate-y-[1px] active:bg-destructive-700",
        success:
          "bg-success text-success-foreground shadow-xs hover:bg-success-600 hover:shadow-sm motion-safe:hover:-translate-y-[1px] active:bg-success-700",
      },
      size: {
        xs: "h-7 rounded-md px-2.5 text-xs",
        sm: "h-9 rounded-lg px-3.5 text-[13px]",
        default: "h-11 rounded-lg px-5 py-2 text-sm",
        md: "h-11 rounded-lg px-5 py-2 text-sm",
        lg: "h-12 rounded-lg px-6 text-[15px] font-semibold",
        xl: "h-[52px] rounded-xl px-7 text-[15px] font-semibold",
        icon: "h-11 w-11 rounded-lg",
        "icon-sm": "h-8 w-8 rounded-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  loading?: boolean
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      loading = false,
      leftIcon,
      rightIcon,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    if (asChild && (disabled || loading)) {
      // A disabled link must not remain navigable by keyboard or pointer.
      return (
        <span role="link" aria-disabled="true" aria-busy={loading || undefined}
          className={cn(buttonVariants({ variant, size, className }), "cursor-not-allowed opacity-50")}>
          {loading && <Loader2 aria-hidden className="animate-spin" />}
          {React.isValidElement<{ children?: React.ReactNode }>(children) ? children.props.children : children}
        </span>
      )
    }
    if (asChild) {
      return (
        <Slot
          className={cn(buttonVariants({ variant, size, className }))}
          ref={ref}
          {...props}
        >
          {children}
        </Slot>
      )
    }

    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          leftIcon
        )}
        {children}
        {!loading && rightIcon}
      </button>
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
