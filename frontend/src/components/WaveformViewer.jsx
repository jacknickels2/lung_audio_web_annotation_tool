import React, { useEffect, useRef, useState, useCallback } from 'react';
import WaveSurfer from 'wavesurfer.js';
import SpectrogramPlugin from 'wavesurfer.js/dist/plugins/spectrogram.js';
import RegionsPlugin from 'wavesurfer.js/dist/plugins/regions.js';
import TimelinePlugin from 'wavesurfer.js/dist/plugins/timeline.js';

const LABEL_COLORS = {
  inhale: 'rgba(79, 140, 255, 0.3)',
  exhale: 'rgba(56, 189, 193, 0.3)',
  wheeze: 'rgba(248, 113, 113, 0.3)',
  crackle: 'rgba(251, 191, 36, 0.3)',
  rhonchi: 'rgba(168, 85, 247, 0.3)',
  other: 'rgba(107, 112, 132, 0.25)',
};

const LABEL_BORDER_COLORS = {
  inhale: 'rgba(79, 140, 255, 0.8)',
  exhale: 'rgba(56, 189, 193, 0.8)',
  wheeze: 'rgba(248, 113, 113, 0.8)',
  crackle: 'rgba(251, 191, 36, 0.8)',
  rhonchi: 'rgba(168, 85, 247, 0.8)',
  other: 'rgba(107, 112, 132, 0.6)',
};

const AI_REGION_COLORS = {
  inhale: 'rgba(79, 140, 255, 0.12)',
  exhale: 'rgba(56, 189, 193, 0.12)',
  wheeze: 'rgba(248, 113, 113, 0.12)',
  crackle: 'rgba(251, 191, 36, 0.12)',
  rhonchi: 'rgba(168, 85, 247, 0.12)',
  other: 'rgba(107, 112, 132, 0.10)',
};

