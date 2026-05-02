import { forwardRef } from 'react';
import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
};

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-white active:bg-accent-hover',
  secondary: 'bg-bg-row text-fg active:bg-bg-elevated',
  ghost: 'bg-transparent text-accent active:bg-bg-row',
  danger: 'bg-danger text-white active:opacity-80',
  success: 'bg-success text-black active:opacity-80',
};

const SIZES = {
  sm: 'h-10 px-3 text-sm rounded-lg',
  md: 'h-12 px-4 text-base rounded-xl',
  lg: 'h-14 px-6 text-lg rounded-2xl',
};

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = 'primary', size = 'md', className = '', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-colors disabled:opacity-40 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    />
  );
});
