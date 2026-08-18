import { useEffect, useState } from 'react';

import { cn } from '../../lib/utils';

/**
 * Sticky in-page tab nav for the "stone" project page.
 *
 * Same scroll-spy mechanism as before this rebuild — one IntersectionObserver
 * over the section elements, not a per-frame scroll listener — just restyled
 * to the mockup's flat underline tabs instead of the pill-shaped nav. The
 * mockup lists nine fixed tabs (Overview / Configurations / Project scale /
 * Commercials / Amenities / Legal & verification / Media / Location /
 * Contact); this still renders only the sections `ProjectDetail.tsx` actually
 * builds for a given project, same as before, so a tab never scrolls nowhere.
 */

export interface NavSection {
  id: string;
  label: string;
}

export function ProjectNav({ sections }: { sections: NavSection[] }) {
  const [active, setActive] = useState(sections[0]?.id ?? '');

  useEffect(() => {
    const elements = sections
      .map((section) => document.getElementById(section.id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: '-96px 0px -70% 0px', threshold: 0 },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [sections]);

  return (
    <div className="sticky top-20 z-20 mt-2 -mx-6 md:-mx-10 px-6 md:px-10 bg-stone-bg/95 backdrop-blur border-b border-stone-hairline">
      <nav className="flex items-center gap-7 overflow-x-auto">
        {sections.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className={cn(
              'py-4 text-sm whitespace-nowrap transition',
              active === section.id
                ? 'font-semibold text-stone-ink shadow-[inset_0_-2px_0_theme(colors.accent.blue)]'
                : 'text-stone-muted hover:text-stone-ink',
            )}
          >
            {section.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
