import React, { useEffect, useState, useRef } from 'react';
import { Routes, Route, Link, useNavigate, useLocation } from 'react-router-dom';
import Navbar from '../components/Navbar';
import {
  getUsers, createUser, updateUser, deleteUser,
  getProjects, createProject, deleteProject,
  assignUser, unassignUser, uploadSamples,
  getProjectStats, exportAnnotations,
} from '../api';
import {
  Users, FolderPlus, Upload, Plus, Trash2, Shield,
  UserPlus, BarChart3, Download, Settings, Link2,
  LinkIcon, Unlink, Eye, RefreshCw, Copy, Check,
} from 'lucide-react';

/* ═══════════════════════════════════════════════════════════════════ */
/*  Admin Dashboard Layout                                             */
/* ═══════════════════════════════════════════════════════════════════ */
export default function AdminDashboard() {
  const location = useLocation();

  const tabs = [
    { path: '/admin', label: 'Projects', icon: FolderPlus },
    { path: '/admin/users', label: 'Users', icon: Users },
  ];

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <Navbar />
      <div style={styles.layout}>
        {/* Sidebar */}
        <div style={styles.sidebar}>
          <div style={styles.sidebarHeader}>
            <Shield size={18} color="var(--accent-blue)" />
            <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>Admin Panel</span>
          </div>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = location.pathname === tab.path;
            return (
              <Link
                key={tab.path}
                to={tab.path}
                style={{
                  ...styles.sidebarLink,
                  background: isActive ? 'var(--bg-tertiary)' : 'transparent',
                  color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
              >
                <Icon size={16} /> {tab.label}
              </Link>
            );
          })}
        </div>

        {/* Content */}
        <div style={styles.content}>
          <Routes>
            <Route path="/" element={<ProjectsPanel />} />
            <Route path="/users" element={<UsersPanel />} />
          </Routes>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════ */
