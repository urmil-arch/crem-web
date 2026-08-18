import type { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export function Card({ children, className = '', ...props }: CardProps) {
  return (
    <div
      className={`rounded-[28px] bg-white border border-black/[0.06] shadow-[0_10px_30px_rgba(0,0,0,0.06)] ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
