import axios from 'axios';

let rawApiUrl = import.meta.env.VITE_API_URL || 'https://studyhub-backend-rxk1.onrender.com/api';
if (rawApiUrl && !rawApiUrl.endsWith('/api') && !rawApiUrl.endsWith('/api/')) {
  rawApiUrl = rawApiUrl.replace(/\/$/, '') + '/api';
}
const API_URL = rawApiUrl;

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add a request interceptor to add the JWT token to headers
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

export const apiService = {
  auth: {
    signup: (data: any) => api.post('/auth/signup', data),
    login: (data: any) => api.post('/auth/login', data),
    verify: (token: string) => api.post('/auth/verify', { token }),
    getMe: () => api.get('/auth/me'),
    getUsers: () => api.get('/users'),
  },
  invite: {
    request: (email: string) => api.post('/invite/request', { email }),
  },
  rooms: {
    getAll: (group?: string) => api.get('/rooms', { params: { group } }),
    create: (data: any) => api.post('/rooms', data),
    join: (roomId: string) => api.post(`/rooms/${roomId}/join`),
  },
  messages: {
    getRoomMessages: (roomId: string) => api.get(`/messages/room/${roomId}`),
    getConversationMessages: (conversationId: string) => api.get(`/messages/conversation/${conversationId}/messages`),
    getConversation: (conversationId: string) => api.get(`/conversations/${conversationId}`),
    getDM: (userId: string) => api.get(`/messages/dm/${userId}`),
    getOrCreateConversation: (recipientId: string) => api.post('/messages/conversation', { recipientId }),
    sendMessage: (data: any) => api.post('/messages', data),
    markSeen: (messageIds: string[]) => api.patch('/messages/seen', { messageIds }),
    markDelivered: (messageIds: string[]) => api.patch('/messages/delivered', { messageIds }),
  },
  notifications: {
    getAll: () => api.get('/notifications'),
    markRead: (id: string) => api.patch(`/notifications/${id}/read`),
    markAllRead: () => api.post('/notifications/read-all'),
  },
  upload: {
    file: (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
    }
  },
  exams: {
    getAll: () => api.get('/exams'),
    getById: (id: string) => api.get(`/exams/${id}`),
    create: (data: any) => api.post('/exams', data),
    submit: (id: string, data: any) => api.post(`/exams/${id}/submit`, data),
    getMySubmissions: () => api.get('/exams/submissions/mine'),
    getLeaderboard: (id: string) => api.get(`/exams/${id}/leaderboard`),
  },
  meetings: {
    create: (data: any) => api.post('/meetings/create', data),
    getByCode: (code: string) => api.get(`/meetings/${code}`),
    verify: (data: any) => api.post('/meetings/verify', data),
    join: (code: string) => api.post(`/meetings/${code}/join`),
    end: (code: string) => api.delete(`/meetings/${code}/end`),
  },
  friends: {
    sendRequest: (recipientId: string) => api.post(`/friends/request/${recipientId}`),
    respond: (requestId: string, status: 'accepted' | 'rejected') => api.post(`/friends/respond/${requestId}`, { status }),
    getFriends: () => api.get('/friends/my-friends'),
    getPending: () => api.get('/friends/pending'),
    getSent: () => api.get('/friends/sent'),
    removeFriend: (friendId: string) => api.delete(`/friends/remove/${friendId}`),
    blockUser: (targetId: string) => api.post(`/friends/block/${targetId}`),
    unblockUser: (targetId: string) => api.post(`/friends/unblock/${targetId}`),
    getBlocked: () => api.get('/friends/blocked'),
    searchUsers: (q: string) => api.get('/friends/search', { params: { q } }),
  },
  users: {
    getStats: () => api.get('/users/profile/stats'),
    updateProfile: (data: { displayName: string; bio: string }) => api.patch('/users/profile', data),
    updateAvatar: (file: File) => {
      const formData = new FormData();
      formData.append('avatar', file);
      return api.patch('/users/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
    },
    updateBanner: (file: File) => {
      const formData = new FormData();
      formData.append('banner', file);
      return api.patch('/users/banner', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
    },
  },
  get: (url: string, config?: any) => api.get(url, config),
  post: (url: string, data?: any) => api.post(url, data),
};

export default api;