/*  Projects Management                                                */
/* ═══════════════════════════════════════════════════════════════════ */
function ProjectsPanel() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [stats, setStats] = useState({});
  const [expandedId, setExpandedId] = useState(null);
  const fileInputRef = useRef(null);
  const [uploadProjectId, setUploadProjectId] = useState(null);
  const [assignUserId, setAssignUserId] = useState('');

  const load = async () => {
    const [p, u] = await Promise.all([getProjects(), getUsers()]);
    setProjects(p);
    setUsers(u.filter((u) => u.role === 'annotator'));
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    await createProject({ name, description: desc });
    setName(''); setDesc(''); setShowCreate(false);
    load();
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this project and all its data?')) return;
    await deleteProject(id);
    load();
  };

  const handleUpload = async (e) => {
    if (!uploadProjectId || !e.target.files.length) return;
    await uploadSamples(uploadProjectId, Array.from(e.target.files));
    setUploadProjectId(null);
    e.target.value = '';
    load();
  };

  const handleAssign = async (projectId) => {
    if (!assignUserId) return;
    await assignUser(projectId, parseInt(assignUserId));
    setAssignUserId('');
    loadStats(projectId);
    load();
  };

  const handleUnassign = async (projectId, userId) => {
    await unassignUser(projectId, userId);
    loadStats(projectId);
    load();
  };

  const loadStats = async (projectId) => {
    const s = await getProjectStats(projectId);
    setStats((prev) => ({ ...prev, [projectId]: s }));
  };

  const handleExpand = (id) => {
    if (expandedId === id) {
      setExpandedId(null);
    } else {
      setExpandedId(id);
      loadStats(id);
    }
  };

  const handleExport = async (projectId, format) => {
    try {
      const data = await exportAnnotations(projectId, format);
      if (format === 'json') {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        downloadBlob(blob, `project_${projectId}_annotations.json`);
      }
    } catch (err) {
      alert('Export failed: ' + (err.response?.data?.detail || err.message));
    }
  };

  const handleExportCSV = async (projectId) => {
    try {
      const response = await fetch(`/api/annotations/export/${projectId}?format=csv`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      const blob = await response.blob();
      downloadBlob(blob, `project_${projectId}_annotations.csv`);
    } catch (err) {
      alert('Export failed');
    }
  };

  const handleExportSampleNotesCSV = async (projectId) => {
    try {
      const response = await fetch(`/api/annotations/export/${projectId}/sample-notes?format=csv`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      const blob = await response.blob();
      downloadBlob(blob, `project_${projectId}_sample_notes.csv`);
    } catch (err) {
      alert('Export failed');
    }
  };

  return (
    <div>
      <div style={styles.panelHeader}>
        <h2 style={styles.panelTitle}>Projects</h2>
        <button className="btn btn-primary btn-sm" onClick={() => setShowCreate(!showCreate)}>
          <Plus size={14} /> New Project
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} style={styles.createForm}>
          <input className="input" placeholder="Project name" value={name} onChange={(e) => setName(e.target.value)} required />
          <input className="input" placeholder="Description (optional)" value={desc} onChange={(e) => setDesc(e.target.value)} />
          <div style={{ display: 'flex', gap: '8px' }}>
            <button className="btn btn-primary btn-sm" type="submit">Create</button>
            <button className="btn btn-secondary btn-sm" type="button" onClick={() => setShowCreate(false)}>Cancel</button>
          </div>
        </form>
      )}

      <input type="file" ref={fileInputRef} style={{ display: 'none' }} multiple accept="audio/*,.wav,.mp3,.flac,.ogg" onChange={handleUpload} />

      <div style={styles.tableContainer}>
        {projects.map((p) => (
          <div key={p.id} style={styles.projectCard}>
            <div style={styles.projectRow} onClick={() => handleExpand(p.id)}>
              <div>
                <div style={{ fontWeight: 600 }}>{p.name}</div>
                {p.description && <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{p.description}</div>}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {p.sample_count} samples · {p.assigned_users.length} annotators
                </span>
                <span className={`badge badge-${p.status === 'completed' ? 'inhale' : 'other'}`}>{p.status}</span>
              </div>
            </div>

            {expandedId === p.id && (
              <div style={styles.expandedPanel}>
                {/* Upload */}
                <div style={styles.actionRow}>
                  <button className="btn btn-secondary btn-sm" onClick={() => { setUploadProjectId(p.id); fileInputRef.current?.click(); }}>
                    <Upload size={14} /> Upload Audio Files
                  </button>
                  <button className="btn btn-secondary btn-sm" onClick={() => navigate(`/annotate/${p.id}`)}>
                    <Eye size={14} /> View Annotations
                  </button>
                  <button className="btn btn-secondary btn-sm" onClick={() => handleExport(p.id, 'json')}>
                    <Download size={14} /> Export JSON
                  </button>
                  <button className="btn btn-secondary btn-sm" onClick={() => handleExportCSV(p.id)}>
                    <Download size={14} /> Export CSV
                  </button>
                  <button className="btn btn-secondary btn-sm" onClick={() => handleExportSampleNotesCSV(p.id)}>
                    <Download size={14} /> Export Sample Notes
                  </button>
                  <button className="btn btn-danger btn-sm" onClick={() => handleDelete(p.id)}>
                    <Trash2 size={14} /> Delete
                  </button>
                </div>

                {/* Assign user */}
                <div style={styles.assignRow}>
                  <select className="input" style={{ width: '200px' }} value={assignUserId} onChange={(e) => setAssignUserId(e.target.value)}>
                    <option value="">Assign annotator...</option>
                    {users.filter((u) => !p.assigned_users.includes(u.display_name)).map((u) => (
                      <option key={u.id} value={u.id}>{u.display_name} ({u.username})</option>
                    ))}
                  </select>
                  <button className="btn btn-primary btn-sm" onClick={() => handleAssign(p.id)} disabled={!assignUserId}>
                    <UserPlus size={14} /> Assign
                  </button>
                </div>

                {/* Stats */}
                {stats[p.id] && (
                  <div style={styles.statsSection}>
                    <h4 style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '8px' }}>
                      <BarChart3 size={14} /> Progress
                    </h4>
                    {stats[p.id].assignments.length === 0 ? (
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No annotators assigned yet.</div>
                    ) : (
                      stats[p.id].assignments.map((a) => (
                        <div key={a.user_id} style={styles.statRow}>
                          <span style={{ fontWeight: 500 }}>{a.display_name}</span>
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                            {a.samples_completed}/{stats[p.id].total_samples} samples · {a.total_annotations} annotations
                            {a.completed_at && <span style={{ color: 'var(--accent-green)' }}> ✓ Done</span>}
                          </span>
                          <button className="btn btn-sm" style={{ color: 'var(--accent-red)', background: 'none', padding: '2px' }} onClick={() => handleUnassign(p.id, a.user_id)}>
                            <Unlink size={12} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
        {projects.length === 0 && (
          <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
            No projects yet. Create one to get started.
          </div>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════ */
/*  Users Management                                                   */
/* ═══════════════════════════════════════════════════════════════════ */
function UsersPanel() {
  const [users, setUsers] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ username: '', password: '', display_name: '', ai_suggestions_enabled: false });
  const [copied, setCopied] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const WORDS = [
    'apple','arrow','badge','baker','beach','berry','blade','blaze','bloom','board',
    'brave','brick','brook','brush','candy','cedar','chain','chalk','chase','chess',
    'cliff','cloud','coral','crane','crown','curve','daisy','delta','draft','dream',
    'eagle','ember','fence','flame','flash','flint','forge','frost','glade','grape',
    'grove','haven','hazel','heart','heron','honey','ivory','jewel','knock','lance',
    'lemon','light','lilac','lotus','lunar','maple','marsh','melon','mirth','moose',
    'noble','ocean','olive','onion','otter','paint','patch','peach','pearl','penny',
    'piano','pilot','pixel','plank','plume','polar','pride','prism','pulse','quail',
    'queen','quest','radar','raven','realm','ridge','river','robin','rocky','royal',
    'rusty','sage','sandy','satin','scout','shade','shell','shore','slate','solar',
    'spark','spice','spine','stamp','steam','steel','stone','storm','sugar','swift',
    'table','tango','thorn','tiger','torch','tower','trail','tulip','twist','umbra',
    'unity','valve','vault','vigor','viola','viper','vivid','waltz','watch','wheat',
    'white','willow','windy','witch','wolf','woven','yacht','zebra','zesty','ridge',
  ];

  const generatePassphrase = () => {
    const words = [];
    for (let i = 0; i < 4; i++) {
      words.push(WORDS[Math.floor(Math.random() * WORDS.length)]);
    }
    return words.join('_');
  };

  const handleGenerate = () => {
    const pw = generatePassphrase();
    setForm((f) => ({ ...f, password: pw }));
    setShowPassword(true);
    setCopied(false);
  };

  const handleCopy = async () => {
    if (!form.password) return;
    try {
      await navigator.clipboard.writeText(form.password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = form.password;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const load = () => getUsers().then(setUsers).catch(console.error);
  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    await createUser({ ...form, role: 'annotator' });
    setForm({ username: '', password: '', display_name: '', ai_suggestions_enabled: false });
    setShowCreate(false);
    setShowPassword(false);
    setCopied(false);
    load();
  };

  const toggleAi = async (user) => {
    await updateUser(user.id, { ai_suggestions_enabled: !user.ai_suggestions_enabled });
    load();
  };

  const toggleActive = async (user) => {
    await updateUser(user.id, { is_active: !user.is_active });
    load();
  };

  const handleDeleteUser = async (user) => {
    if (!confirm(`Delete user "${user.display_name}"?`)) return;
    await deleteUser(user.id);
    load();
  };

  return (
    <div>
      <div style={styles.panelHeader}>
        <h2 style={styles.panelTitle}>Users</h2>
        <button className="btn btn-primary btn-sm" onClick={() => setShowCreate(!showCreate)}>
          <UserPlus size={14} /> New User
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} style={styles.createForm}>
          <input className="input" placeholder="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
          <input className="input" placeholder="Display name" value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} required />
          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            <input
              className="input"
              type={showPassword ? 'text' : 'password'}
              placeholder="Password"
              value={form.password}
              onChange={(e) => { setForm({ ...form, password: e.target.value }); setCopied(false); }}
              required
              style={{ flex: 1 }}
            />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleGenerate}
              title="Generate random passphrase"
              style={{ whiteSpace: 'nowrap' }}
            >
              <RefreshCw size={13} /> Generate
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleCopy}
              disabled={!form.password}
              title="Copy password to clipboard"
              style={{ whiteSpace: 'nowrap', color: copied ? 'var(--accent-green)' : undefined }}
            >
              {copied ? <><Check size={13} /> Copied!</> : <><Copy size={13} /> Copy</>}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowPassword(!showPassword)}
              title={showPassword ? 'Hide password' : 'Show password'}
              style={{ whiteSpace: 'nowrap' }}
            >
              <Eye size={13} /> {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            <input type="checkbox" checked={form.ai_suggestions_enabled} onChange={(e) => setForm({ ...form, ai_suggestions_enabled: e.target.checked })} />
            Enable AI suggestions
          </label>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button className="btn btn-primary btn-sm" type="submit">Create</button>
            <button className="btn btn-secondary btn-sm" type="button" onClick={() => setShowCreate(false)}>Cancel</button>
          </div>
        </form>
      )}

      <div style={styles.tableContainer}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Username</th>
              <th style={styles.th}>Display Name</th>
              <th style={styles.th}>Role</th>
              <th style={styles.th}>AI</th>
              <th style={styles.th}>Active</th>
              <th style={styles.th}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td style={styles.td}>{u.username}</td>
                <td style={styles.td}>{u.display_name}</td>
                <td style={styles.td}>
                  <span className={`badge ${u.role === 'admin' ? 'badge-inhale' : 'badge-other'}`}>{u.role}</span>
                </td>
                <td style={styles.td}>
                  {u.role !== 'admin' && (
                    <button
                      onClick={() => toggleAi(u)}
                      style={{ ...styles.toggleBtn, color: u.ai_suggestions_enabled ? 'var(--accent-green)' : 'var(--text-muted)' }}
                    >
                      {u.ai_suggestions_enabled ? '✓ Enabled' : '✗ Disabled'}
                    </button>
                  )}
                </td>
                <td style={styles.td}>
                  {u.role !== 'admin' && (
                    <button
                      onClick={() => toggleActive(u)}
                      style={{ ...styles.toggleBtn, color: u.is_active ? 'var(--accent-green)' : 'var(--accent-red)' }}
                    >
                      {u.is_active ? '✓ Active' : '✗ Disabled'}
                    </button>
                  )}
                </td>
                <td style={styles.td}>
                  {u.role !== 'admin' && (
                    <button onClick={() => handleDeleteUser(u)} style={{ ...styles.toggleBtn, color: 'var(--accent-red)' }}>
                      <Trash2 size={13} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════ */
/*  Helpers                                                            */
/* ═══════════════════════════════════════════════════════════════════ */
function downloadBlob(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

/* ═══════════════════════════════════════════════════════════════════ */
/*  Styles                                                             */
/* ═══════════════════════════════════════════════════════════════════ */
const styles = {
  layout: { display: 'flex', minHeight: 'calc(100vh - 56px)' },
  sidebar: {
    width: '220px',
    background: 'var(--bg-secondary)',
    borderRight: '1px solid var(--border-color)',
    padding: '14px 10px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  sidebarHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 10px',
    marginBottom: '8px',
  },
  sidebarLink: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 12px',
    borderRadius: 'var(--radius-sm)',
    fontSize: '0.875rem',
    textDecoration: 'none',
    transition: 'all 0.15s ease',
  },
  content: { flex: 1, padding: '24px 28px', overflowY: 'auto' },
  panelHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '20px',
  },
  panelTitle: { fontSize: '1.3rem', fontWeight: 700 },
  createForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    background: 'var(--bg-secondary)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
    padding: '16px',
    marginBottom: '20px',
    maxWidth: '400px',
  },
  tableContainer: { marginTop: '8px' },
  projectCard: {
    background: 'var(--bg-secondary)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
    marginBottom: '10px',
    overflow: 'hidden',
  },
  projectRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '14px 18px',
    cursor: 'pointer',
    transition: 'background 0.1s',
  },
  expandedPanel: {
    padding: '14px 18px',
    borderTop: '1px solid var(--border-color)',
    background: 'var(--bg-tertiary)',
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
  },
  actionRow: { display: 'flex', gap: '8px', flexWrap: 'wrap' },
  assignRow: { display: 'flex', gap: '8px', alignItems: 'center' },
  statsSection: { padding: '8px 0' },
  statRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '6px 0',
    borderBottom: '1px solid var(--border-color)',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    background: 'var(--bg-secondary)',
    borderRadius: 'var(--radius-md)',
    overflow: 'hidden',
    border: '1px solid var(--border-color)',
  },
  th: {
    padding: '10px 14px',
    textAlign: 'left',
    fontSize: '0.78rem',
    fontWeight: 600,
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    borderBottom: '1px solid var(--border-color)',
    background: 'var(--bg-tertiary)',
  },
  td: {
    padding: '10px 14px',
    fontSize: '0.875rem',
    borderBottom: '1px solid var(--border-color)',
  },
  toggleBtn: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    fontSize: '0.8rem',
    fontWeight: 500,
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
  },
};
