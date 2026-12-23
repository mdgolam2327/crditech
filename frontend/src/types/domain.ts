export type View = 'marketplace' | 'classroom' | 'sponsors' | 'profile';
export type Navigate = (view: View | 'settings' | 'studio') => void;
export type Dialog = 'login' | 'register' | 'wallet' | 'publish' | 'upload' | 'live' | null;
export type User = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  credits?: number;
  address?: string;
  avatar?: string;
  bio?: string;
  skills?: string;
  followerCount?: number;
  followingCount?: number;
  createdAt?: string;
};
export type Creator = Partial<Omit<User, 'id'>> & {
  id: string | null;
  fullName: string;
  isFollowing?: boolean;
};
export type SignUp = Pick<User, 'fullName' | 'email' | 'phone' | 'address'> & { password: string };
export interface Account {
  name: string;
  id?: string;
  email?: string;
  phone?: string;
  enrolledCourseIds?: string[];
  role: string;
  credits: number;
  cash: number;
  tier: string;
  tierProgress: number;
  studentsTaught: number;
  totalCreditsEarned: number;
  totalCashEarned: number;
  avatar: string;
}
export interface Course {
  id: string;
  userId?: string;
  title: string;
  category: string;
  categoryName: string;
  instructor: { name: string; avatar?: string; studentsTaught?: number };
  creditPrice: number;
  cashFee: number | null;
  pricingModel: string;
  desc: string;
  tags?: string;
  format: string;
  duration: string;
  videoUrl: string;
  thumbnail: string;
  notes: string;
  syllabus: { title: string; duration?: string }[];
  isLive?: boolean;
  liveStatus?: string;
  streamId?: string;
  createdAt?: string;
  supportCount?: number;
  views?: number;
  rating: number;
  reviewsCount: number;
}
export type CourseDraft = Partial<Course> & Pick<Course, 'title' | 'category' | 'pricingModel'>;
export interface Sponsor {
  id: string;
  brand: string;
  claimed: boolean;
  bonusCredits: number;
  logo: string;
  headline: string;
  desc: string;
  category: string;
}
export interface Entry {
  id: string;
  title: string;
  type: string;
  amount: string;
  date: string;
}
export interface Preferences {
  theme: string;
  emailNotifications: boolean;
  courseAlerts: boolean;
  activityPrivacy: boolean;
}
export interface Playlist {
  description?: string;
  id: string;
  title: string;
  thumbnail?: string;
  itemCount: number;
  containsCourse?: boolean;
  createdAt: string;
}
export interface Download {
  fileType?: string;
  id: string;
  title: string;
  fileUrl: string;
  downloadedAt: string;
}
export interface Comment {
  id: string;
  author: string;
  text: string;
  avatar?: string;
  createdAt: string;
}
export interface LiveUpdate {
  type: string;
  course?: Course;
  streamId: string;
  courseId: string;
  isLive: boolean;
  liveStatus: string;
  videoUrl?: string;
}
export interface Signal {
  type: string;
  fromClientId: string;
  streamId: string;
  liveStatus: string;
  payload?: { sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };
}
export interface ViewerCallbacks {
  onStatusChange: (state: string, message: string) => void;
  onStreamReady: (stream: MediaStream) => void;
  onError: (msg: string) => void;
}
export interface ViewerOptions extends ViewerCallbacks {
  courseId: string;
  streamId: string;
  liveStatus: string;
}
export type HostOptions = { courseId: string; streamId: string; stream: MediaStream };
declare global {
  interface Window {
    activeLiveExtraStreams?: MediaStream[];
    activeLiveMixerTimer?: ReturnType<typeof setInterval> | null;
    showToast: (title: string, desc: string, type?: string) => void;
    navigateTo: Navigate;
    activeLocalLiveStream?: MediaStream | null;
    activeLiveRecorder?: MediaRecorder | null;
    liveRecordedChunks: Blob[];
  }
  interface WindowEventMap {
    'crditeach:live-update': CustomEvent<LiveUpdate>;
  }
}
