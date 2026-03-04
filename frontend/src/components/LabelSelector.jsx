import React from 'react';
import { ArrowUpCircle, ArrowDownCircle, Activity, Zap, Waves, HelpCircle } from 'lucide-react';

const LABELS = [
  { key: 'inhale', name: 'Inhale', icon: ArrowDownCircle, color: 'var(--color-inhale)', shortcut: '1' },
  { key: 'exhale', name: 'Exhale', icon: ArrowUpCircle, color: 'var(--color-exhale)', shortcut: '2' },
  { key: 'wheeze', name: 'Wheeze', icon: Activity, color: 'var(--color-wheeze)', shortcut: '3' },
  { key: 'crackle', name: 'Crackle', icon: Zap, color: 'var(--color-crackle)', shortcut: '4' },
  { key: 'rhonchi', name: 'Rhonchi', icon: Waves, color: 'var(--color-rhonchi)', shortcut: '5' },
  { key: 'other', name: 'Other', icon: HelpCircle, color: 'var(--color-other)', shortcut: '6' },
];

export default function LabelSelector({ activeLabel, onSelect }) {
  // Keyboard shortcuts
  React.useEffect(() => {
    const handler = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const match = LABELS.find((l) => l.shortcut === e.key);
      if (match) {
        e.preventDefault();
        onSelect(match.key);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onSelect]);

  return (
    <div style={styles.container}>
      <div style={styles.label}>Active Class:</div>
      <div style={styles.buttons}>
        {LABELS.map((l) => {
          const Icon = l.icon;
          const isActive = activeLabel === l.key;
          return (
            <button
              key={l.key}
              onClick={() => onSelect(l.key)}
              style={{
                ...styles.btn,
                background: isActive ? l.color : 'var(--bg-tertiary)',
                color: isActive ? 'white' : 'var(--text-secondary)',
                borderColor: isActive ? l.color : 'var(--border-color)',
                boxShadow: isActive ? `0 0 12px ${l.color}40` : 'none',
              }}
            >
              <Icon size={16} />
              {l.name}
              <span style={styles.shortcut}>{l.shortcut}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '12px 0',
  },
  label: {
    fontSize: '0.85rem',
    fontWeight: 600,
    color: 'var(--text-secondary)',
    whiteSpace: 'nowrap',
  },
  buttons: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap',
  },
  btn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '8px 14px',
    borderRadius: 'var(--radius-sm)',
    border: '1.5px solid',
    fontSize: '0.85rem',
    fontWeight: 500,
    transition: 'all 0.15s ease',
    cursor: 'pointer',
  },
  shortcut: {
    fontSize: '0.7rem',
    padding: '1px 5px',
    borderRadius: '3px',
    background: 'rgba(255,255,255,0.1)',
    marginLeft: '2px',
  },
};
