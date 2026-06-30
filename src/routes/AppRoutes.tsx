import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/useAuthStore';
import { AppLayout } from '@/components/layout/AppLayout';

// Pages
import Index from '@/pages/Index';
import Auth from '@/pages/Auth';
import Dashboard from '@/pages/Dashboard';
import StudyRooms from '@/pages/StudyRooms';
import StudyRoomView from '@/pages/StudyRoomView';
import DirectMessages from '@/pages/DirectMessages';
import ProfilePage from '@/pages/ProfilePage';
import Leaderboard from '@/pages/Leaderboard';
import ExamZone from '@/pages/ExamZone';
import AdminDashboard from '@/pages/AdminDashboard';
import MeetingLobby from '@/pages/MeetingLobby';
import MeetingRoomPage from '@/pages/MeetingRoomPage';
import ChannelChat from '@/pages/ChannelChat';
import ChannelRedirect from '@/pages/ChannelRedirect';
import GlobalJoinPage from '@/pages/GlobalJoinPage';
import NotFound from '@/pages/NotFound';
import VerifyEmail from '@/pages/VerifyEmail';
import FriendsHub from '@/pages/FriendsHub';
import AnalyticsDashboard from '@/pages/AnalyticsDashboard';
import SearchPage from '@/pages/SearchPage';
import StudyPlanner from '@/pages/StudyPlanner';
import Flashcards from '@/pages/Flashcards';

const ProtectedRoute = ({ children, adminOnly = false }: { children: React.ReactNode, adminOnly?: boolean }) => {
  const { isAuthenticated, user, isLoading } = useAuthStore();
  
  // Wait for auth initialization before deciding
  if (isLoading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-[#020617]">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  
  if (!isAuthenticated) return <Navigate to="/auth" replace />;
  if (adminOnly && !(user?.role === 'admin' || user?.isAdmin)) return <Navigate to="/app" replace />;
  
  return <>{children}</>;
};

export const AppRoutes = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Index />} />
        <Route path="/auth" element={<Auth />} />
        <Route path="/verify" element={<VerifyEmail />} />
        <Route path="/join" element={<GlobalJoinPage />} />
        <Route path="/join/:code" element={<GlobalJoinPage />} />

        <Route path="/app" element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }>
          <Route index element={<Dashboard />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="leaderboard" element={<Leaderboard />} />
          
          <Route path="study-rooms" element={<StudyRooms />} />
          <Route path="study-rooms/:roomId" element={<StudyRoomView />} />
          
          <Route path="dm" element={<DirectMessages />} />
          <Route path="dm/:conversationId" element={<DirectMessages />} />
          
          <Route path="channel" element={<ChannelRedirect />} />
          <Route path="channel/:channelId" element={<ChannelChat />} />
          
          <Route path="exams" element={<ExamZone />} />
          <Route path="search" element={<SearchPage />} />
          <Route path="planner" element={<StudyPlanner />} />
          <Route path="flashcards" element={<Flashcards />} />
          
          <Route path="join" element={<GlobalJoinPage />} />
          <Route path="join/:code" element={<GlobalJoinPage />} />
          <Route path="friends" element={<FriendsHub />} />
          <Route path="analytics" element={<AnalyticsDashboard />} />
          
          <Route path="meeting/:code" element={<MeetingLobby />} />
          <Route path="meeting/:code/room" element={<MeetingRoomPage />} />
          
          <Route path="admin" element={
            <ProtectedRoute adminOnly>
              <AdminDashboard />
            </ProtectedRoute>
          } />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
};
