import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: 'primary' | 'dark' | 'ghost';
}

export function Button({ children, variant = 'primary', className = '', ...props }: ButtonProps) {
  const base = 'inline-flex items-center justify-center rounded-full px-6 py-3 text-sm font-medium transition disabled:opacity-50';
  const variants: Record<string, string> = {
    primary: 'bg-primary text-white hover:bg-primary/90',
    dark: 'bg-dark text-white hover:bg-dark/90',
    ghost: 'bg-transparent text-dark border border-black/10 hover:bg-black/5',
  };
  return (
    <button className={`${base} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}
