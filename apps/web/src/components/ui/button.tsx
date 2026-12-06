import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-bold transition-[background-color,border-color,color,opacity,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c5c4ff]/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0b10] disabled:pointer-events-none disabled:opacity-40 active:scale-[0.97] [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        wrapped:
          'irid-pill-bg text-[#121216] shadow-[0_6px_24px_rgba(197,196,255,0.22)] hover:scale-[1.02] hover:brightness-105',
        primary:
          'bg-[#f4f4f8] text-[#121216] hover:scale-[1.02] hover:bg-[#e5e4fa]',
        aura:
          'border border-[#c5c4ff]/30 bg-[#171722]/80 text-[#f4f4f8] hover:scale-[1.02] hover:border-[#c5c4ff]/65 hover:bg-[#222232]',
        secondary:
          'border border-white/10 bg-[#181822] text-[#d8d7ea] hover:border-[#c5c4ff]/30 hover:bg-[#232331] hover:text-white',
        spotifyCircle:
          'border border-[#c5c4ff]/20 bg-[#161621] text-[#c7c5df] hover:scale-[1.04] hover:border-[#c5c4ff]/50 hover:bg-[#222232] hover:text-white',
        spotifyLink:
          'bg-transparent text-[#b8b6d1] hover:bg-[#c5c4ff]/10 hover:text-white',
        chaos:
          'bg-[#f3b54a] text-[#141418] hover:scale-[1.02] hover:brightness-105',
        ghost:
          'text-[#b8b6d1] hover:bg-[#c5c4ff]/10 hover:text-white',
      },
      size: {
        default: 'h-9 px-4 text-xs',
        sm: 'h-8 px-3.5 text-xs',
        lg: 'h-10 px-5 text-sm',
        icon: 'h-9 w-9 p-0',
        circleLg: 'h-10 w-10 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
