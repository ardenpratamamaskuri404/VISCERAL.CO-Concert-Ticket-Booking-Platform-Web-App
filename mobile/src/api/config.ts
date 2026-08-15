import { Platform } from 'react-native';

// Untuk perangkat fisik (Expo Go / APK), set variabel env berikut di .env project:
//   EXPO_PUBLIC_API_URL="https://your-ngrok-or-local-ip.ngrok-free.dev"
// Bila tidak diset, aplikasi otomatis memakai alamat lokal:
//   - Android emulator -> http://10.0.2.2:3000
//   - iOS simulator    -> http://localhost:3000
const getDefaultBaseUrl = (): string => {
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:3000';
  }
  return 'http://localhost:3000';
};

export const API_BASE_URL: string = (process.env.EXPO_PUBLIC_API_URL || getDefaultBaseUrl()).replace(/\/+$/, '');

export const API_URL: string = `${API_BASE_URL}/api`;

export const getAssetUrl = (path?: string | null, type: 'events' | 'artists' | 'users' = 'events'): string | null => {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  if (path.includes('/assets/')) {
    return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  }
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;
  return `${API_BASE_URL}/assets/${type}/${cleanPath}`;
};
