import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium tracking-[-0.01em] transition-[transform,box-shadow,background-color,color,border-color] duration-150 ease-[cubic-bezier(.2,.8,.2,1)] active:duration-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:transition-transform [&_svg]:duration-150",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[inset_0_1px_0_hsl(0_0%_100%/0.28),0_1px_2px_hsl(var(--clay-drop)/0.2),0_10px_24px_-12px_hsl(var(--primary)/0.7)] hover:-translate-y-px hover:bg-[hsl(var(--primary)/0.9)] hover:shadow-[inset_0_1px_0_hsl(0_0%_100%/0.28),0_1px_2px_hsl(var(--clay-drop)/0.2),0_16px_32px_-12px_hsl(var(--primary)/0.85)] active:translate-y-px active:scale-[.985] [&:hover>svg:last-child]:translate-x-[3px]",
        destructive:
          "bg-destructive text-destructive-foreground shadow-[inset_0_1px_0_hsl(0_0%_100%/0.2)] hover:-translate-y-px hover:bg-[hsl(var(--destructive)/0.9)] active:translate-y-px active:scale-[.985]",
        outline:
          "border border-input bg-card/40 text-foreground backdrop-blur-sm hover:-translate-y-px hover:border-foreground/30 hover:bg-muted active:translate-y-px active:scale-[.985] [&:hover>svg:last-child]:translate-x-[3px]",
        secondary:
          "bg-secondary text-secondary-foreground hover:-translate-y-px hover:bg-[hsl(var(--secondary)/0.8)] active:translate-y-px active:scale-[.985]",
        ghost: "text-foreground/80 hover:bg-muted hover:text-foreground active:scale-[.97]",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-5 py-2",
        sm: "h-9 px-3.5 text-[13px]",
        lg: "h-12 px-7 text-[15px]",
        icon: "h-10 w-10",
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
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
