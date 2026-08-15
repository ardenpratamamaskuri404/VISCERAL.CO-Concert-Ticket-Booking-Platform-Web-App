import { io } from 'socket.io-client';

// Initialize Socket.io Connection (single shared instance)
export const socket = io(import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000');
