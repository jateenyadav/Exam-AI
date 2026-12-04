import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-[transform,box-shadow,background-color,color] duration-200 ease-[cubic-bezier(.34,1.56,.64,1)] active:duration-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_4px_0_hsl(var(--primary-edge)),inset_0_2px_0_hsl(0_0%_100%/0.25)] hover:-translate-y-0.5 hover:shadow-[0_6px_0_hsl(var(--primary-edge)),inset_0_2px_0_hsl(0_0%_100%/0.25)] active:translate-y-[3px] active:shadow-[0_1px_0_hsl(var(--primary-edge))]",
        destructive:
          "bg-destructive text-destructive-foreground shadow-[0_4px_0_hsl(var(--destructive-edge)),inset_0_2px_0_hsl(0_0%_100%/0.25)] hover:-translate-y-0.5 active:translate-y-[3px] active:shadow-[0_1px_0_hsl(var(--destructive-edge))]",
        outline:
          "border-2 border-border bg-card shadow-[0_3px_0_hsl(var(--clay-edge))] hover:-translate-y-0.5 hover:border-input hover:shadow-[0_5px_0_hsl(var(--clay-edge))] active:translate-y-[2px] active:shadow-[0_1px_0_hsl(var(--clay-edge))]",
        secondary:
          "bg-secondary text-secondary-foreground shadow-[0_3px_0_hsl(var(--primary)/0.25)] hover:-translate-y-0.5 active:translate-y-[2px] active:shadow-none",
        ghost: "hover:bg-muted active:scale-95",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-5 py-2",
        sm: "h-9 px-3.5 text-[13px]",
        lg: "h-12 px-8 text-base",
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
