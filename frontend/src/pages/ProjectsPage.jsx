import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getProjects } from '../api';
import Navbar from '../components/Navbar';
import { FolderOpen, FileAudio, Users, ChevronRight, CheckCircle2 } from 'lucide-react';

export default function ProjectsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getProjects()
      .then(setProjects)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <Navbar />
      <div style={styles.container}>
        <div style={styles.header}>
          <h1 style={styles.title}>
            <FolderOpen size={24} /> Your Projects
          </h1>
          <p style={styles.subtitle}>
            {user?.role === 'admin'
              ? 'All projects in the system'
              : 'Select a project to begin annotation'}
          </p>
        </div>

        {loading ? (
          <div style={styles.loading}>Loading projects...</div>
        ) : projects.length === 0 ? (
          <div style={styles.empty}>
            <FolderOpen size={48} color="var(--text-muted)" />
            <p>No projects assigned to you yet.</p>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Contact your administrator to get started.
            </p>
          </div>
        ) : (
          <div style={styles.grid}>
            {projects.map((project) => (
              <div
                key={project.id}
                style={styles.card}
                onClick={() => navigate(`/annotate/${project.id}`)}
              >
                <div style={styles.cardHeader}>
                  <h3 style={styles.cardTitle}>{project.name}</h3>
                  <span style={{
                    ...styles.statusBadge,
                    background: project.status === 'completed'
                      ? 'rgba(52,211,153,0.15)' : 'rgba(79,140,255,0.15)',
                    color: project.status === 'completed'
                      ? 'var(--accent-green)' : 'var(--accent-blue)',
                  }}>
                    {project.status === 'completed' && <CheckCircle2 size={12} />}
                    {project.status}
                  </span>
                </div>
                {project.description && (
                  <p style={styles.cardDesc}>{project.description}</p>
                )}
                <div style={styles.cardMeta}>
                  <span style={styles.metaItem}>
                    <FileAudio size={14} /> {project.sample_count} samples
                  </span>
                  {user?.role === 'admin' && (
                    <span style={styles.metaItem}>
                      <Users size={14} /> {project.assigned_users.length} annotators
                    </span>
                  )}
                </div>
                <div style={styles.cardAction}>
                  <span style={{ color: 'var(--accent-blue)', fontSize: '0.85rem' }}>
                    {user?.role === 'admin' ? 'View annotations' : 'Start annotating'}
                  </span>
                  <ChevronRight size={16} color="var(--accent-blue)" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  container: { maxWidth: '900px', margin: '0 auto', padding: '32px 24px' },
  header: { marginBottom: '28px' },
  title: {
    display: 'flex', alignItems: 'center', gap: '10px',
    fontSize: '1.5rem', fontWeight: 700,
  },
  subtitle: { color: 'var(--text-secondary)', marginTop: '6px', fontSize: '0.9rem' },
  loading: { color: 'var(--text-secondary)', textAlign: 'center', padding: '60px 0' },
  empty: {
    textAlign: 'center', padding: '80px 20px',
    color: 'var(--text-secondary)', display: 'flex',
    flexDirection: 'column', alignItems: 'center', gap: '12px',
  },
  grid: { display: 'flex', flexDirection: 'column', gap: '14px' },
  card: {
    background: 'var(--bg-secondary)', border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)', padding: '20px', cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  cardHeader: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: '6px',
  },
  cardTitle: { fontSize: '1.1rem', fontWeight: 600 },
  statusBadge: {
    display: 'inline-flex', alignItems: 'center', gap: '4px',
    padding: '3px 10px', borderRadius: '20px', fontSize: '0.75rem',
    fontWeight: 600, textTransform: 'capitalize',
  },
  cardDesc: {
    color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '12px',
  },
  cardMeta: { display: 'flex', gap: '18px', marginBottom: '14px' },
  metaItem: {
    display: 'inline-flex', alignItems: 'center', gap: '5px',
    fontSize: '0.8rem', color: 'var(--text-muted)',
  },
  cardAction: {
    display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px',
    borderTop: '1px solid var(--border-color)', paddingTop: '12px',
  },
};
