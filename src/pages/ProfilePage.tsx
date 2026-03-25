import { useState, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, User as UserIcon, LogOut, Edit2, Check, X, Star, ShoppingBag, Bookmark, CheckCircle, MessageCircle } from 'lucide-react';

interface UserProfile {
  id: string;
  email: string;
  name: string | null;
  bio: string | null;
  collegeId: string;
  isVerified: boolean;
  averageRating: number;
}

interface Item {
  id: string;
  title: string;
  price: number;
  status: string;
  category: string;
  imageUrl?: string;
  seller: { id: string; email: string; name?: string | null };
  buyer?: { id: string; email: string; name?: string | null };
  ratings: any[];
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [listedItems, setListedItems] = useState<Item[]>([]);
  const [bookedItems, setBookedItems] = useState<Item[]>([]);
  const [wishlistItems, setWishlistItems] = useState<Item[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [activeTab, setActiveTab] = useState<'listed' | 'booked' | 'wishlist'>('listed');
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [ratingModal, setRatingModal] = useState<{ isOpen: boolean; itemId: string; revieweeId: string; type: 'buyer' | 'seller' } | null>(null);
  const [ratingScore, setRatingScore] = useState(5);
  const [ratingComment, setRatingComment] = useState('');
  const [feedbackModal, setFeedbackModal] = useState(false);
  const [feedbackContent, setFeedbackContent] = useState('');
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    fetchProfileData();
  }, [user, navigate]);

  const fetchProfileData = async () => {
    try {
      const token = useAuthStore.getState().token;
      const headers = { ...(token ? { 'Authorization': `Bearer ${token}` } : {}) };

      const [profileRes, itemsRes] = await Promise.all([
        fetch('/api/users/me', { headers }),
        fetch('/api/users/me/items', { headers })
      ]);

      if (profileRes.ok && itemsRes.ok) {
        const profileData = await profileRes.json();
        const itemsData = await itemsRes.json();
        
        setProfile(profileData);
        setEditName(profileData.name || '');
        setEditBio(profileData.bio || '');
        setListedItems(itemsData.listedItems);
        setBookedItems(itemsData.bookedItems);
        setWishlistItems(itemsData.wishlistItems || []);
      }
    } catch (error) {
      console.error('Failed to fetch profile data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    try {
      const token = useAuthStore.getState().token;
      const res = await fetch('/api/users/me', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ name: editName, bio: editBio })
      });

      if (res.ok) {
        const updatedProfile = await res.json();
        setProfile(prev => prev ? { ...prev, ...updatedProfile } : null);
        setIsEditing(false);
        setToastMessage('Profile updated successfully');
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
      }
    } catch (error) {
      console.error('Failed to update profile:', error);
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

  const handleSubmitRating = async () => {
    if (!ratingModal) return;

    try {
      const token = useAuthStore.getState().token;
      const res = await fetch('/api/users/rate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          itemId: ratingModal.itemId,
          revieweeId: ratingModal.revieweeId,
          score: ratingScore,
          comment: ratingComment
        })
      });

      if (res.ok) {
        setRatingModal(null);
        setRatingScore(5);
        setRatingComment('');
        setToastMessage('Rating submitted successfully');
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
        fetchProfileData(); // Refresh to update rating status
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to submit rating');
      }
    } catch (error) {
      console.error('Failed to submit rating:', error);
    }
  };

  const handleSubmitFeedback = async () => {
    if (!feedbackContent.trim()) return;
    setIsSubmittingFeedback(true);
    try {
      const token = useAuthStore.getState().token;
      const res = await fetch('/api/users/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ content: feedbackContent })
      });

      if (res.ok) {
        setFeedbackModal(false);
        setFeedbackContent('');
        setToastMessage('Feedback sent! Thank you.');
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
      }
    } catch (error) {
      console.error('Failed to submit feedback:', error);
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  if (isLoading) {
    return <div className="min-h-screen bg-[#F5EFE6] flex items-center justify-center">Loading...</div>;
  }

  const renderItemCard = (item: Item, type: 'listed' | 'booked' | 'wishlist') => {
    const isCompleted = item.status === 'SOLD';
    const hasRated = item.ratings?.some(r => r.reviewerId === user?.id);
    const otherParty = type === 'listed' ? item.buyer : item.seller;

    return (
      <div key={item.id} className="bg-white rounded-2xl p-4 shadow-sm border border-[#E9D9C9] flex flex-col sm:flex-row gap-4">
        <div 
          className="w-full sm:w-32 h-32 rounded-xl bg-[#E9D9C9] overflow-hidden flex-shrink-0 cursor-pointer"
          onClick={() => navigate(`/feed?search=${encodeURIComponent(item.title)}`)}
        >
          {item.imageUrl ? (
            <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[#6E86AB]">
              <ShoppingBag className="w-8 h-8 opacity-50" />
            </div>
          )}
        </div>
        
        <div className="flex-1 flex flex-col">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-xs font-bold text-[#6E86AB] bg-[#6E86AB]/10 px-2 py-1 rounded-md uppercase tracking-wide">
                {item.category}
              </span>
              <h3 
                className="font-bold text-lg text-[#2C3E50] mt-1 cursor-pointer hover:text-[#6E86AB] transition-colors"
                onClick={() => navigate(`/feed?search=${encodeURIComponent(item.title)}`)}
              >
                {item.title}
              </h3>
            </div>
            <span className="font-bold text-[#6E86AB]">${item.price.toFixed(2)}</span>
          </div>
          
          <div className="mt-2 text-sm text-[#2C3E50]/70">
            Status: <span className="font-semibold">{item.status}</span>
          </div>
          
          {otherParty && (
            <div className="mt-1 text-sm text-[#2C3E50]/70">
              {type === 'listed' ? 'Buyer: ' : 'Seller: '} 
              <span className="font-medium">{otherParty.name || otherParty.email}</span>
            </div>
          )}

          {isCompleted && item.ratings && item.ratings.length > 0 && (
            <div className="mt-3 p-3 bg-[#F5EFE6] rounded-xl border border-[#E9D9C9]">
              {item.ratings.map((r: any) => (
                <div key={r.id} className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="flex text-amber-500">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className={`w-3 h-3 ${i < r.score ? 'fill-current' : 'text-[#E9D9C9]'}`} />
                      ))}
                    </div>
                    <span className="text-[10px] font-bold text-[#2C3E50]/40 uppercase tracking-wider">
                      {r.reviewerId === user?.id ? 'Your Rating' : 'Received Rating'}
                    </span>
                  </div>
                  {r.comment && <p className="text-xs text-[#2C3E50]/80 italic">"{r.comment}"</p>}
                </div>
              ))}
            </div>
          )}

          <div className="mt-auto pt-4 flex justify-end gap-2">
            {type === 'wishlist' && (
              <button
                onClick={() => navigate(`/feed?search=${encodeURIComponent(item.title)}`)}
                className="px-4 py-2 bg-[#2C3E50] text-white rounded-lg text-sm font-medium hover:bg-[#1A252F] transition-colors"
              >
                View in Feed
              </button>
            )}
            {isCompleted && !hasRated && otherParty && (
              <button
                onClick={() => setRatingModal({
                  isOpen: true,
                  itemId: item.id,
                  revieweeId: otherParty.id,
                  type: type === 'listed' ? 'buyer' : 'seller'
                })}
                className="px-4 py-2 bg-[#6E86AB] text-white rounded-lg text-sm font-medium hover:bg-[#5A7296] transition-colors flex items-center gap-2"
              >
                <Star className="w-4 h-4" />
                Rate {type === 'listed' ? 'Buyer' : 'Seller'}
              </button>
            )}
            {isCompleted && hasRated && (
              <span className="text-sm font-medium text-[#6E86AB] flex items-center gap-1">
                <CheckCircle className="w-4 h-4" /> Rated
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderStats = () => {
    const totalSold = listedItems.filter(i => i.status === 'SOLD').length;
    const totalBought = bookedItems.filter(i => i.status === 'SOLD').length;
    const activeListings = listedItems.filter(i => i.status === 'AVAILABLE').length;

    return (
      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="bg-white p-4 rounded-2xl border border-[#E9D9C9] text-center shadow-sm">
          <p className="text-[10px] font-bold text-[#2C3E50]/40 uppercase tracking-widest mb-1">Sold</p>
          <p className="text-2xl font-serif font-bold text-[#2C3E50]">{totalSold}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-[#E9D9C9] text-center shadow-sm">
          <p className="text-[10px] font-bold text-[#2C3E50]/40 uppercase tracking-widest mb-1">Bought</p>
          <p className="text-2xl font-serif font-bold text-[#2C3E50]">{totalBought}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-[#E9D9C9] text-center shadow-sm">
          <p className="text-[10px] font-bold text-[#2C3E50]/40 uppercase tracking-widest mb-1">Active</p>
          <p className="text-2xl font-serif font-bold text-[#2C3E50]">{activeListings}</p>
        </div>
      </div>
    );
  };

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.3 }}
      className="min-h-screen bg-[#F5EFE6] pb-20 relative"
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
      <div className="bg-white border-b border-[#E9D9C9] sticky top-0 z-30 relative">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/feed')} className="p-2 hover:bg-[#F5EFE6] rounded-full transition-colors">
              <ArrowLeft className="w-5 h-5 text-[#2C3E50]" />
            </button>
            <h1 className="text-xl font-serif font-bold text-[#2C3E50]">Your Profile</h1>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setFeedbackModal(true)}
              className="p-2 text-[#2C3E50]/60 hover:text-[#6E86AB] hover:bg-[#E9D9C9]/50 rounded-full transition-colors"
              title="Feedback"
            >
              <MessageCircle className="w-5 h-5" />
            </button>
            <button 
              onClick={handleLogout}
              className="p-2 text-red-500 hover:bg-red-50 rounded-full transition-colors"
              title="Logout"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8 relative z-10">
        {/* Profile Info Card */}
        <div className="bg-white rounded-[2.5rem] p-6 sm:p-10 shadow-xl border border-[#E9D9C9] mb-8 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-[#6E86AB]/5 rounded-bl-[5rem] pointer-events-none" />
          
          <div className="flex flex-col md:flex-row gap-8 items-start md:items-center relative z-10">
            <div className="w-24 h-24 sm:w-32 sm:h-32 bg-gradient-to-br from-[#E9D9C9] to-[#F5EFE6] rounded-full flex items-center justify-center text-[#2C3E50] text-3xl sm:text-4xl font-serif font-bold flex-shrink-0 relative shadow-inner border-4 border-white">
              {profile?.name ? profile.name.charAt(0).toUpperCase() : profile?.email.charAt(0).toUpperCase()}
              {profile?.isVerified && (
                <div className="absolute bottom-1 right-1 bg-[#6E86AB] text-white p-1.5 rounded-full border-4 border-white shadow-lg">
                  <Check className="w-3 h-3" />
                </div>
              )}
            </div>
            
            <div className="flex-1 w-full">
              {isEditing ? (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-black text-[#2C3E50]/40 uppercase tracking-widest mb-1.5 ml-1">Full Name</label>
                      <input 
                        type="text" 
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full p-4 bg-[#F5EFE6]/50 border border-[#E9D9C9] rounded-2xl focus:ring-2 focus:ring-[#6E86AB] focus:border-transparent outline-none transition-all"
                        placeholder="Your name"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-[#2C3E50]/40 uppercase tracking-widest mb-1.5 ml-1">Bio</label>
                    <textarea 
                      value={editBio}
                      onChange={(e) => setEditBio(e.target.value)}
                      className="w-full p-4 bg-[#F5EFE6]/50 border border-[#E9D9C9] rounded-2xl focus:ring-2 focus:ring-[#6E86AB] focus:border-transparent outline-none resize-none min-h-[100px] transition-all"
                      placeholder="Tell others about yourself..."
                    />
                  </div>
                  <div className="flex gap-3 pt-2">
                    <button 
                      onClick={handleSaveProfile}
                      className="px-8 py-3 bg-[#2C3E50] text-white rounded-xl font-bold hover:bg-[#1A252F] transition-all shadow-lg hover:shadow-xl"
                    >
                      Save Changes
                    </button>
                    <button 
                      onClick={() => {
                        setIsEditing(false);
                        setEditName(profile?.name || '');
                        setEditBio(profile?.bio || '');
                      }}
                      className="px-8 py-3 bg-white border border-[#E9D9C9] text-[#2C3E50] rounded-xl font-bold hover:bg-[#F5EFE6] transition-all"
                    >
                      Cancel
                    </button>
                  </div>
                </motion.div>
              ) : (
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h2 className="text-3xl sm:text-5xl font-serif font-bold text-[#2C3E50] leading-tight">
                        {profile?.name || 'Anonymous User'}
                      </h2>
                      <p className="text-[#6E86AB] font-black uppercase tracking-[0.2em] text-[10px] mt-1">{profile?.email}</p>
                    </div>
                    <button 
                      onClick={() => setIsEditing(true)}
                      className="p-3 text-[#6E86AB] hover:bg-[#6E86AB]/10 rounded-2xl transition-all border border-transparent hover:border-[#6E86AB]/20"
                      title="Edit Profile"
                    >
                      <Edit2 className="w-5 h-5" />
                    </button>
                  </div>
                  
                  <div className="flex items-center gap-4 mb-6">
                    <div className="flex items-center text-amber-500 bg-amber-50 px-3 py-1.5 rounded-full border border-amber-100 shadow-sm">
                      <Star className="w-4 h-4 fill-current" />
                      <span className="ml-1.5 font-black text-sm">{profile?.averageRating ? profile.averageRating.toFixed(1) : 'New'}</span>
                    </div>
                    <div className="h-4 w-px bg-[#E9D9C9]" />
                    <span className="text-[#2C3E50]/60 text-xs font-bold uppercase tracking-widest">
                      {listedItems.length} Listings
                    </span>
                  </div>
                  
                  {profile?.bio ? (
                    <p className="text-[#2C3E50]/70 leading-relaxed max-w-2xl font-light text-lg italic">
                      "{profile.bio}"
                    </p>
                  ) : (
                    <p className="text-[#2C3E50]/30 italic font-light">No bio provided yet...</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {renderStats()}

        {/* Tabs */}
        <div className="flex gap-8 mb-8 border-b border-[#E9D9C9] overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('listed')}
            className={`pb-4 px-2 font-bold text-lg transition-colors relative ${activeTab === 'listed' ? 'text-[#6E86AB]' : 'text-[#2C3E50]/40 hover:text-[#2C3E50]/70'}`}
          >
            Listed Items ({listedItems.length})
            {activeTab === 'listed' && (
              <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-1 bg-[#6E86AB] rounded-t-full" />
            )}
          </button>
          <button
            onClick={() => setActiveTab('booked')}
            className={`pb-4 px-2 font-bold text-lg transition-colors relative ${activeTab === 'booked' ? 'text-[#6E86AB]' : 'text-[#2C3E50]/40 hover:text-[#2C3E50]/70'}`}
          >
            Booked Items ({bookedItems.length})
            {activeTab === 'booked' && (
              <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-1 bg-[#6E86AB] rounded-t-full" />
            )}
          </button>
          <button
            onClick={() => setActiveTab('wishlist')}
            className={`pb-4 px-2 font-bold text-lg transition-colors relative ${activeTab === 'wishlist' ? 'text-[#6E86AB]' : 'text-[#2C3E50]/40 hover:text-[#2C3E50]/70'}`}
          >
            Wishlist ({wishlistItems.length})
            {activeTab === 'wishlist' && (
              <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-1 bg-[#6E86AB] rounded-t-full" />
            )}
          </button>
        </div>

        {/* Item List */}
        <div className="space-y-4">
          {activeTab === 'listed' ? (
            listedItems.length > 0 ? (
              listedItems.map(item => renderItemCard(item, 'listed'))
            ) : (
              <div className="text-center py-12 text-[#2C3E50]/40">
                <ShoppingBag className="w-12 h-12 mx-auto mb-3 opacity-20" />
                <p>You haven't listed any items yet.</p>
              </div>
            )
          ) : activeTab === 'booked' ? (
            bookedItems.length > 0 ? (
              bookedItems.map(item => renderItemCard(item, 'booked'))
            ) : (
              <div className="text-center py-12 text-[#2C3E50]/40">
                <Bookmark className="w-12 h-12 mx-auto mb-3 opacity-20" />
                <p>You haven't booked any items yet.</p>
              </div>
            )
          ) : (
            wishlistItems.length > 0 ? (
              wishlistItems.map(item => renderItemCard(item, 'wishlist'))
            ) : (
              <div className="text-center py-12 text-[#2C3E50]/40">
                <Star className="w-12 h-12 mx-auto mb-3 opacity-20" />
                <p>Your wishlist is empty.</p>
              </div>
            )
          )}
        </div>
      </div>

      {/* Rating Modal */}
      <AnimatePresence>
        {ratingModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[#2C3E50]/60 backdrop-blur-sm"
              onClick={() => setRatingModal(null)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-md relative z-10 overflow-hidden p-6"
            >
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-[#2C3E50]">Rate {ratingModal.type === 'buyer' ? 'Buyer' : 'Seller'}</h2>
                <button onClick={() => setRatingModal(null)} className="p-2 text-[#2C3E50]/40 hover:text-[#2C3E50] hover:bg-[#F5EFE6] rounded-full transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex justify-center gap-2 mb-6">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    onClick={() => setRatingScore(star)}
                    className="p-1 focus:outline-none transition-transform hover:scale-110"
                  >
                    <Star 
                      className={`w-10 h-10 ${star <= ratingScore ? 'fill-amber-500 text-amber-500' : 'text-[#E9D9C9]'}`} 
                    />
                  </button>
                ))}
              </div>

              <div className="mb-6">
                <label className="block text-sm font-medium text-[#2C3E50] mb-2">Comment (Optional)</label>
                <textarea
                  value={ratingComment}
                  onChange={(e) => setRatingComment(e.target.value)}
                  placeholder="How was your experience?"
                  className="w-full p-3 bg-[#F5EFE6] border border-[#E9D9C9] rounded-xl focus:ring-2 focus:ring-[#6E86AB] focus:border-transparent outline-none resize-y min-h-[100px]"
                />
              </div>

              <button
                onClick={handleSubmitRating}
                className="w-full py-3 bg-[#6E86AB] text-white rounded-xl font-bold hover:bg-[#5A7296] transition-colors shadow-md"
              >
                Submit Rating
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Feedback Modal */}
      <AnimatePresence>
        {feedbackModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[#2C3E50]/60 backdrop-blur-sm"
              onClick={() => setFeedbackModal(false)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-md relative z-10 overflow-hidden p-6"
            >
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-[#2C3E50]">Give Feedback</h2>
                <button onClick={() => setFeedbackModal(false)} className="p-2 text-[#2C3E50]/40 hover:text-[#2C3E50] hover:bg-[#F5EFE6] rounded-full transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-sm text-[#2C3E50]/60 mb-6">
                Your feedback helps us improve the marketplace for everyone. Please share your thoughts, suggestions, or report issues.
              </p>

              <div className="mb-6">
                <label className="block text-sm font-medium text-[#2C3E50] mb-2">Your Message</label>
                <textarea
                  value={feedbackContent}
                  onChange={(e) => setFeedbackContent(e.target.value)}
                  placeholder="What's on your mind?"
                  className="w-full p-3 bg-[#F5EFE6] border border-[#E9D9C9] rounded-xl focus:ring-2 focus:ring-[#6E86AB] focus:border-transparent outline-none resize-y min-h-[150px]"
                />
              </div>

              <button
                onClick={handleSubmitFeedback}
                disabled={isSubmittingFeedback || !feedbackContent.trim()}
                className="w-full py-3 bg-[#2C3E50] text-white rounded-xl font-bold hover:bg-[#1A252F] transition-colors shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmittingFeedback ? 'Sending...' : 'Send Feedback'}
              </button>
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
    </motion.div>
  );
}
