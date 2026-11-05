'use client';

import { useId, useState, type ReactNode } from 'react';
import { ChevronRight, type LucideIcon } from 'lucide-react';

export function ProfileSection({ title, description, icon: Icon, children, defaultOpen = false }: {
  title: string;
  description?: string;
  icon: LucideIcon;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();

  return (
    <section className="profile-section">
      <button type="button" className="profile-section-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}>
        <Icon size={23} strokeWidth={1.8} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{title}</span>
          {description && <span className="profile-section-description">{description}</span>}
        </span>
        <ChevronRight size={19} className={open ? 'rotate-90' : ''} aria-hidden="true" />
      </button>
      <div id={id} hidden={!open} className="profile-section-content">{children}</div>
    </section>
  );
}
