import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control font-medium transition-[color,background-color,border-color,transform] duration-150 ease-out active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-accent text-accent-fg hover:bg-accent/90",
        secondary: "border border-hairline bg-raised text-fg hover:border-hairline-strong",
        ghost: "text-fg-2 hover:bg-raised hover:text-fg",
        outline: "border border-hairline-strong text-fg hover:bg-raised",
        destructive: "border border-rejected/40 text-rejected hover:bg-rejected/10",
        danger: "bg-rejected text-white hover:bg-rejected/90",
        link: "h-auto px-0 text-accent underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-8 px-3 text-[13px]",
        md: "h-9 px-4 text-sm",
        lg: "h-11 px-5 text-sm",
        icon: "size-9",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean; loading?: boolean };

export function Button({ className, variant, size, asChild, loading, disabled, children, ...props }: ButtonProps) {
  const cls = cn(buttonVariants({ variant, size }), className);
  // Slot needs exactly one child, so asChild buttons (links) have no loading spinner.
  if (asChild) {
    return (
      <Slot.Root className={cls} {...props}>
        {children}
      </Slot.Root>
    );
  }
  return (
    <button className={cls} disabled={disabled || loading} {...props}>
      {loading ? <Loader2 className="animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}

export { buttonVariants };
