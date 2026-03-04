import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
});

// Attach token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;

// ─── Auth ─────────────────────────────────────────────────────────────
export async function login(username, password) {
  const res = await api.post('/auth/login', { username, password });
  return res.data;
}

export async function getMe() {
  const res = await api.get('/auth/me');
  return res.data;
}

// ─── Users ────────────────────────────────────────────────────────────
export async function getUsers() {
  const res = await api.get('/users/');
  return res.data;
}

export async function createUser(data) {
  const res = await api.post('/users/', data);
  return res.data;
}

export async function updateUser(userId, data) {
  const res = await api.put(`/users/${userId}`, data);
  return res.data;
}

export async function deleteUser(userId) {
  await api.delete(`/users/${userId}`);
}

// ─── Projects ─────────────────────────────────────────────────────────
export async function getProjects() {
  const res = await api.get('/projects/');
  return res.data;
}

export async function createProject(data) {
  const res = await api.post('/projects/', data);
  return res.data;
}

export async function updateProject(projectId, data) {
  const res = await api.put(`/projects/${projectId}`, data);
  return res.data;
}

export async function deleteProject(projectId) {
  await api.delete(`/projects/${projectId}`);
}

export async function assignUser(projectId, userId) {
  const res = await api.post(`/projects/${projectId}/assign`, { user_id: userId, project_id: projectId });
  return res.data;
}

export async function unassignUser(projectId, userId) {
  await api.delete(`/projects/${projectId}/assign/${userId}`);
}

export async function uploadSamples(projectId, files) {
  const formData = new FormData();
  for (const file of files) {
    formData.append('files', file);
  }
  const res = await api.post(`/projects/${projectId}/samples/upload`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data;
}

export async function getSamples(projectId) {
  const res = await api.get(`/projects/${projectId}/samples`);
  return res.data;
}

export async function getProjectStats(projectId) {
  const res = await api.get(`/projects/${projectId}/stats`);
  return res.data;
}

// ─── Annotations ──────────────────────────────────────────────────────
export async function getAnnotations(sampleId) {
  const res = await api.get(`/annotations/sample/${sampleId}`);
  return res.data;
}

export async function createAnnotation(sampleId, data) {
  const res = await api.post(`/annotations/sample/${sampleId}`, data);
  return res.data;
}

export async function updateAnnotation(annotationId, data) {
  const res = await api.put(`/annotations/${annotationId}`, data);
  return res.data;
}

export async function deleteAnnotation(annotationId) {
  const res = await api.delete(`/annotations/${annotationId}`);
  return res.data;
}

export async function markSampleComplete(sampleId) {
  const res = await api.post(`/annotations/sample/${sampleId}/complete`);
  return res.data;
}

export async function skipSample(sampleId) {
  const res = await api.post(`/annotations/sample/${sampleId}/skip`);
  return res.data;
}

export async function flagSample(sampleId) {
  const res = await api.post(`/annotations/sample/${sampleId}/flag`);
  return res.data;
}

export async function unflagSample(sampleId) {
  const res = await api.post(`/annotations/sample/${sampleId}/unflag`);
  return res.data;
}

export async function getAiSuggestions(sampleId) {
  const res = await api.post(`/annotations/sample/${sampleId}/ai-suggest`);
  return res.data;
}

export async function exportAnnotations(projectId, format = 'json') {
  const res = await api.get(`/annotations/export/${projectId}?format=${format}`);
  return res.data;
}

export async function getSampleNote(sampleId) {
  const res = await api.get(`/annotations/sample/${sampleId}/notes`);
  return res.data;
}

export async function updateSampleNote(sampleId, notes) {
  const res = await api.put(`/annotations/sample/${sampleId}/notes`, { notes });
  return res.data;
}
