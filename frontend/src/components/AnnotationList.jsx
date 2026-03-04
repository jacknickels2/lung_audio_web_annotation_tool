import React, { useState } from 'react';
import { Trash2, Clock, Edit3, MessageSquare, Check, X } from 'lucide-react';

const LABEL_COLORS = {
  inhale: 'var(--color-inhale)',
  exhale: 'var(--color-exhale)',
  wheeze: 'var(--color-wheeze)',
  crackle: 'var(--color-crackle)',
  rhonchi: 'var(--color-rhonchi)',
  other: 'var(--color-other)',
};

export default function AnnotationList({ annotations, warnings, onDelete, onLabelChange, onNotesChange, readOnly }) {
  const formatTime = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${String(Math.floor((t % 1) * 100)).padStart(2, '0')}`;

  // Group warnings by annotation ID for quick lookup
  const warningsByAnn = {};
  (warnings || []).forEach((w) => {
    (w.annotation_ids || []).forEach((id) => {
      if (!warningsByAnn[id]) warningsByAnn[id] = [];
      warningsByAnn[id].push(w);
    });
  });

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h3 style={styles.title}>Annotations ({annotations.length})</h3>
      </div>

      {/* Global warnings */}
      {warnings && warnings.length > 0 && (
        <div style={styles.warningsPanel}>
          {warnings.map((w, i) => (
            <div key={i} style={{
              ...styles.warning,
              borderLeftColor: w.severity === 'error' ? 'var(--accent-red)' : 'var(--accent-yellow)',
            }}>
              <span style={{
                fontSize: '0.7rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                color: w.severity === 'error' ? 'var(--accent-red)' : 'var(--accent-yellow)',
              }}>
                {w.severity === 'error' ? '⛔' : '⚠️'} {w.type}
              </span>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{w.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* List */}
      <div style={styles.list}>
        {annotations.length === 0 ? (
          <div style={styles.empty}>
            No annotations yet. Drag on the waveform to create one.
          </div>
        ) : (
          annotations
            .sort((a, b) => a.start_time - b.start_time)
            .map((ann) => {
              const annWarnings = warningsByAnn[ann.id] || [];
              return (
                <div
                  key={ann.id}
                  style={{
                    ...styles.item,
                    borderLeftColor: LABEL_COLORS[ann.label] || LABEL_COLORS.breath,
                    background: annWarnings.some(w => w.severity === 'error')
                      ? 'rgba(248,113,113,0.05)' : 'transparent',
                  }}
                >
                  <div style={styles.itemTop}>
                    <span className={`badge badge-${ann.label}`}>
                      {ann.label}
                    </span>
                    <span style={styles.itemTime}>
                      <Clock size={12} />
                      {formatTime(ann.start_time)} → {formatTime(ann.end_time)}
                      <span style={{ color: 'var(--text-muted)' }}>
                        ({(ann.end_time - ann.start_time).toFixed(2)}s)
                      </span>
                    </span>
                  </div>
                  {ann.is_ai_suggestion && (
                    <span style={styles.aiBadge}>🤖 AI suggested</span>
                  )}
                  {/* Notes display/edit for annotations (especially "other") */}
                  {ann.notes ? (
                    <NotesEditor
                      notes={ann.notes}
                      readOnly={readOnly}
                      onSave={(newNotes) => onNotesChange && onNotesChange(ann.id, newNotes)}
                    />
                  ) : ann.label === 'other' && !readOnly ? (
                    <NotesEditor
                      notes=""
                      readOnly={false}
                      onSave={(newNotes) => onNotesChange && onNotesChange(ann.id, newNotes)}
                      placeholder="Add a note describing this sound..."
                    />
                  ) : null}
                  {annWarnings.map((w, i) => (
                    <div key={i} style={styles.inlineWarning}>
                      {w.severity === 'error' ? '⛔' : '⚠️'} {w.message}
                    </div>
                  ))}
                  {!readOnly && (
                    <div style={styles.itemActions}>
                      {/* Label quick-switch */}
                      <select
                        value={ann.label}
                        onChange={(e) => onLabelChange && onLabelChange(ann.id, e.target.value)}
                        style={styles.select}
                      >
                        <option value="inhale">Inhale</option>
                        <option value="exhale">Exhale</option>
                        <option value="wheeze">Wheeze</option>
                        <option value="crackle">Crackle</option>
                        <option value="rhonchi">Rhonchi</option>
                        <option value="other">Other</option>
                      </select>
                      <button
                        onClick={() => onDelete && onDelete(ann.id)}
                        style={styles.deleteBtn}
                        title="Delete annotation"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
        )}
      </div>
    </div>
  );
}

function NotesEditor({ notes, readOnly, onSave, placeholder }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(notes);

  const handleSave = () => {
    if (draft !== notes) {
      onSave(draft);
    }
    setEditing(false);
  };

  const handleCancel = () => {
    setDraft(notes);
    setEditing(false);
  };

  if (readOnly) {
    return notes ? (
      <div style={styles.notesDisplay}>
        <MessageSquare size={12} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>{notes}</span>
      </div>
    ) : null;
  }

  if (!editing) {
    return (
      <button
        onClick={() => { setDraft(notes); setEditing(true); }}
        style={styles.notesButton}
      >
        <MessageSquare size={12} />
        {notes ? notes : (placeholder || 'Add note...')}
        <Edit3 size={10} style={{ opacity: 0.5 }} />
      </button>
    );
  }

  return (
    <div style={styles.notesEditRow}>
      <input
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') handleSave();
          if (e.key === 'Escape') handleCancel();
        }}
        autoFocus
        placeholder={placeholder || 'Describe the sound...'}
        style={styles.notesInput}
      />
      <button onClick={handleSave} style={styles.notesSaveBtn} title="Save">
        <Check size={14} />
      </button>
      <button onClick={handleCancel} style={styles.notesCancelBtn} title="Cancel">
        <X size={14} />
      </button>
    </div>
  );
}

const styles = {
  container: { display: 'flex', flexDirection: 'column', height: '100%' },
  header: { padding: '14px 16px', borderBottom: '1px solid var(--border-color)' },
  title: { fontSize: '0.95rem', fontWeight: 600 },
  warningsPanel: {
    padding: '8px 12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    borderBottom: '1px solid var(--border-color)',
    maxHeight: '150px',
    overflowY: 'auto',
  },
  warning: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
    padding: '6px 10px',
    borderLeft: '3px solid',
    borderRadius: '0 var(--radius-sm) var(--radius-sm) 0',
    background: 'rgba(0,0,0,0.15)',
  },
  list: {
    flex: 1,
    overflowY: 'auto',
    padding: '8px',
  },
  empty: {
    padding: '24px 12px',
    textAlign: 'center',
    color: 'var(--text-muted)',
    fontSize: '0.85rem',
  },
  item: {
    padding: '10px 12px',
    borderLeft: '3px solid',
    borderRadius: '0 var(--radius-sm) var(--radius-sm) 0',
    marginBottom: '6px',
    transition: 'background 0.15s ease',
  },
  itemTop: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    flexWrap: 'wrap',
  },
  itemTime: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: '0.8rem',
    fontFamily: 'monospace',
    color: 'var(--text-secondary)',
  },
  aiBadge: {
    fontSize: '0.7rem',
    color: 'var(--accent-purple)',
    marginTop: '2px',
    display: 'block',
  },
  inlineWarning: {
    fontSize: '0.75rem',
    color: 'var(--accent-yellow)',
    marginTop: '4px',
  },
  itemActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    marginTop: '8px',
  },
  select: {
    background: 'var(--bg-tertiary)',
    border: '1px solid var(--border-color)',
    color: 'var(--text-primary)',
    borderRadius: 'var(--radius-sm)',
    padding: '3px 8px',
    fontSize: '0.78rem',
  },
  deleteBtn: {
    background: 'transparent',
    color: 'var(--accent-red)',
    padding: '4px',
    borderRadius: 'var(--radius-sm)',
    display: 'flex',
    alignItems: 'center',
    border: 'none',
    cursor: 'pointer',
  },
  notesDisplay: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '5px',
    marginTop: '4px',
    fontSize: '0.78rem',
    color: 'var(--text-secondary)',
    fontStyle: 'italic',
  },
  notesButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    marginTop: '4px',
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
    background: 'none',
    border: '1px dashed var(--border-color)',
    borderRadius: 'var(--radius-sm)',
    padding: '3px 8px',
    cursor: 'pointer',
    fontStyle: 'italic',
    maxWidth: '100%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  notesEditRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    marginTop: '4px',
  },
  notesInput: {
    flex: 1,
    background: 'var(--bg-tertiary)',
    border: '1px solid var(--accent-blue)',
    color: 'var(--text-primary)',
    borderRadius: 'var(--radius-sm)',
    padding: '3px 8px',
    fontSize: '0.78rem',
    outline: 'none',
  },
  notesSaveBtn: {
    background: 'transparent',
    color: 'var(--accent-green)',
    border: 'none',
    cursor: 'pointer',
    padding: '3px',
    display: 'flex',
    alignItems: 'center',
  },
  notesCancelBtn: {
    background: 'transparent',
    color: 'var(--text-muted)',
    border: 'none',
    cursor: 'pointer',
    padding: '3px',
    display: 'flex',
    alignItems: 'center',
  },
};
