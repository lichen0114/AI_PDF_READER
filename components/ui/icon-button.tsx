import type { ButtonHTMLAttributes, ReactNode } from 'react';

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  active?: boolean;
  children: ReactNode;
};

export function IconButton({ label, active, children, className = '', ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`icon-button ${active ? 'is-active' : ''} ${className}`}
      {...props}
    >
      {children}
      <span className="tooltip" role="tooltip">{label}</span>
    </button>
  );
}
