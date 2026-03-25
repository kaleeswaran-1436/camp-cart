import React, { useState, useRef, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, LogOut, Search, Tag, User as UserIcon, X, ShoppingBag, Image as ImageIcon, Upload, CheckCircle, QrCode, ScanLine, ShieldCheck, MessageCircle, Trash2, Bookmark, Star, Filter, ChevronDown, ArrowUpDown, Bell } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Scanner } from '@yudiel/react-qr-scanner';
import levenshtein from 'fast-levenshtein';
import { getSocket } from '../components/SocketProvider';
import Tilt from 'react-parallax-tilt';
import confetti from 'canvas-confetti';
import { useCartStore } from '../store/cartStore';

interface Item {
  id: string;
  title: string;
  description?: string;
  price: number;
  status: string;
  category: string;
  imageUrl?: string;
  seller: {
    id: string;
    email: string;
    name?: string | null;
    averageRating?: number;
    ratingsReceived?: { score: number }[];
  };
  buyer?: {
    id: string;
    email: string;
  };
  wishlistedBy?: { id: string }[];
  ratings?: { score: number; comment?: string }[];
  createdAt: string;
}

const CATEGORIES = ['ALL', 'BOOKS', 'CALCULATORS', 'NOTES', 'ELECTRONICS', 'OTHER'];
const STATUSES = ['ALL', 'AVAILABLE', 'BOOKED', 'SOLD'];
const SORT_OPTIONS = [
  { label: 'Newest First', value: 'date_desc' },
  { label: 'Oldest First', value: 'date_asc' },
  { label: 'Price: Low to High', value: 'price_asc' },
  { label: 'Price: High to Low', value: 'price_desc' },
  { label: 'Rating: Highest First', value: 'rating_desc' },
  { label: 'Rating: Lowest First', value: 'rating_asc' },
];

