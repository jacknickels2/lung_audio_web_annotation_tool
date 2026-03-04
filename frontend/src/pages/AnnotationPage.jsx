import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  getSamples, getAnnotations, createAnnotation, updateAnnotation,
  deleteAnnotation, markSampleComplete, skipSample, getAiSuggestions,
  flagSample, unflagSample, getSampleNote, updateSampleNote,
} from '../api';
import Navbar from '../components/Navbar';
import WaveformViewer from '../components/WaveformViewer';
import LabelSelector from '../components/LabelSelector';
import AnnotationList from '../components/AnnotationList';
import {
  ChevronLeft, ChevronRight, CheckCircle2, SkipForward,
  Sparkles, FileAudio, PartyPopper, ArrowLeft, Flag,
} from 'lucide-react';

export default function AnnotationPage() {
  const { projectId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [samples, setSamples] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [annotations, setAnnotations] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [activeLabel, setActiveLabel] = useState('inhale');
  const [aiSuggestions, setAiSuggestions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [allComplete, setAllComplete] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [sampleNotes, setSampleNotes] = useState('');
  const sampleNotesRef = useRef('');
  const [fileNote, setFileNote] = useState('');
  const [fileNoteSaving, setFileNoteSaving] = useState(false);
  const fileNoteTimerRef = useRef(null);

  // Build ordered list: non-flagged first, then flagged at end
  const orderedSamples = useMemo(() => {
    const unflagged = samples.filter((s) => s.status !== 'flagged');
    const flagged = samples.filter((s) => s.status === 'flagged');
    return [...unflagged, ...flagged];
  }, [samples]);

  const currentSample = orderedSamples[currentIndex];
  const isAdmin = user?.role === 'admin';
  const isFlagged = currentSample?.status === 'flagged';

  // Load samples
  useEffect(() => {
    setLoading(true);
    getSamples(projectId)
      .then((data) => {
        setSamples(data);
        // Find first non-completed, non-skipped, non-flagged sample
        const unflagged = data.filter((s) => s.status !== 'flagged');
        const flagged = data.filter((s) => s.status === 'flagged');
        const ordered = [...unflagged, ...flagged];
        const firstPending = ordered.findIndex(
          (s) => s.status !== 'completed' && s.status !== 'skipped'
        );
        setCurrentIndex(firstPending >= 0 ? firstPending : 0);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [projectId]);

  // Load annotations for current sample
  useEffect(() => {
    if (!currentSample) return;
    setAiSuggestions(null);
    getAnnotations(currentSample.id)
      .then((data) => {
        setAnnotations(data.annotations || []);
        setWarnings(data.warnings || []);
      })
      .catch(console.error);

    // Load per-sample note
    getSampleNote(currentSample.id)
      .then((data) => setFileNote(data.notes || ''))
      .catch(() => setFileNote(''));
  }, [currentSample?.id]);

  const handleRegionCreate = async (region) => {
    if (!currentSample) return;
    setSaving(true);
    try {
      const data = await createAnnotation(currentSample.id, region);
      setAnnotations((prev) => [...prev, data.annotation]);
      setWarnings(data.warnings || []);
    } catch (err) {
      console.error(err);
    }
    setSaving(false);
  };

  const handleRegionUpdate = useCallback(async (annId, update) => {
    setSaving(true);
    try {
      const data = await updateAnnotation(annId, update);
      setAnnotations((prev) =>
        prev.map((a) => (a.id === annId ? data.annotation : a))
      );
      setWarnings(data.warnings || []);
    } catch (err) {
      console.error(err);
    }
    setSaving(false);
  }, []);

  const handleDelete = useCallback(async (annId) => {
    setSaving(true);
    try {
      const data = await deleteAnnotation(annId);
      setAnnotations((prev) => prev.filter((a) => a.id !== annId));
      setWarnings(data.warnings || []);
    } catch (err) {
      console.error(err);
    }
    setSaving(false);
  }, []);

  const handleLabelChange = useCallback(async (annId, newLabel) => {
    setSaving(true);
    try {
      const data = await updateAnnotation(annId, { label: newLabel });
      setAnnotations((prev) =>
        prev.map((a) => (a.id === annId ? data.annotation : a))
      );
      setWarnings(data.warnings || []);
    } catch (err) {
      console.error(err);
    }
    setSaving(false);
  }, []);

  const handleNotesChange = useCallback(async (annId, newNotes) => {
    setSaving(true);
    try {
      const data = await updateAnnotation(annId, { notes: newNotes });
      setAnnotations((prev) =>
        prev.map((a) => (a.id === annId ? data.annotation : a))
      );
      setWarnings(data.warnings || []);
    } catch (err) {
      console.error(err);
    }
    setSaving(false);
  }, []);

  // Auto-save file note with debounce
  const handleFileNoteChange = (value) => {
    setFileNote(value);
    if (fileNoteTimerRef.current) clearTimeout(fileNoteTimerRef.current);
    fileNoteTimerRef.current = setTimeout(async () => {
      if (!currentSample) return;
      setFileNoteSaving(true);
      try {
        await updateSampleNote(currentSample.id, value);
      } catch (err) {
        console.error(err);
      }
      setFileNoteSaving(false);
    }, 800);
  };

  const handleComplete = async () => {
    if (!currentSample) return;
    try {
      const result = await markSampleComplete(currentSample.id);
      setSamples((prev) =>
        prev.map((s) =>
          s.id === currentSample.id ? { ...s, status: 'completed' } : s
        )
      );
      if (result.all_complete) {
        setAllComplete(true);
      } else {
        goNext();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSkip = async () => {
    if (!currentSample) return;
    try {
      await skipSample(currentSample.id);
      setSamples((prev) =>
        prev.map((s) =>
          s.id === currentSample.id ? { ...s, status: 'skipped' } : s
        )
      );
      goNext();
    } catch (err) {
      console.error(err);
    }
  };

  const handleFlag = async () => {
    if (!currentSample) return;
    try {
      if (isFlagged) {
        await unflagSample(currentSample.id);
        setSamples((prev) =>
          prev.map((s) =>
            s.id === currentSample.id ? { ...s, status: 'in_progress' } : s
          )
        );
      } else {
        await flagSample(currentSample.id);
        setSamples((prev) =>
          prev.map((s) =>
            s.id === currentSample.id ? { ...s, status: 'flagged' } : s
          )
        );
        goNext();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAiSuggest = async () => {
    if (!currentSample) return;
    setAiLoading(true);
    try {
      const suggestions = await getAiSuggestions(currentSample.id);
      setAiSuggestions(suggestions);
    } catch (err) {
      alert(err.response?.data?.detail || 'AI suggestions unavailable');
    }
    setAiLoading(false);
  };

  const acceptAiSuggestion = async (sug) => {
    if (!currentSample) return;
    setSaving(true);
    try {
      const data = await createAnnotation(currentSample.id, {
        label: sug.label,
        start_time: sug.start_time,
        end_time: sug.end_time,
        is_ai_suggestion: true,
        confidence: sug.confidence,
      });
      setAnnotations((prev) => [...prev, data.annotation]);
      setWarnings(data.warnings || []);
      // Remove accepted suggestion from list
      setAiSuggestions((prev) => prev?.filter((s) => s !== sug));
    } catch (err) {
      console.error(err);
    }
    setSaving(false);
  };

  const goNext = () => {
    if (currentIndex < orderedSamples.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const goPrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  // Keyboard navigation: Ctrl+Arrow, Q/E
  useEffect(() => {
    const handler = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
      if (e.key === 'ArrowRight' && e.ctrlKey) goNext();
      if (e.key === 'ArrowLeft' && e.ctrlKey) goPrev();
      if (e.key === 'e' || e.key === 'E') goNext();
      if (e.key === 'q' || e.key === 'Q') goPrev();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [currentIndex, orderedSamples.length]);

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg-primary)' }}>
        <Navbar />
        <div style={{ textAlign: 'center', padding: '80px', color: 'var(--text-secondary)' }}>
          Loading samples...
        </div>
      </div>
    );
  }

  if (allComplete) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg-primary)' }}>
        <Navbar />
        <div style={styles.completeContainer}>
          <PartyPopper size={64} color="var(--accent-green)" />
          <h1 style={{ fontSize: '1.8rem', fontWeight: 700 }}>All Done!</h1>
          <p style={{ color: 'var(--text-secondary)', maxWidth: '400px', textAlign: 'center' }}>
            You've completed all samples in this project. Your annotations have been
            automatically saved and are ready for administrator review.
          </p>
          <button className="btn btn-primary" onClick={() => navigate('/projects')}>
            <ArrowLeft size={16} /> Back to Projects
          </button>
        </div>
      </div>
    );
  }

  if (samples.length === 0) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg-primary)' }}>
        <Navbar />
        <div style={styles.completeContainer}>
          <FileAudio size={48} color="var(--text-muted)" />
          <p style={{ color: 'var(--text-secondary)' }}>No samples in this project yet.</p>
          <button className="btn btn-secondary" onClick={() => navigate('/projects')}>
            <ArrowLeft size={16} /> Back to Projects
          </button>
        </div>
      </div>
    );
  }

  const completedCount = samples.filter((s) => s.status === 'completed').length;
  const flaggedCount = samples.filter((s) => s.status === 'flagged').length;
  const completePct = Math.round((completedCount / samples.length) * 100);
  const flaggedPct = Math.round((flaggedCount / samples.length) * 100);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      {/* Top bar: sample nav + progress */}
      <div style={styles.topBar}>
        <div style={styles.navRow}>
          <button
            className="btn btn-secondary btn-sm"
            onClick={goPrev}
            disabled={currentIndex === 0}
            title="Previous (Q)"
          >
            <ChevronLeft size={16} /> Prev (Q)
          </button>
          <div style={styles.sampleInfo}>
            <FileAudio size={16} />
            <span style={{ fontWeight: 600 }}>
              {currentSample?.original_filename}
            </span>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
              ({currentIndex + 1} / {orderedSamples.length})
            </span>
            {currentSample?.status === 'completed' && (
              <span style={{ color: 'var(--accent-green)', fontSize: '0.8rem' }}>✓ Complete</span>
            )}
            {currentSample?.status === 'flagged' && (
              <span style={{ color: 'var(--accent-red)', fontSize: '0.8rem' }}>🚩 Flagged</span>
            )}
          </div>
          <button
            className="btn btn-secondary btn-sm"
            onClick={goNext}
            disabled={currentIndex >= orderedSamples.length - 1}
            title="Next (E)"
          >
            Next (E) <ChevronRight size={16} />
          </button>
        </div>

        {/* Progress bar with flagged segment */}
        <div style={styles.progressOuter}>
          <div style={{ ...styles.progressInner, width: `${completePct}%`, background: 'linear-gradient(90deg, var(--accent-blue), var(--accent-green))' }} />
          {flaggedCount > 0 && (
            <div style={{
              position: 'absolute',
              right: 0,
              top: 0,
              height: '100%',
              width: `${flaggedPct}%`,
              background: 'var(--accent-red)',
              opacity: 0.6,
              borderRadius: '0 10px 10px 0',
            }} />
          )}
          <span style={styles.progressLabel}>
            {completedCount}/{samples.length} completed
            {flaggedCount > 0 ? ` · ${flaggedCount} flagged` : ''}
            {` (${completePct}%)`}
          </span>
        </div>
      </div>

      {/* Main content */}
      <div style={styles.mainContent}>
        {/* Left: waveform + controls */}
        <div style={styles.leftPanel}>
          <LabelSelector activeLabel={activeLabel} onSelect={setActiveLabel} />

          <WaveformViewer
            audioUrl={currentSample ? `/audio/${currentSample.filename}` : null}
            annotations={annotations}
            activeLabel={activeLabel}
            sampleNotes={sampleNotes}
            onRegionCreate={handleRegionCreate}
            onRegionUpdate={handleRegionUpdate}
            readOnly={isAdmin}
            aiSuggestions={aiSuggestions}
          />

          {/* Action buttons */}
          <div style={styles.actions}>
            {!isAdmin && (
              <>
                <button className="btn btn-primary" onClick={handleComplete}>
                  <CheckCircle2 size={16} /> Mark Complete & Next
                </button>
                <button className="btn btn-secondary" onClick={handleSkip}>
                  <SkipForward size={16} /> Skip
                </button>
                <button
                  className={isFlagged ? 'btn btn-danger' : 'btn btn-secondary'}
                  onClick={handleFlag}
                  title={isFlagged ? 'Remove flag (currently flagged)' : 'Flag for review - revisit later'}
                >
                  <Flag size={16} />
                  {isFlagged ? 'Unflag' : 'Flag for Review'}
                </button>
              </>
            )}
            {user?.ai_suggestions_enabled && (
              <button
                className="btn btn-secondary"
                onClick={handleAiSuggest}
                disabled={aiLoading}
              >
                <Sparkles size={16} />
                {aiLoading ? 'Getting suggestions...' : 'AI Suggest'}
              </button>
            )}
            {saving && (
              <span style={{ fontSize: '0.8rem', color: 'var(--accent-blue)' }}>Saving...</span>
            )}
          </div>

          {/* Per-sample note (whole-file commentary) */}
          {!isAdmin && (
            <div style={styles.notesPanel}>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                📋 Sample Note — general observations about this recording:
              </label>
              <textarea
                style={styles.notesInput}
                rows={2}
                placeholder="e.g. Poor recording quality, patient coughing throughout, left lung..."
                value={fileNote}
                onChange={(e) => handleFileNoteChange(e.target.value)}
              />
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                {fileNoteSaving ? 'Saving...' : 'Auto-saves after you stop typing. Exported as a separate CSV.'}
              </span>
            </div>
          )}

          {/* Sample notes (especially useful for "Other" annotations) */}
          {!isAdmin && activeLabel === 'other' && (
            <div style={styles.notesPanel}>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                📝 Notes for "Other" annotations — describe the sound:
              </label>
              <textarea
                style={styles.notesInput}
                rows={2}
                placeholder="e.g. Stridor, pleural rub, equipment artefact..."
                value={sampleNotes}
                onChange={(e) => {
                  setSampleNotes(e.target.value);
                  sampleNotesRef.current = e.target.value;
                }}
              />
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                This note will be attached to the next "Other" region you draw.
              </span>
            </div>
          )}

          {/* AI suggestions list */}
          {aiSuggestions && aiSuggestions.length > 0 && (
            <div style={styles.aiPanel}>
              <h4 style={{ fontSize: '0.85rem', marginBottom: '8px' }}>
                🤖 AI Suggestions ({aiSuggestions.length})
              </h4>
              {aiSuggestions.map((sug, i) => (
                <div key={i} style={styles.aiItem}>
                  <span className={`badge badge-${sug.label}`}>{sug.label}</span>
                  <span style={{ fontFamily: 'monospace', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    {sug.start_time.toFixed(2)}s → {sug.end_time.toFixed(2)}s
                  </span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--accent-purple)' }}>
                    {(sug.confidence * 100).toFixed(0)}%
                  </span>
                  {!isAdmin && (
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={() => acceptAiSuggestion(sug)}
                    >
                      Accept
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: annotations sidebar */}
        <div style={styles.rightPanel}>
          <AnnotationList
            annotations={annotations}
            warnings={warnings}
            onDelete={handleDelete}
            onLabelChange={handleLabelChange}
            onNotesChange={handleNotesChange}
            readOnly={isAdmin}
          />
        </div>
      </div>
    </div>
  );
}

const styles = {
  topBar: {
    padding: '10px 20px',
    background: 'var(--bg-secondary)',
    borderBottom: '1px solid var(--border-color)',
  },
  navRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    marginBottom: '8px',
  },
  sampleInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '0.9rem',
  },
  progressOuter: {
    position: 'relative',
    height: '20px',
    background: 'var(--bg-tertiary)',
    borderRadius: '10px',
    overflow: 'hidden',
  },
  progressInner: {
    height: '100%',
    borderRadius: '10px',
    transition: 'width 0.3s ease',
  },
  progressLabel: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.72rem',
    fontWeight: 600,
    color: 'white',
    textShadow: '0 1px 2px rgba(0,0,0,0.5)',
  },
  mainContent: {
    flex: 1,
    display: 'flex',
    overflow: 'hidden',
  },
  leftPanel: {
    flex: 1,
    padding: '16px 20px',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  rightPanel: {
    width: '340px',
    minWidth: '300px',
    background: 'var(--bg-secondary)',
    borderLeft: '1px solid var(--border-color)',
    overflowY: 'auto',
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    flexWrap: 'wrap',
  },
  aiPanel: {
    background: 'var(--bg-secondary)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
    padding: '14px',
  },
  aiItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '6px 0',
    borderBottom: '1px solid var(--border-color)',
  },
  notesPanel: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    padding: '12px 14px',
    background: 'var(--bg-secondary)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
  },
  notesInput: {
    width: '100%',
    padding: '8px 12px',
    background: 'var(--bg-tertiary)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-sm)',
    color: 'var(--text-primary)',
    fontSize: '0.85rem',
    resize: 'vertical',
    fontFamily: 'inherit',
  },
  completeContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '20px',
    padding: '80px 20px',
    minHeight: 'calc(100vh - 56px)',
  },
};
