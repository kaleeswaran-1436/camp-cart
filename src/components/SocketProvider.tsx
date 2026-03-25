import React, { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../store/authStore';
import toast, { Toaster } from 'react-hot-toast';
import { useLocation } from 'react-router-dom';

let socket: Socket | null = null;

export const getSocket = () => socket;

export default function SocketProvider({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((state) => state.user);
  const location = useLocation();
  const pathnameRef = useRef(location.pathname);

  useEffect(() => {
    pathnameRef.current = location.pathname;
  }, [location.pathname]);

  useEffect(() => {
    if (user) {
      // Connect to the same origin
      socket = io(window.location.origin);

      socket.on('connect', () => {
        socket?.emit('register', user.id);
      });

      socket.on('new_message', (data) => {
        // If we are currently in the chat with this message, let the ChatPage handle it
        // Or we can just show a toast if we are NOT in that specific chat
        const isCurrentlyInChat = pathnameRef.current === `/chats/${data.chatId}`;
        
        if (!isCurrentlyInChat) {
          toast(`New message from ${data.message.sender.email}: ${data.message.content}`, {
            icon: '💬',
            duration: 4000,
            style: {
              borderRadius: '10px',
              background: '#2C3E50',
              color: '#fff',
            },
          });
        }
      });

      return () => {
        socket?.disconnect();
        socket = null;
      };
    }
  }, [user]);

  return (
    <>
      <Toaster position="top-right" />
      {children}
    </>
  );
}
