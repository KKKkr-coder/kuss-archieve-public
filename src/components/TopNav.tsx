import { motion } from 'motion/react';
import type { PageKey, SiteSettings } from '../lib/types';

type Props = {
  activePage: PageKey;
  navLabels: SiteSettings['nav'];
  onNavigate: (page: PageKey) => void;
};

const ITEMS: PageKey[] = ['all', 'index', 'about'];

/** 顶部极简导航：仅保留 All / Index / About，风格沿用 Record Shelf 左上角导航 */
export default function TopNav({ activePage, navLabels, onNavigate }: Props) {
  return (
    <nav className="topnav" aria-label="Primary navigation">
      {ITEMS.map((key) => {
        const active = activePage === key;
        return (
          <button
            key={key}
            type="button"
            className={`topnav__btn ${active ? 'is-active' : ''}`}
            aria-current={active ? 'page' : undefined}
            onClick={() => onNavigate(key)}
          >
            {navLabels[key].toUpperCase()}
            {active && (
              <motion.span
                className="topnav__underline"
                layoutId="topnav-underline"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
          </button>
        );
      })}
    </nav>
  );
}