export default function WaveformViewer({
  audioUrl,
  annotations,
  activeLabel,
  sampleNotes,
  onRegionCreate,
  onRegionUpdate,
  onRegionRemove,
  aiSuggestions,
  readOnly,
}) {
  const containerRef = useRef(null);
  const wsRef = useRef(null);
  const regionsRef = useRef(null);
  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [zoom, setZoom] = useState(50);
  const activeLabelRef = useRef(activeLabel);
  const sampleNotesRef = useRef(sampleNotes || '');
  const onRegionCreateRef = useRef(onRegionCreate);
  const onRegionUpdateRef = useRef(onRegionUpdate);

  // Keep refs in sync so wavesurfer event handlers always use latest callbacks
  useEffect(() => {
    activeLabelRef.current = activeLabel;
  }, [activeLabel]);
  useEffect(() => {
    sampleNotesRef.current = sampleNotes || '';
  }, [sampleNotes]);
  useEffect(() => {
    onRegionCreateRef.current = onRegionCreate;
  }, [onRegionCreate]);
  useEffect(() => {
    onRegionUpdateRef.current = onRegionUpdate;
  }, [onRegionUpdate]);

  // Initialize WaveSurfer
  useEffect(() => {
    if (!containerRef.current || !audioUrl) return;

    // Clean up previous instance
    if (wsRef.current) {
      wsRef.current.destroy();
      wsRef.current = null;
    }

    const regions = RegionsPlugin.create();
    regionsRef.current = regions;

    const ws = WaveSurfer.create({
      container: containerRef.current,
      waveColor: 'rgba(79, 140, 255, 0.4)',
      progressColor: 'rgba(79, 140, 255, 0.7)',
      cursorColor: '#4f8cff',
      cursorWidth: 2,
      height: 100,
      barWidth: 2,
      barGap: 1,
      barRadius: 2,
      normalize: true,
      responsive: true,
      backend: 'WebAudio',
      plugins: [
        regions,
        TimelinePlugin.create({
          primaryLabelInterval: 1,
          secondaryLabelInterval: 0.5,
          primaryColor: 'var(--text-muted)',
          secondaryColor: 'var(--text-muted)',
          primaryFontColor: 'var(--text-muted)',
          secondaryFontColor: 'transparent',
          fontSize: 11,
        }),
        SpectrogramPlugin.create({
          labels: true,
          height: 180,
          splitChannels: false,
          colorMap: createColorMap(),
        }),
      ],
    });

    ws.on('ready', () => {
      setIsReady(true);
      setDuration(ws.getDuration());
    });

    ws.on('audioprocess', () => setCurrentTime(ws.getCurrentTime()));
    ws.on('seeking', () => setCurrentTime(ws.getCurrentTime()));
    ws.on('play', () => setIsPlaying(true));
    ws.on('pause', () => setIsPlaying(false));

    // Region created by user drag
    if (!readOnly) {
      regions.enableDragSelection({
        color: 'rgba(79, 140, 255, 0.15)',
      });

      regions.on('region-created', (region) => {
        // Skip if this region was added programmatically (has known id prefix)
        if (region.id.startsWith('ann-') || region.id.startsWith('ai-')) return;

        const label = activeLabelRef.current;

        region.setOptions({
          color: LABEL_COLORS[label] || LABEL_COLORS.inhale,
          content: label,
        });

        if (onRegionCreateRef.current) {
          const regionData = {
            label,
            start_time: Math.round(region.start * 1000) / 1000,
            end_time: Math.round(region.end * 1000) / 1000,
          };
          // Attach notes for "other" label directly from the ref
          if (label === 'other' && sampleNotesRef.current && sampleNotesRef.current.trim()) {
            regionData.notes = sampleNotesRef.current.trim();
          }
          onRegionCreateRef.current(regionData);
        }
        // Remove the temp drag region; we'll re-add from annotations state
        region.remove();
      });

      regions.on('region-updated', (region) => {
        if (region.id.startsWith('ai-')) return;
        const annId = parseInt(region.id.replace('ann-', ''));
        if (isNaN(annId)) return;

        if (onRegionUpdateRef.current) {
          onRegionUpdateRef.current(annId, {
            start_time: Math.round(region.start * 1000) / 1000,
            end_time: Math.round(region.end * 1000) / 1000,
          });
        }
      });
    }

    ws.load(audioUrl);
    wsRef.current = ws;

    return () => {
      ws.destroy();
      wsRef.current = null;
      regionsRef.current = null;
      setIsReady(false);
    };
  }, [audioUrl]);

  // Sync annotation regions
  useEffect(() => {
    if (!regionsRef.current || !isReady) return;
    const regions = regionsRef.current;

    // Clear existing annotation regions
    regions.getRegions().forEach((r) => {
      if (r.id.startsWith('ann-')) r.remove();
    });

    // Add from state
    annotations.forEach((ann) => {
      regions.addRegion({
        id: `ann-${ann.id}`,
        start: ann.start_time,
        end: ann.end_time,
        color: LABEL_COLORS[ann.label] || LABEL_COLORS.inhale,
        content: ann.label,
        drag: !readOnly,
        resize: !readOnly,
      });
    });
  }, [annotations, isReady, readOnly]);

  // Sync AI suggestion regions
  useEffect(() => {
    if (!regionsRef.current || !isReady) return;
    const regions = regionsRef.current;

    // Clear existing AI regions
    regions.getRegions().forEach((r) => {
      if (r.id.startsWith('ai-')) r.remove();
    });

    if (aiSuggestions) {
      aiSuggestions.forEach((sug, i) => {
        regions.addRegion({
          id: `ai-${i}`,
          start: sug.start_time,
          end: sug.end_time,
          color: AI_REGION_COLORS[sug.label] || AI_REGION_COLORS.inhale,
          content: `🤖 ${sug.label} (${(sug.confidence * 100).toFixed(0)}%)`,
          drag: false,
          resize: false,
        });
      });
    }
  }, [aiSuggestions, isReady]);

  // Zoom
  useEffect(() => {
    if (wsRef.current && isReady) {
      wsRef.current.zoom(zoom);
    }
  }, [zoom, isReady]);

  const togglePlayPause = useCallback(() => {
    if (wsRef.current) wsRef.current.playPause();
  }, []);

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 100);
    return `${m}:${String(s).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [togglePlayPause]);

  return (
    <div style={styles.container}>
      {/* Controls */}
      <div style={styles.controls}>
        <button onClick={togglePlayPause} className="btn btn-primary btn-sm">
          {isPlaying ? '⏸ Pause' : '▶ Play'}
        </button>
        <span style={styles.time}>
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>
        <div style={styles.zoomControl}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Zoom</span>
          <input
            type="range"
            min="10"
            max="500"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            style={{ width: '120px', accentColor: 'var(--accent-blue)' }}
          />
        </div>
        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          Space = Play/Pause · Drag on waveform to annotate
        </span>
      </div>

      {/* Waveform, timeline, and spectrogram all render inside wavesurfer's own scroll container */}
      <div ref={containerRef} style={styles.waveform} />
    </div>
  );
}

function createColorMap() {
  // Dark-themed spectrogram color map (256 entries)
  const colors = [];
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    if (t < 0.33) {
      const s = t / 0.33;
      colors.push([0, 0, Math.floor(s * 100) / 255, 1]);
    } else if (t < 0.66) {
      const s = (t - 0.33) / 0.33;
      colors.push([Math.floor(s * 79) / 255, Math.floor(40 + s * 100) / 255, Math.floor(100 - s * 50) / 255, 1]);
    } else {
      const s = (t - 0.66) / 0.34;
      colors.push([Math.floor(79 + s * 176) / 255, Math.floor(140 + s * 115) / 255, Math.floor(50 + s * 50) / 255, 1]);
    }
  }
  return colors;
}

const styles = {
  container: {
    background: 'var(--bg-secondary)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
    overflow: 'hidden',
  },
  controls: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    padding: '10px 16px',
    borderBottom: '1px solid var(--border-color)',
    flexWrap: 'wrap',
  },
  time: {
    fontFamily: 'monospace',
    fontSize: '0.85rem',
    color: 'var(--text-secondary)',
    minWidth: '110px',
  },
  zoomControl: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  waveform: {
    padding: '8px 0 0 0',
  },
};