export default function FeedPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemDescription, setNewItemDescription] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [newItemCategory, setNewItemCategory] = useState('OTHER');
  const [newItemImage, setNewItemImage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState('0');
  const [sellerEmailFilter, setSellerEmailFilter] = useState('');
  const [sortBy, setSortBy] = useState('date_desc');
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const loaderRef = useRef<HTMLDivElement>(null);
  
  // QR Transaction State
  const [showQRModal, setShowQRModal] = useState(false);
  const [qrToken, setQrToken] = useState<string | null>(null);
  const [showScannerModal, setShowScannerModal] = useState(false);
  const [isProcessingQR, setIsProcessingQR] = useState(false);
  
  // Sold Confirmation State
  const [soldConfirmModal, setSoldConfirmModal] = useState<{ isOpen: boolean; itemId: string } | null>(null);
  const [isMarkingSold, setIsMarkingSold] = useState(false);
  
  // Notification State
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (!user.isVerified) {
      navigate('/verify');
      return;
    }
    fetchItems(true);
    fetchNotifications();
  }, [user, navigate, sortBy, sellerEmailFilter, debouncedSearch, selectedCategory, selectedStatus, minPrice, maxPrice, minRating]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleNotification = (data: any) => {
      setNotifications(prev => [data, ...prev]);
      setToastMessage(data.content);
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);
    };

    socket.on('notification', handleNotification);
    return () => {
      socket.off('notification', handleNotification);
    };
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !isFetchingMore && !isLoading) {
          fetchItems();
        }
      },
      { threshold: 0.1 }
    );

    if (loaderRef.current) {
      observer.observe(loaderRef.current);
    }

    return () => observer.disconnect();
  }, [hasMore, isFetchingMore, isLoading]);

  const fetchItems = async (reset = false) => {
    if (isFetchingMore) return;
    setIsFetchingMore(true);
    try {
      const currentOffset = reset ? 0 : offset;
      const token = useAuthStore.getState().token;
      
      const params = new URLSearchParams({
        limit: '10',
        offset: currentOffset.toString(),
        sortBy,
        category: selectedCategory,
        status: selectedStatus,
      });
      
      if (sellerEmailFilter) params.append('sellerEmail', sellerEmailFilter);
      if (debouncedSearch) params.append('search', debouncedSearch);
      if (minPrice) params.append('minPrice', minPrice);
      if (maxPrice) params.append('maxPrice', maxPrice);
      if (minRating && minRating !== '0') params.append('minRating', minRating);
      
      const url = `/api/items?${params.toString()}`;
      const res = await fetch(url, {
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        const data = await res.json();
        if (reset) {
          setItems(data);
          setOffset(data.length);
        } else {
          setItems(prev => [...prev, ...data]);
          setOffset(prev => prev + data.length);
        }
        setHasMore(data.length === 10);
      }
    } catch (error) {
      console.error('Failed to fetch items:', error);
    } finally {
      setIsLoading(false);
      setIsFetchingMore(false);
    }
  };

  const fetchNotifications = async () => {
    try {
      const token = useAuthStore.getState().token;
      const res = await fetch('/api/notifications', {
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data);
      }
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    }
  };

  const markNotificationAsRead = async (id: string) => {
    try {
      const token = useAuthStore.getState().token;
      const res = await fetch(`/api/notifications/${id}/read`, {
        method: 'PUT',
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
      }
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  };

  const markAllNotificationsAsRead = async () => {
    try {
      const token = useAuthStore.getState().token;
      const res = await fetch('/api/notifications/read-all', {
        method: 'PUT',
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      }
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
    }
  };

  const handleLogout = async () => {
    try {
      const token = useAuthStore.getState().token;
      await fetch('/api/auth/logout', { 
        method: 'POST',
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      setUser(null);
      navigate('/login');
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  const handleToggleWishlist = async (e: React.MouseEvent, item: Item) => {
    e.stopPropagation();
    const isWishlisted = item.wishlistedBy?.some(w => w.id === user?.id);
    const endpoint = `/api/items/${item.id}/wishlist`;
    const method = isWishlisted ? 'DELETE' : 'POST';

    try {
      const token = useAuthStore.getState().token;
      const res = await fetch(endpoint, {
        method,
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });

      if (res.ok) {
        setItems(prev => prev.map(i => {
          if (i.id === item.id) {
            const currentWishlist = i.wishlistedBy || [];
            return {
              ...i,
              wishlistedBy: isWishlisted 
                ? currentWishlist.filter(w => w.id !== user?.id)
                : [...currentWishlist, { id: user!.id }]
            };
          }
          return i;
        }));
        
        if (selectedItem?.id === item.id) {
          setSelectedItem(prev => {
            if (!prev) return prev;
            const currentWishlist = prev.wishlistedBy || [];
            return {
              ...prev,
              wishlistedBy: isWishlisted 
                ? currentWishlist.filter(w => w.id !== user?.id)
                : [...currentWishlist, { id: user!.id }]
            };
          });
        }
        
        setToastMessage(isWishlisted ? 'Removed from wishlist' : 'Added to wishlist');
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
      }
    } catch (error) {
      console.error('Failed to toggle wishlist:', error);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      setNewItemImage(reader.result as string);
    };
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemTitle || !newItemPrice) return;

    try {
      const token = useAuthStore.getState().token;
      const res = await fetch('/api/items', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ 
          title: newItemTitle, 
          description: newItemDescription,
          price: parseFloat(newItemPrice),
          category: newItemCategory,
          imageUrl: newItemImage
        }),
      });

      if (res.ok) {
        const newItem = await res.json();
        setItems([newItem, ...items]);
        setIsAddingItem(false);
        setNewItemTitle('');
        setNewItemDescription('');
        setNewItemPrice('');
        setNewItemCategory('OTHER');
        setNewItemImage(null);
        
        setToastMessage('Item listed successfully!');
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
      } else {
        const err = await res.json();
        alert(err.error || err.details || 'Failed to list item');
      }
    } catch (error) {
      console.error('Failed to add item:', error);
      alert('An unexpected error occurred while listing the item.');
    }
  };

  const generateQR = async (itemId: string) => {
    try {
      const token = useAuthStore.getState().token;
      const res = await fetch(`/api/transaction/qr/${itemId}`, {
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        const data = await res.json();
        setQrToken(data.token);
        setShowQRModal(true);
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to generate QR');
      }
    } catch (error) {
      console.error('Failed to generate QR:', error);
    }
  };

  const handleScan = async (scannedToken: string) => {
    if (isProcessingQR) return;
    setIsProcessingQR(true);
    
    try {
      const token = useAuthStore.getState().token;
      const res = await fetch('/api/transaction/confirm', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ qrToken: scannedToken }),
      });

      const data = await res.json();
      if (res.ok) {
        setShowScannerModal(false);
        setToastMessage('Transaction complete! Item marked as sold.');
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
        fetchItems(); // Refresh items to remove the sold one
      } else {
        alert(data.error || 'Transaction failed');
      }
    } catch (error) {
      console.error('Failed to confirm transaction:', error);
      alert('An error occurred during the transaction.');
    } finally {
      setIsProcessingQR(false);
    }
  };

  const handleStartChat = async (itemId: string, sellerId: string) => {
    try {
      const token = useAuthStore.getState().token;
      const res = await fetch('/api/chats/start', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ itemId, sellerId }),
      });

      if (res.ok) {
        const data = await res.json();
        setToastMessage('Chat started successfully!');
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
        navigate(`/chats/${data.chat.id}`);
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to start chat');
      }
    } catch (error) {
      console.error('Failed to start chat:', error);
      alert('An error occurred while starting the chat.');
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    if (!confirm('Are you sure you want to remove this item?')) return;
    
    try {
      const token = useAuthStore.getState().token;
      const res = await fetch(`/api/items/${itemId}`, {
        method: 'DELETE',
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });

      if (res.ok) {
        setItems(items.filter(item => item.id !== itemId));
        setToastMessage('Item removed successfully!');
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to remove item');
      }
    } catch (error) {
      console.error('Failed to remove item:', error);
    }
  };

  const handleBookItem = async (itemId: string) => {
    try {
      const token = useAuthStore.getState().token;
      const res = await fetch(`/api/items/${itemId}/book`, {
        method: 'POST',
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });

      if (res.ok) {
        const updatedItem = await res.json();
        setItems(items.map(item => item.id === itemId ? updatedItem : item));
        setToastMessage('Item booked successfully!');
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
        
        // Trigger confetti
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#6E86AB', '#E9D9C9', '#2C3E50']
        });
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to book item');
      }
    } catch (error) {
      console.error('Failed to book item:', error);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleMarkAsSold = async (itemId: string) => {
    setIsMarkingSold(true);
    try {
      const token = useAuthStore.getState().token;
      const res = await fetch(`/api/items/${itemId}/sold`, {
        method: 'POST',
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
      });
      
      if (res.ok) {
        const updatedItem = await res.json();
        setItems(items.map(i => i.id === itemId ? updatedItem : i));
        setToastMessage('Item marked as sold!');
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
        setSoldConfirmModal(null);
        
        // Trigger confetti
        confetti({
          particleCount: 150,
          spread: 100,
          origin: { y: 0.5 },
          colors: ['#10B981', '#F59E0B', '#6E86AB']
        });
      }
    } catch (error) {
      console.error('Failed to mark as sold:', error);
    } finally {
      setIsMarkingSold(false);
    }
  };

  const displayItems = items;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.3 }}
      className="min-h-screen bg-[#E9D9C9] text-[#2C3E50] font-sans relative"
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

      {/* Header */}
      <header className="bg-[#F5EFE6] border-b border-[#E9D9C9] sticky top-0 z-20 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-[#6E86AB] rounded-lg flex items-center justify-center text-white font-bold">
              C
            </div>
            <h1 className="text-xl font-serif font-bold text-[#2C3E50] tracking-tight">CampCart.</h1>
            {user?.collegeName && (
              <span className="hidden md:inline-flex items-center ml-4 px-3 py-1 rounded-full bg-[#E9D9C9] text-xs font-semibold text-[#6E86AB] border border-[#6E86AB]/20">
                <ShieldCheck className="w-3 h-3 mr-1" />
                {user.collegeName} Only
              </span>
            )}
          </div>
          
          <div className="flex items-center gap-4">
            <div className="relative">
              <button 
                onClick={() => setShowNotifications(!showNotifications)}
                className="p-2 text-[#2C3E50]/60 hover:text-[#6E86AB] hover:bg-[#E9D9C9]/50 rounded-full transition-colors relative"
                title="Notifications"
              >
                <Bell className="w-5 h-5" />
                {notifications.filter(n => !n.isRead).length > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-[#F5EFE6]">
                    {notifications.filter(n => !n.isRead).length}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {showNotifications && (
                  <>
                    <div 
                      className="fixed inset-0 z-40" 
                      onClick={() => setShowNotifications(false)} 
                    />
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-[#E9D9C9] overflow-hidden z-50"
                    >
                      <div className="p-4 border-b border-[#E9D9C9] flex justify-between items-center bg-[#F5EFE6]">
                        <h3 className="font-bold text-[#2C3E50]">Notifications</h3>
                        <button 
                          onClick={markAllNotificationsAsRead}
                          className="text-xs font-bold text-[#6E86AB] hover:underline"
                        >
                          Mark all as read
                        </button>
                      </div>
                      <div className="max-h-96 overflow-y-auto">
                        {notifications.length === 0 ? (
                          <div className="p-8 text-center text-[#2C3E50]/40">
                            <Bell className="w-8 h-8 mx-auto mb-2 opacity-20" />
                            <p className="text-sm">No notifications yet</p>
                          </div>
                        ) : (
                          notifications.map(n => (
                            <div 
                              key={n.id} 
                              onClick={() => {
                                markNotificationAsRead(n.id);
                                if (n.link) navigate(n.link);
                                setShowNotifications(false);
                              }}
                              className={`p-4 border-b border-[#F5EFE6] hover:bg-[#F5EFE6] cursor-pointer transition-colors ${!n.isRead ? 'bg-[#6E86AB]/5' : ''}`}
                            >
                              <div className="flex justify-between items-start mb-1">
                                <span className="text-xs font-bold text-[#6E86AB] uppercase tracking-wider">{n.type}</span>
                                <span className="text-[10px] text-[#2C3E50]/40">{new Date(n.createdAt).toLocaleDateString()}</span>
                              </div>
                              <h4 className={`text-sm font-bold text-[#2C3E50] ${!n.isRead ? 'font-black' : ''}`}>{n.title}</h4>
                              <p className="text-xs text-[#2C3E50]/60 mt-1">{n.content}</p>
                            </div>
                          ))
                        )}
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            <button 
              onClick={() => navigate('/cart')}
              className="p-2 text-[#2C3E50]/60 hover:text-[#6E86AB] hover:bg-[#E9D9C9]/50 rounded-full transition-colors relative"
              title="Cart"
            >
              <ShoppingBag className="w-5 h-5" />
              {useCartStore((state) => state.items.length) > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-[#F5EFE6]">
                  {useCartStore((state) => state.items.length)}
                </span>
              )}
            </button>
            <button 
              onClick={() => navigate('/chats')}
              className="p-2 text-[#2C3E50]/60 hover:text-[#6E86AB] hover:bg-[#E9D9C9]/50 rounded-full transition-colors relative"
              title="Messages"
            >
              <MessageCircle className="w-5 h-5" />
            </button>
            <button 
              onClick={() => navigate('/profile')}
              className="hidden sm:flex items-center gap-2 text-sm text-[#2C3E50]/80 bg-[#E9D9C9]/50 px-3 py-1.5 rounded-full border border-[#E9D9C9] hover:bg-[#E9D9C9] transition-colors"
              title="Profile"
            >
              <UserIcon className="w-4 h-4" />
              <span className="truncate max-w-[150px]">{user?.email}</span>
            </button>
            <button 
              onClick={() => navigate('/profile')}
              className="sm:hidden p-2 text-[#2C3E50]/60 hover:text-[#6E86AB] hover:bg-[#E9D9C9]/50 rounded-full transition-colors"
              title="Profile"
            >
              <UserIcon className="w-5 h-5" />
            </button>
            <button 
              onClick={handleLogout}
              className="p-2 text-[#2C3E50]/60 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors"
              title="Logout"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <div className="bg-[#2C3E50] text-[#F5EFE6] py-24 px-4 sm:px-6 lg:px-8 relative overflow-hidden rounded-b-[3rem] shadow-2xl mb-12">
        <div className="absolute top-0 right-0 w-full h-full bg-gradient-to-br from-[#6E86AB]/10 to-transparent pointer-events-none" />
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 50, repeat: Infinity, ease: "linear" }}
          className="absolute -bottom-40 -right-20 w-[500px] h-[500px] bg-gradient-to-tl from-[#6E86AB]/20 to-[#E9D9C9]/20 rounded-full blur-[120px] opacity-60" 
        />
        
        <div className="max-w-6xl mx-auto relative z-10 flex flex-col md:flex-row items-center justify-between gap-12">
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-2xl"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#E9D9C9]/50 border border-[#2C3E50]/10 backdrop-blur-md mb-8">
              <span className="w-2 h-2 rounded-full bg-[#6E86AB] animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-widest text-[#2C3E50]/70">{user?.collegeName || 'Campus'} Exclusive</span>
            </div>
            <h2 className="text-5xl md:text-7xl font-serif font-bold leading-[0.9] tracking-tighter mb-6 text-[#2C3E50]">
              DISCOVER <br/>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#6E86AB] to-[#8FA4C7] italic">TREASURES.</span>
            </h2>
            <p className="text-xl text-[#2C3E50]/60 font-light mb-10 max-w-lg leading-relaxed">
              Buy, sell, and trade safely with verified students. Your campus marketplace, elevated.
            </p>
            <button 
              onClick={() => setIsAddingItem(true)}
              className="group relative px-8 py-4 bg-[#2C3E50] text-white rounded-full text-lg font-bold overflow-hidden flex items-center gap-3 shadow-lg hover:shadow-xl transition-shadow"
            >
              <div className="absolute inset-0 w-full h-full bg-[#6E86AB] translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out" />
              <Plus className="w-5 h-5 relative z-10 transition-colors duration-300" />
              <span className="relative z-10 transition-colors duration-300">List an Item</span>
            </button>
          </motion.div>
          
          <motion.div 
            initial={{ opacity: 0, scale: 0.8, rotateY: -20 }}
            animate={{ opacity: 1, scale: 1, rotateY: 0 }}
            transition={{ duration: 1, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="hidden md:block relative perspective-1000"
          >
            <motion.div
              animate={{ y: [-10, 10, -10], rotateZ: [-2, 2, -2] }}
              transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              className="w-64 h-80 bg-white/70 backdrop-blur-2xl border border-[#E9D9C9] rounded-3xl p-6 shadow-2xl transform-style-3d relative z-10"
            >
              <div className="w-full h-40 bg-gradient-to-br from-[#E9D9C9] to-[#F5EFE6] rounded-2xl mb-4 relative overflow-hidden">
                <div className="absolute inset-0 bg-black/5 mix-blend-overlay" />
                <ShoppingBag className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 text-[#2C3E50]/20" />
              </div>
              <div className="space-y-3">
                <div className="h-4 w-3/4 bg-[#2C3E50]/20 rounded-md" />
                <div className="h-3 w-1/2 bg-[#2C3E50]/10 rounded-md" />
                <div className="pt-4 flex justify-between items-center border-t border-[#2C3E50]/10 mt-4">
                  <div className="h-6 w-16 bg-[#2C3E50]/20 rounded-full" />
                  <div className="h-8 w-8 bg-[#6E86AB] rounded-full" />
                </div>
              </div>
            </motion.div>
            
            {/* Decorative floating elements behind */}
            <motion.div 
              animate={{ y: [10, -10, 10], rotateZ: [10, -10, 10] }}
              transition={{ duration: 8, repeat: Infinity, ease: "easeInOut", delay: 1 }}
              className="absolute -top-10 -right-10 w-32 h-32 bg-[#E9D9C9]/50 backdrop-blur-xl border border-[#2C3E50]/10 rounded-full z-0"
            />
            <motion.div 
              animate={{ y: [-15, 15, -15], rotateZ: [-15, 15, -15] }}
              transition={{ duration: 7, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
              className="absolute -bottom-10 -left-10 w-24 h-24 bg-[#6E86AB]/30 backdrop-blur-xl border border-[#2C3E50]/10 rounded-2xl rotate-12 z-20"
            />
          </motion.div>
        </div>
      </div>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 relative z-10">
        {/* Actions Bar */}
        <div id="items-grid" className="flex flex-col lg:flex-row gap-6 justify-between items-end mb-12">
          <div className="w-full lg:max-w-md">
            <h3 className="text-sm font-bold text-[#2C3E50]/40 uppercase tracking-widest mb-4">Search Marketplace</h3>
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#2C3E50]/40" />
              <input 
                type="text"
                placeholder="Search by title, description, or seller..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-4 py-4 bg-white border border-[#E9D9C9] rounded-2xl focus:ring-2 focus:ring-[#6E86AB] focus:border-transparent outline-none shadow-sm transition-all text-[#2C3E50] placeholder-[#2C3E50]/30 font-medium"
              />
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-4 w-full lg:w-auto">
            <div className="flex-1 lg:flex-none">
              <h3 className="text-sm font-bold text-[#2C3E50]/40 uppercase tracking-widest mb-4">Sort By</h3>
              <div className="relative">
                <ArrowUpDown className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#2C3E50]/40" />
                <select 
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="w-full lg:w-64 pl-11 pr-10 py-4 bg-white border border-[#E9D9C9] rounded-2xl text-sm font-bold text-[#2C3E50] outline-none appearance-none cursor-pointer hover:bg-gray-50 transition-colors shadow-sm"
                >
                  {SORT_OPTIONS.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#2C3E50]/40 pointer-events-none" />
              </div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="space-y-6 mb-12">
          <div>
            <h3 className="text-xs font-bold text-[#2C3E50]/40 uppercase tracking-widest mb-4 flex items-center gap-2">
              <Tag className="w-3 h-3" /> Categories
            </h3>
            <div className="relative max-w-md">
              <Tag className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#2C3E50]/40" />
              <select 
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full pl-11 pr-10 py-3 bg-white border border-[#E9D9C9] rounded-xl focus:ring-2 focus:ring-[#6E86AB] focus:border-transparent outline-none appearance-none cursor-pointer text-sm font-medium"
              >
                {CATEGORIES.map(cat => (
                  <option key={cat} value={cat}>
                    {cat === 'ALL' ? 'All Categories' : cat.charAt(0) + cat.slice(1).toLowerCase()}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#2C3E50]/40 pointer-events-none" />
            </div>
          </div>
          
          <div>
            <h3 className="text-xs font-bold text-[#2C3E50]/40 uppercase tracking-widest mb-4 flex items-center gap-2">
              <CheckCircle className="w-3 h-3" /> Availability
            </h3>
            <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
              {STATUSES.map(status => (
                <button
                  key={status}
                  onClick={() => setSelectedStatus(status)}
                  className={`px-6 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition-all border ${selectedStatus === status ? 'bg-[#6E86AB] text-white border-[#6E86AB] shadow-lg scale-105' : 'bg-white text-[#2C3E50]/60 hover:bg-[#E9D9C9]/30 border-[#E9D9C9]'}`}
                >
                  {status.charAt(0) + status.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold text-[#2C3E50]/40 uppercase tracking-widest mb-4 flex items-center gap-2">
              <Filter className="w-3 h-3" /> Advanced Filters
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-[#2C3E50]/40 uppercase tracking-widest ml-1">Price Range</label>
                <div className="flex items-center gap-2">
                  <input 
                    type="number" 
                    placeholder="Min"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    className="w-full p-3 bg-white border border-[#E9D9C9] rounded-xl focus:ring-2 focus:ring-[#6E86AB] focus:border-transparent outline-none transition-all text-sm font-medium"
                  />
                  <span className="text-[#2C3E50]/40">-</span>
                  <input 
                    type="number" 
                    placeholder="Max"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    className="w-full p-3 bg-white border border-[#E9D9C9] rounded-xl focus:ring-2 focus:ring-[#6E86AB] focus:border-transparent outline-none transition-all text-sm font-medium"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-[#2C3E50]/40 uppercase tracking-widest ml-1">Min Seller Rating</label>
                <div className="relative">
                  <Star className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-amber-500" />
                  <select 
                    value={minRating}
                    onChange={(e) => setMinRating(e.target.value)}
                    className="w-full pl-11 pr-10 py-3 bg-white border border-[#E9D9C9] rounded-xl focus:ring-2 focus:ring-[#6E86AB] focus:border-transparent outline-none appearance-none cursor-pointer text-sm font-medium"
                  >
                    <option value="0">Any Rating</option>
                    <option value="1">1+ Stars</option>
                    <option value="2">2+ Stars</option>
                    <option value="3">3+ Stars</option>
                    <option value="4">4+ Stars</option>
                    <option value="4.5">4.5+ Stars</option>
                  </select>
                  <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#2C3E50]/40 pointer-events-none" />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-[#2C3E50]/40 uppercase tracking-widest ml-1">Seller Email</label>
                <div className="relative">
                  <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#2C3E50]/40" />
                  <input 
                    type="text" 
                    placeholder="Filter by email..."
                    value={sellerEmailFilter}
                    onChange={(e) => setSellerEmailFilter(e.target.value)}
                    className="w-full pl-11 pr-10 py-3 bg-white border border-[#E9D9C9] rounded-xl focus:ring-2 focus:ring-[#6E86AB] focus:border-transparent outline-none transition-all text-sm font-medium"
                  />
                  {sellerEmailFilter && (
                    <button 
                      onClick={() => setSellerEmailFilter('')}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-[#2C3E50]/40 hover:text-[#2C3E50]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {(selectedCategory !== 'ALL' || selectedStatus !== 'ALL' || sellerEmailFilter || minPrice || maxPrice || minRating !== '0' || searchQuery) && (
            <div className="flex justify-end">
              <button 
                onClick={() => {
                  setSelectedCategory('ALL');
                  setSelectedStatus('ALL');
                  setSellerEmailFilter('');
                  setMinPrice('');
                  setMaxPrice('');
                  setMinRating('0');
                  setSearchQuery('');
                }}
                className="text-xs font-bold text-[#6E86AB] hover:text-[#2C3E50] uppercase tracking-widest flex items-center gap-2 transition-colors"
              >
                <X className="w-3 h-3" /> Clear All Filters
              </button>
            </div>
          )}
        </div>

        {/* Items Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-96 rounded-3xl bg-white/50 border border-[#E9D9C9] animate-pulse"></div>
            ))}
          </div>
        ) : displayItems.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8 perspective-1000">
            <AnimatePresence>
              {displayItems.map((item, index) => (
                <motion.div 
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ delay: index * 0.05 }}
                  className="h-full"
                >
                  <Tilt 
                    tiltMaxAngleX={5} 
                    tiltMaxAngleY={5} 
                    scale={1.02} 
                    transitionSpeed={2000}
                    className="h-full"
                    glareEnable={true}
                    glareMaxOpacity={0.15}
                    glareColor="#ffffff"
                    glarePosition="bottom"
                    glareBorderRadius="2rem"
                  >
                    <div className="bg-white rounded-[2rem] overflow-hidden border border-[#E9D9C9] shadow-sm hover:shadow-2xl transition-all duration-300 group flex flex-col h-full relative z-10">
                      <div className={`h-64 bg-[#F5EFE6] flex items-center justify-center relative overflow-hidden ${item.status === 'SOLD' ? 'grayscale-[0.5]' : ''}`}>
                        {item.imageUrl ? (
                          <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                        ) : (
                          <ShoppingBag className="w-20 h-20 text-[#2C3E50]/10 group-hover:scale-110 transition-transform duration-500" />
                        )}
                        
                        {/* Status Badge */}
                        <div className="absolute top-4 left-4">
                          <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg ${
                            item.status === 'AVAILABLE' ? 'bg-emerald-500 text-white' : 
                            item.status === 'BOOKED' ? 'bg-amber-500 text-white' : 
                            'bg-[#2C3E50] text-white'
                          }`}>
                            {item.status}
                          </span>
                        </div>

                        {/* Wishlist Button */}
                        <button
                          onClick={(e) => handleToggleWishlist(e, item)}
                          className="absolute top-4 right-4 p-2 bg-white/90 backdrop-blur-md rounded-full text-[#2C3E50] shadow-lg hover:scale-110 transition-transform z-10"
                        >
                          <Bookmark 
                            className={`w-5 h-5 ${item.wishlistedBy?.some(w => w.id === user?.id) ? 'fill-current text-[#6E86AB]' : ''}`} 
                          />
                        </button>

                        <div className="absolute bottom-4 right-4 bg-white/90 backdrop-blur-md px-4 py-2 rounded-2xl text-lg font-bold text-[#2C3E50] shadow-xl border border-white/20">
                          ${item.price.toFixed(2)}
                        </div>
                      </div>

                      <div className="p-6 flex flex-col flex-1">
                        <div className="flex items-center gap-2 mb-3">
                          <span className="px-2 py-0.5 bg-[#E9D9C9]/50 text-[#2C3E50]/60 rounded-md text-[10px] font-bold uppercase tracking-wider">
                            {item.category}
                          </span>
                          <span className="text-[10px] text-[#2C3E50]/30 font-medium">
                            {new Date(item.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="text-xl font-serif font-bold text-[#2C3E50] line-clamp-1 group-hover:text-[#6E86AB] transition-colors">
                            {item.title}
                          </h4>
                          {item.ratings && item.ratings.length > 0 && (
                            <div className="flex items-center text-amber-500 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-100">
                              <Star className="w-3 h-3 fill-current" />
                              <span className="text-[10px] font-bold ml-1">{item.ratings[0].score}</span>
                            </div>
                          )}
                        </div>
                        
                        <p className="text-sm text-[#2C3E50]/60 line-clamp-2 mb-6 font-light leading-relaxed">
                          {item.description || 'No description provided.'}
                        </p>

                        <div className="mt-auto pt-6 border-t border-[#F5EFE6] flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-[#E9D9C9] flex items-center justify-center text-[10px] font-bold text-[#2C3E50]">
                              {(item.seller.name || item.seller.email).charAt(0).toUpperCase()}
                            </div>
                            <div className="flex flex-col">
                              <span className="text-[10px] font-bold text-[#2C3E50] truncate max-w-[80px]">
                                {item.seller.name || item.seller.email.split('@')[0]}
                              </span>
                              <div className="flex items-center text-amber-500">
                                <Star className="w-2 h-2 fill-current" />
                                <span className="text-[8px] font-bold ml-0.5">
                                  {item.seller.averageRating?.toFixed(1) || 'N/A'}
                                </span>
                              </div>
                            </div>
                          </div>

                          <button 
                            onClick={() => setSelectedItem(item)}
                            className="px-4 py-2 bg-[#2C3E50] text-white rounded-xl text-xs font-bold hover:bg-[#6E86AB] transition-all shadow-md"
                          >
                            View Details
                          </button>
                        </div>
                      </div>
                    </div>
                  </Tilt>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        ) : (
          <div className="text-center py-32 bg-white rounded-[3rem] border border-dashed border-[#E9D9C9]">
            <div className="w-24 h-24 bg-[#F5EFE6] rounded-full flex items-center justify-center mx-auto mb-6">
              <ShoppingBag className="w-10 h-10 text-[#2C3E50]/20" />
            </div>
            <h3 className="text-2xl font-serif font-bold text-[#2C3E50] mb-2">No items found</h3>
            <p className="text-[#2C3E50]/40 max-w-xs mx-auto">
              Try adjusting your filters or search query to find what you're looking for.
            </p>
            <button 
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('ALL');
                setSelectedStatus('ALL');
                setSellerEmailFilter('');
                setMinPrice('');
                setMaxPrice('');
                setMinRating('0');
              }}
              className="mt-8 text-[#6E86AB] font-bold hover:underline"
            >
              Clear all filters
            </button>
          </div>
        )}

        {/* Loading More Indicator */}
        <div ref={loaderRef} className="py-12 flex justify-center">
          {isFetchingMore && hasMore && (
            <div className="flex items-center gap-3 text-[#2C3E50]/40">
              <div className="w-5 h-5 border-2 border-[#6E86AB] border-t-transparent rounded-full animate-spin" />
              <span className="text-sm font-bold uppercase tracking-widest">Loading more treasures...</span>
            </div>
          )}
          {!hasMore && displayItems.length > 0 && (
            <div className="text-center">
              <div className="h-px w-24 bg-[#E9D9C9] mx-auto mb-4" />
              <p className="text-xs font-bold text-[#2C3E50]/30 uppercase tracking-widest">You've reached the end of the campus treasures</p>
            </div>
          )}
        </div>
      </main>

      {/* Add Item Modal */}
      <AnimatePresence>
        {isAddingItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[#2C3E50]/40 backdrop-blur-sm"
              onClick={() => setIsAddingItem(false)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="bg-[#F5EFE6] rounded-3xl shadow-2xl w-full max-w-md relative z-10 overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-[#E9D9C9] flex justify-between items-center bg-[#F5EFE6]">
                <h2 className="text-xl font-bold text-[#2C3E50]">List New Item</h2>
                <button 
                  onClick={() => setIsAddingItem(false)}
                  className="p-2 text-[#2C3E50]/40 hover:text-[#2C3E50] hover:bg-[#E9D9C9] rounded-full transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <form onSubmit={handleAddItem} className="p-6 space-y-5">
                <div>
                  <label className="block text-sm font-medium text-[#2C3E50] mb-1 ml-1">Item Image</label>
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full h-40 border-2 border-dashed border-[#6E86AB]/30 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-[#6E86AB] hover:bg-[#E9D9C9]/30 transition-all overflow-hidden relative bg-white/50"
                  >
                    {newItemImage ? (
                      <img src={newItemImage} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <>
                        <Upload className="w-8 h-8 text-[#6E86AB]/50 mb-2" />
                        <span className="text-sm text-[#2C3E50]/60">Click to upload image</span>
                      </>
                    )}
                  </div>
                  <input 
                    type="file" 
                    ref={fileInputRef}
                    onChange={handleImageUpload}
                    accept="image/*"
                    className="hidden"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#2C3E50] mb-1 ml-1">Item Title</label>
                  <input 
                    type="text" 
                    placeholder="e.g., Calculus Textbook, Mini Fridge" 
                    value={newItemTitle}
                    onChange={(e) => setNewItemTitle(e.target.value)}
                    className="w-full p-3 bg-white border border-[#E9D9C9] rounded-xl focus:ring-2 focus:ring-[#6E86AB] focus:border-transparent outline-none transition-all text-[#2C3E50]"
                    required
                    autoFocus
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#2C3E50] mb-1 ml-1">Description (Optional)</label>
                  <textarea 
                    placeholder="Describe the condition, features, etc." 
                    value={newItemDescription}
                    onChange={(e) => setNewItemDescription(e.target.value)}
                    className="w-full p-3 bg-white border border-[#E9D9C9] rounded-xl focus:ring-2 focus:ring-[#6E86AB] focus:border-transparent outline-none transition-all text-[#2C3E50] min-h-[80px] resize-y"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#2C3E50] mb-1 ml-1">Category</label>
                  <select
                    value={newItemCategory}
                    onChange={(e) => setNewItemCategory(e.target.value)}
                    className="w-full p-3 bg-white border border-[#E9D9C9] rounded-xl focus:ring-2 focus:ring-[#6E86AB] focus:border-transparent outline-none transition-all text-[#2C3E50]"
                  >
                    {CATEGORIES.filter(c => c !== 'ALL').map(category => (
                      <option key={category} value={category}>
                        {category.charAt(0) + category.slice(1).toLowerCase()}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#2C3E50] mb-1 ml-1">Price ($)</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#2C3E50]/50 font-medium">$</span>
                    <input 
                      type="number" 
                      min="0"
                      step="0.01"
                      placeholder="0.00" 
                      value={newItemPrice}
                      onChange={(e) => setNewItemPrice(e.target.value)}
                      className="w-full pl-8 pr-4 py-3 bg-white border border-[#E9D9C9] rounded-xl focus:ring-2 focus:ring-[#6E86AB] focus:border-transparent outline-none transition-all text-[#2C3E50]"
                      required
                    />
                  </div>
                </div>
                
                <div className="pt-2 flex gap-3">
                  <button 
                    type="button"
                    onClick={() => {
                      setIsAddingItem(false);
                      setNewItemImage(null);
                    }}
                    className="flex-1 py-3 px-4 bg-[#E9D9C9] text-[#2C3E50] rounded-xl font-medium hover:bg-[#E9D9C9]/80 transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 py-3 px-4 bg-[#6E86AB] text-white rounded-xl font-medium hover:bg-[#5A7296] transition-colors shadow-md"
                  >
                    Post Item
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Sold Confirmation Modal */}
      <AnimatePresence>
        {soldConfirmModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[#2C3E50]/60 backdrop-blur-sm"
              onClick={() => setSoldConfirmModal(null)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-md relative z-10 overflow-hidden p-8 text-center"
            >
              <div className="w-20 h-20 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle className="w-10 h-10" />
              </div>
              
              <h2 className="text-2xl font-bold text-[#2C3E50] mb-3">Confirm Sale</h2>
              <p className="text-[#2C3E50]/60 mb-8 leading-relaxed">
                Are you sure you want to mark this item as <span className="font-bold text-[#2C3E50]">SOLD</span>? 
                This action will notify the buyer and cannot be undone.
              </p>

              <div className="flex flex-col gap-3">
                <button
                  onClick={() => handleMarkAsSold(soldConfirmModal.itemId)}
                  disabled={isMarkingSold}
                  className="w-full py-4 bg-[#6E86AB] text-white rounded-2xl font-bold hover:bg-[#5A7296] transition-all shadow-lg hover:shadow-xl disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isMarkingSold ? (
                    <Plus className="w-5 h-5 animate-spin" />
                  ) : (
                    <CheckCircle className="w-5 h-5" />
                  )}
                  Yes, Mark as Sold
                </button>
                <button
                  onClick={() => setSoldConfirmModal(null)}
                  className="w-full py-4 bg-white border-2 border-[#E9D9C9] text-[#2C3E50] rounded-2xl font-bold hover:bg-[#F5EFE6] transition-all"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* QR Code Display Modal (Seller) */}
      <AnimatePresence>
        {showQRModal && qrToken && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[#2C3E50]/60 backdrop-blur-sm"
              onClick={() => setShowQRModal(false)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="bg-[#F5EFE6] rounded-3xl shadow-2xl w-full max-w-sm relative z-10 overflow-hidden text-center p-8"
            >
              <button 
                onClick={() => setShowQRModal(false)}
                className="absolute top-4 right-4 p-2 text-[#2C3E50]/40 hover:text-[#2C3E50] hover:bg-[#E9D9C9] rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              <h2 className="text-2xl font-bold text-[#2C3E50] mb-2">Handover QR</h2>
              <p className="text-[#2C3E50]/70 text-sm mb-8">
                Show this code to the buyer to securely complete the transaction.
              </p>
              <div className="bg-white p-4 rounded-2xl inline-block shadow-sm border border-[#E9D9C9]">
                <QRCodeSVG value={qrToken} size={200} level="H" fgColor="#2C3E50" />
              </div>
              <p className="text-[#2C3E50]/50 text-xs mt-6">
                This code expires in 15 minutes.
              </p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* QR Scanner Modal (Buyer) */}
      <AnimatePresence>
        {showScannerModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[#2C3E50]/80 backdrop-blur-md"
              onClick={() => setShowScannerModal(false)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="bg-[#F5EFE6] rounded-3xl shadow-2xl w-full max-w-md relative z-10 overflow-hidden flex flex-col"
            >
              <div className="px-6 py-4 border-b border-[#E9D9C9] flex justify-between items-center bg-[#F5EFE6]">
                <h2 className="text-xl font-bold text-[#2C3E50]">Scan Handover QR</h2>
                <button 
                  onClick={() => setShowScannerModal(false)}
                  className="p-2 text-[#2C3E50]/40 hover:text-[#2C3E50] hover:bg-[#E9D9C9] rounded-full transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6 flex flex-col items-center">
                <div className="w-full aspect-square rounded-2xl overflow-hidden bg-black relative border-4 border-[#2C3E50]">
                  <Scanner 
                    onScan={(result) => {
                      if (result && result.length > 0) {
                        handleScan(result[0].rawValue);
                      }
                    }} 
                  />
                  {isProcessingQR && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center backdrop-blur-sm">
                      <div className="w-10 h-10 border-4 border-[#6E86AB]/30 border-t-[#6E86AB] rounded-full animate-spin" />
                    </div>
                  )}
                </div>
                <p className="text-[#2C3E50]/70 text-sm mt-6 text-center">
                  Scan the QR code on the seller's device to confirm the handover and complete your purchase.
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast Notification */}
      <AnimatePresence>
        {showToast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="fixed bottom-6 right-6 bg-[#6E86AB] text-white px-6 py-4 rounded-2xl shadow-xl font-medium flex items-center gap-3 z-50"
          >
            <CheckCircle className="w-6 h-6" />
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Item Details Modal */}
      <AnimatePresence>
        {selectedItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[#2C3E50]/80 backdrop-blur-md"
              onClick={() => setSelectedItem(null)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 40, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-4xl relative z-10 overflow-hidden flex flex-col md:flex-row max-h-[90vh] border border-white/20"
            >
              <button 
                onClick={() => setSelectedItem(null)}
                className="absolute top-6 right-6 p-3 bg-black/5 backdrop-blur-md text-black hover:bg-black/10 rounded-full transition-colors z-20 shadow-sm"
              >
                <X className="w-5 h-5" />
              </button>
              
              {/* Image Section (Left on Desktop) */}
              <div className="w-full md:w-1/2 h-64 md:h-auto relative bg-[#F5EFE6] flex items-center justify-center overflow-hidden">
                {selectedItem.imageUrl ? (
                  <motion.img 
                    initial={{ scale: 1.1 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.5 }}
                    src={selectedItem.imageUrl} 
                    alt={selectedItem.title} 
                    className="w-full h-full object-cover" 
                  />
                ) : (
                  <ShoppingBag className="w-32 h-32 text-[#2C3E50]/10" />
                )}
                
                {selectedItem.status === 'BOOKED' && (
                  <div className="absolute top-6 left-6 bg-amber-500 backdrop-blur-md px-4 py-2 rounded-full text-sm font-bold text-white shadow-lg flex items-center gap-2">
                    <Bookmark className="w-4 h-4" />
                    Booked
                  </div>
                )}
              </div>
              
              {/* Content Section (Right on Desktop) */}
              <div className="w-full md:w-1/2 flex flex-col h-full max-h-[60vh] md:max-h-full overflow-y-auto bg-white">
                <div className="p-8 sm:p-10 flex-1">
                  <div className="flex items-center gap-3 mb-4">
                    <span className="bg-[#F27D26]/10 text-[#F27D26] px-3 py-1 rounded-full text-xs font-bold tracking-widest uppercase">
                      {selectedItem.category}
                    </span>
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                      {new Date(selectedItem.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  
                  <h2 className="text-3xl sm:text-5xl font-serif font-bold text-[#050505] leading-[1.1] mb-4">
                    {selectedItem.title}
                  </h2>
                  
                  <div className="text-4xl font-light text-[#050505] mb-8">
                    ${selectedItem.price.toFixed(2)}
                  </div>
                  
                  <div className="flex items-center gap-4 p-5 bg-[#F5EFE6] rounded-2xl mb-8">
                    <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center text-[#050505] font-serif font-bold text-xl shadow-sm">
                      {selectedItem.seller.email.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-[#050505]/40 mb-1">Listed By</p>
                      <p className="font-bold text-[#050505] text-lg">{selectedItem.seller.name || selectedItem.seller.email.split('@')[0]}</p>
                    </div>
                    <div className="flex items-center text-amber-500 bg-white px-3 py-1.5 rounded-xl shadow-sm">
                      <Star className="w-4 h-4 fill-current" />
                      <span className="ml-1.5 font-bold">
                        {selectedItem.seller.averageRating && selectedItem.seller.averageRating > 0 
                          ? selectedItem.seller.averageRating.toFixed(1) 
                          : 'New'}
                      </span>
                    </div>
                  </div>
                  
                  {selectedItem.description && (
                    <div className="mb-8">
                      <h3 className="text-xs font-bold text-[#050505]/40 uppercase tracking-widest mb-3">About this item</h3>
                      <p className="text-[#050505]/70 leading-relaxed whitespace-pre-wrap text-lg font-light">
                        {selectedItem.description}
                      </p>
                    </div>
                  )}
                </div>
                
                {/* Footer Actions */}
                <div className="p-8 sm:p-10 border-t border-gray-100 bg-white mt-auto">
                  {selectedItem.status === 'SOLD' ? (
                    <div className="py-4 text-center text-lg font-bold text-[#050505]/40 bg-gray-50 rounded-2xl italic border border-dashed border-gray-200">
                      This item has been sold
                    </div>
                  ) : selectedItem.seller.id === user?.id ? (
                    <div className="flex flex-col gap-4">
                      {selectedItem.status === 'BOOKED' && (
                        <div className="flex flex-col sm:flex-row items-center gap-4 p-5 bg-amber-50 rounded-2xl border border-amber-100">
                          <div className="flex-1 text-center sm:text-left">
                          <p className="text-xs text-amber-600 font-bold uppercase tracking-wider">Booked by</p>
                          <p className="font-bold text-[#2C3E50]">{selectedItem.buyer?.email}</p>
                        </div>
                        <button 
                          onClick={() => {
                            setSelectedItem(null);
                            generateQR(selectedItem.id);
                          }}
                          className="w-full sm:w-auto px-6 py-3 bg-[#2C3E50] text-white rounded-xl font-medium flex items-center justify-center gap-2 hover:bg-[#1A252F] transition-colors shadow-md"
                        >
                          <QrCode className="w-5 h-5" />
                          Generate Handover QR
                        </button>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-4">
                      <button 
                        onClick={() => {
                          setSelectedItem(null);
                          setSoldConfirmModal({ isOpen: true, itemId: selectedItem.id });
                        }}
                        className="flex-1 py-3 bg-green-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-green-700 transition-colors shadow-md"
                      >
                        <CheckCircle className="w-5 h-5" />
                        Mark as Sold
                      </button>
                      <button 
                        onClick={() => {
                          handleRemoveItem(selectedItem.id);
                          setSelectedItem(null);
                        }}
                        className="px-4 py-3 text-red-500 hover:bg-red-50 rounded-xl font-medium flex items-center gap-2 transition-colors"
                      >
                        <Trash2 className="w-5 h-5" />
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-3">
                    <button 
                      onClick={() => {
                        setSelectedItem(null);
                        handleStartChat(selectedItem.id, selectedItem.seller.id);
                      }}
                      className="flex-1 py-3 bg-white text-[#2C3E50] border-2 border-[#E9D9C9] rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-[#F5EFE6] transition-colors"
                    >
                      <MessageCircle className="w-5 h-5" />
                      Chat with Seller
                    </button>
                    
                    {selectedItem.status === 'AVAILABLE' ? (
                      <div className="flex-1 flex gap-2">
                        <button 
                          onClick={() => {
                            handleBookItem(selectedItem.id);
                            setSelectedItem(null);
                          }}
                          className="flex-1 py-3 bg-[#6E86AB] text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-[#5A7296] transition-colors shadow-md"
                        >
                          <Bookmark className="w-5 h-5" />
                          Book
                        </button>
                        <button 
                          onClick={() => {
                            useCartStore.getState().addItem({
                              id: selectedItem.id,
                              title: selectedItem.title,
                              price: selectedItem.price,
                              imageUrl: selectedItem.imageUrl,
                              sellerId: selectedItem.seller.id
                            });
                            setToastMessage('Added to cart!');
                            setShowToast(true);
                            setTimeout(() => setShowToast(false), 3000);
                            setSelectedItem(null);
                          }}
                          className="flex-1 py-3 bg-[#2C3E50] text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-[#1A252F] transition-colors shadow-md"
                        >
                          <ShoppingBag className="w-5 h-5" />
                          Add to Cart
                        </button>
                      </div>
                    ) : selectedItem.buyer?.id === user?.id ? (
                      <button 
                        onClick={() => {
                          setSelectedItem(null);
                          setShowScannerModal(true);
                        }}
                        className="flex-1 py-3 bg-amber-500 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-amber-600 transition-colors shadow-md"
                      >
                        <ScanLine className="w-5 h-5" />
                        Scan Handover QR
                      </button>
                    ) : (
                      <button 
                        disabled
                        className="flex-1 py-3 bg-[#E9D9C9] text-[#2C3E50]/40 rounded-xl font-bold flex items-center justify-center gap-2 cursor-not-allowed"
                      >
                        Item Booked
                      </button>
                    )}
                  </div>
                )}
              </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
