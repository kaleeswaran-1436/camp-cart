import React, { useState, useEffect, useRef } from 'react';
import { useAuthStore } from '../store/authStore';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Send, MessageCircle } from 'lucide-react';
import { getSocket } from '../components/SocketProvider';

interface Chat {
  id: string;
  itemId: string;
  buyerId: string;
  sellerId: string;
  isActive: boolean;
  item: {
    title: string;
    imageUrl?: string;
    price: number;
  };
  buyer: {
    email: string;
  };
  seller: {
    email: string;
  };
}

interface Message {
  id: string;
  content: string;
  createdAt: string;
  senderId: string;
  sender: {
    email: string;
  };
}

export default function ChatPage() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoadingChats, setIsLoadingChats] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const { chatId } = useParams<{ chatId: string }>();
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    fetchChats();
  }, [user, navigate]);

  useEffect(() => {
    if (chatId) {
      fetchMessages(chatId);
    }
  }, [chatId]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleNewMessage = (data: any) => {
      // If the message belongs to the currently open chat, append it
      if (data.chatId === chatId) {
        setMessages((prev) => [...prev, data.message]);
      }
      // Also refresh chats list to update any previews/order if we had them
      fetchChats();
    };

    socket.on('new_message', handleNewMessage);

    return () => {
      socket.off('new_message', handleNewMessage);
    };
  }, [chatId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const fetchChats = async () => {
    try {
      const token = useAuthStore.getState().token;
      const res = await fetch('/api/chats', {
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        const data = await res.json();
        setChats(data);
      }
    } catch (error) {
      console.error('Failed to fetch chats:', error);
    } finally {
      setIsLoadingChats(false);
    }
  };

  const fetchMessages = async (id: string) => {
    try {
      const token = useAuthStore.getState().token;
      const res = await fetch(`/api/chats/${id}/messages`, {
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        const data = await res.json();
        setMessages(data);
      }
    } catch (error) {
      console.error('Failed to fetch messages:', error);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !chatId) return;

    try {
      const token = useAuthStore.getState().token;
      const res = await fetch(`/api/chats/${chatId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ content: newMessage })
      });

      if (res.ok) {
        const message = await res.json();
        setMessages([...messages, message]);
        setNewMessage('');
        fetchChats();
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to send message');
      }
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  };

  const activeChat = chats.find(c => c.id === chatId);

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.3 }}
      className="min-h-screen bg-[#F5EFE6] flex flex-col md:flex-row relative"
    >
      {/* Dynamic Background */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <motion.div 
          animate={{ 
            scale: [1, 1.1, 1],
            opacity: [0.3, 0.5, 0.3],
          }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -top-1/4 -right-1/4 w-[1000px] h-[1000px] rounded-full bg-gradient-to-br from-[#6E86AB]/10 to-transparent blur-[100px]"
        />
        <motion.div 
          animate={{ 
            scale: [1, 1.2, 1],
            opacity: [0.2, 0.4, 0.2],
          }}
          transition={{ duration: 15, repeat: Infinity, ease: "easeInOut", delay: 2 }}
          className="absolute -bottom-1/4 -left-1/4 w-[800px] h-[800px] rounded-full bg-gradient-to-tr from-white/30 to-transparent blur-[100px]"
        />
      </div>

      {/* Sidebar - Chat List */}
      <div className={`w-full md:w-80 lg:w-96 bg-white border-r border-[#E9D9C9] flex flex-col relative z-10 ${chatId ? 'hidden md:flex' : 'flex'}`}>
        <div className="p-4 border-b border-[#E9D9C9] flex items-center gap-3 bg-[#F5EFE6]">
          <button onClick={() => navigate('/')} className="p-2 hover:bg-[#E9D9C9] rounded-full transition-colors">
            <ArrowLeft className="w-5 h-5 text-[#2C3E50]" />
          </button>
          <h1 className="text-xl font-bold text-[#2C3E50]">Messages</h1>
        </div>
        
        <div className="flex-1 overflow-y-auto">
          {isLoadingChats ? (
            <div className="p-4 text-center text-[#2C3E50]/60">Loading chats...</div>
          ) : chats.length === 0 ? (
            <div className="p-8 text-center text-[#2C3E50]/60 flex flex-col items-center">
              <MessageCircle className="w-12 h-12 mb-3 opacity-20" />
              <p>No active conversations</p>
            </div>
          ) : (
            chats.map(chat => {
              const otherUserEmail = chat.buyerId === user?.id ? chat.seller.email : chat.buyer.email;
              const isSelected = chat.id === chatId;
              
              return (
                <button
                  key={chat.id}
                  onClick={() => navigate(`/chats/${chat.id}`)}
                  className={`w-full p-4 flex items-start gap-3 border-b border-[#E9D9C9] text-left transition-colors ${isSelected ? 'bg-[#E9D9C9]/30' : 'hover:bg-[#F5EFE6]'}`}
                >
                  <div className="w-12 h-12 rounded-lg bg-[#E9D9C9] overflow-hidden flex-shrink-0">
                    {chat.item.imageUrl ? (
                      <img src={chat.item.imageUrl} alt={chat.item.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#6E86AB] font-bold">
                        {chat.item.title.charAt(0)}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-[#2C3E50] truncate">{chat.item.title}</h3>
                    <p className="text-sm text-[#2C3E50]/60 truncate">{otherUserEmail}</p>
                    <p className="text-sm font-medium text-[#6E86AB] mt-1">${chat.item.price.toFixed(2)}</p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Main Content - Chat View */}
      <div className={`flex-1 flex flex-col h-screen relative z-10 ${!chatId ? 'hidden md:flex' : 'flex'}`}>
        {chatId && activeChat ? (
          <>
            {/* Chat Header */}
            <div className="h-16 border-b border-[#E9D9C9] bg-white flex items-center px-4 gap-3 sticky top-0 z-10">
              <button onClick={() => navigate('/chats')} className="md:hidden p-2 hover:bg-[#F5EFE6] rounded-full transition-colors mr-1">
                <ArrowLeft className="w-5 h-5 text-[#2C3E50]" />
              </button>
              <div className="w-10 h-10 rounded-lg bg-[#E9D9C9] overflow-hidden flex-shrink-0">
                {activeChat.item.imageUrl && (
                  <img src={activeChat.item.imageUrl} alt={activeChat.item.title} className="w-full h-full object-cover" />
                )}
              </div>
              <div>
                <h2 className="font-semibold text-[#2C3E50]">{activeChat.item.title}</h2>
                <p className="text-xs text-[#2C3E50]/60">
                  {activeChat.buyerId === user?.id ? activeChat.seller.email : activeChat.buyer.email}
                </p>
              </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F5EFE6]">
              {messages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-[#2C3E50]/40">
                  <p>Send a message to start the conversation</p>
                </div>
              ) : (
                messages.map(message => {
                  const isMe = message.senderId === user?.id;
                  return (
                    <div key={message.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                      <span className="text-xs text-[#2C3E50]/60 mb-1 px-1">
                        {isMe ? 'You' : message.sender.email}
                      </span>
                      <div 
                        className={`max-w-[75%] px-4 py-2 rounded-2xl ${
                          isMe 
                            ? 'bg-[#6E86AB] text-white rounded-tr-sm' 
                            : 'bg-white text-[#2C3E50] border border-[#E9D9C9] rounded-tl-sm'
                        }`}
                      >
                        <p className="break-words">{message.content}</p>
                      </div>
                      <span className="text-xs text-[#2C3E50]/40 mt-1 px-1">
                        {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-4 bg-white border-t border-[#E9D9C9]">
              <form onSubmit={handleSendMessage} className="flex gap-2">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type a message..."
                  className="flex-1 px-4 py-2 bg-[#F5EFE6] border border-[#E9D9C9] rounded-full focus:outline-none focus:ring-2 focus:ring-[#6E86AB]/50 text-[#2C3E50]"
                />
                <button
                  type="submit"
                  disabled={!newMessage.trim()}
                  className="p-2 bg-[#6E86AB] text-white rounded-full hover:bg-[#5A7296] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center w-10 h-10"
                >
                  <Send className="w-5 h-5 ml-0.5" />
                </button>
              </form>
            </div>
          </>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-[#2C3E50]/40 bg-[#F5EFE6]">
            <MessageCircle className="w-16 h-16 mb-4 opacity-20" />
            <p className="text-lg font-medium">Select a conversation</p>
            <p className="text-sm">Choose a chat from the list to start messaging</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}
