import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { motion } from 'framer-motion';
import { Shield, Users, ShoppingBag, ArrowLeft, Check, X, Trash2, AlertCircle } from 'lucide-react';

interface User {
  id: string;
  email: string;
  name: string | null;
  role: string;
  isVerified: boolean;
  college: { name: string } | null;
}

interface Item {
  id: string;
  title: string;
  status: string;
  seller: { email: string };
  college: { name: string };
}

export default function AdminPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [activeTab, setActiveTab] = useState<'users' | 'items'>('users');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user || user.role !== 'ADMIN') {
      // navigate('/feed');
      // For demo purposes, if no admin exists yet, we might want to allow access or show a message
      // But let's assume the first user can be an admin if we set it in DB
    }
    fetchAdminData();
  }, [user, navigate]);

  const fetchAdminData = async () => {
    try {
      const token = useAuthStore.getState().token;
      const headers = { ...(token ? { 'Authorization': `Bearer ${token}` } : {}) };
      
      // We'll need to create these endpoints
      const [usersRes, itemsRes] = await Promise.all([
        fetch('/api/admin/users', { headers }),
        fetch('/api/admin/items', { headers })
      ]);

      if (usersRes.ok && itemsRes.ok) {
        setUsers(await usersRes.json());
        setItems(await itemsRes.json());
      } else {
        setError('Failed to fetch admin data. Are you an admin?');
      }
    } catch (err) {
      setError('An error occurred while fetching data.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyUser = async (userId: string) => {
    try {
      const token = useAuthStore.getState().token;
      const res = await fetch(`/api/admin/users/${userId}/verify`, {
        method: 'POST',
        headers: { ...(token ? { 'Authorization': `Bearer ${token}` } : {}) }
      });
      if (res.ok) {
        setUsers(users.map(u => u.id === userId ? { ...u, isVerified: true } : u));
      }
    } catch (err) {
      console.error('Failed to verify user:', err);
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    if (!confirm('Are you sure you want to delete this item?')) return;
    try {
      const token = useAuthStore.getState().token;
      const res = await fetch(`/api/items/${itemId}`, {
        method: 'DELETE',
        headers: { ...(token ? { 'Authorization': `Bearer ${token}` } : {}) }
      });
      if (res.ok) {
        setItems(items.filter(i => i.id !== itemId));
      }
    } catch (err) {
      console.error('Failed to delete item:', err);
    }
  };

  if (isLoading) return <div className="min-h-screen bg-[#F5EFE6] flex items-center justify-center">Loading Admin Panel...</div>;

  return (
    <div className="min-h-screen bg-[#F5EFE6] p-6">
      <div className="max-w-6xl mx-auto">
        <header className="flex justify-between items-center mb-8">
          <div className="flex items-center gap-4">
            <button onClick={() => navigate('/feed')} className="p-2 hover:bg-[#E9D9C9]/50 rounded-full transition-all">
              <ArrowLeft className="w-6 h-6 text-[#2C3E50]" />
            </button>
            <div>
              <h1 className="text-3xl font-bold text-[#2C3E50] flex items-center gap-2">
                <Shield className="w-8 h-8 text-[#6E86AB]" />
                Admin Console
              </h1>
              <p className="text-gray-500">Manage users and marketplace activity</p>
            </div>
          </div>
        </header>

        {error && (
          <div className="mb-8 p-4 bg-amber-50 border border-amber-200 text-amber-700 rounded-2xl flex items-center gap-3">
            <AlertCircle className="w-5 h-5" />
            {error}
          </div>
        )}

        <div className="bg-white rounded-3xl shadow-sm border border-[#E9D9C9] overflow-hidden">
          <div className="flex border-b">
            <button 
              onClick={() => setActiveTab('users')}
              className={`flex-1 py-4 font-bold transition-all flex items-center justify-center gap-2 ${activeTab === 'users' ? 'text-[#6E86AB] bg-[#6E86AB]/5 border-b-2 border-[#6E86AB]' : 'text-gray-400 hover:text-gray-600'}`}
            >
              <Users className="w-5 h-5" />
              Users ({users.length})
            </button>
            <button 
              onClick={() => setActiveTab('items')}
              className={`flex-1 py-4 font-bold transition-all flex items-center justify-center gap-2 ${activeTab === 'items' ? 'text-[#6E86AB] bg-[#6E86AB]/5 border-b-2 border-[#6E86AB]' : 'text-gray-400 hover:text-gray-600'}`}
            >
              <ShoppingBag className="w-5 h-5" />
              Items ({items.length})
            </button>
          </div>

          <div className="p-6">
            {activeTab === 'users' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-gray-400 text-sm uppercase tracking-wider">
                      <th className="pb-4 font-medium">User</th>
                      <th className="pb-4 font-medium">College</th>
                      <th className="pb-4 font-medium">Role</th>
                      <th className="pb-4 font-medium">Status</th>
                      <th className="pb-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9D9C9]/30">
                    {users.map(u => (
                      <tr key={u.id} className="group hover:bg-[#F5EFE6]/50 transition-all">
                        <td className="py-4">
                          <div className="font-bold text-[#2C3E50]">{u.name || 'No Name'}</div>
                          <div className="text-sm text-gray-500">{u.email}</div>
                        </td>
                        <td className="py-4 text-gray-600">{u.college?.name || 'N/A'}</td>
                        <td className="py-4">
                          <span className={`px-2 py-1 rounded-md text-xs font-bold ${u.role === 'TEACHER' ? 'bg-purple-100 text-purple-700' : u.role === 'ADMIN' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}`}>
                            {u.role}
                          </span>
                        </td>
                        <td className="py-4">
                          {u.isVerified ? (
                            <span className="flex items-center gap-1 text-green-600 text-sm font-medium">
                              <Check className="w-4 h-4" /> Verified
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-amber-600 text-sm font-medium">
                              <X className="w-4 h-4" /> Unverified
                            </span>
                          )}
                        </td>
                        <td className="py-4 text-right">
                          {!u.isVerified && (
                            <button 
                              onClick={() => handleVerifyUser(u.id)}
                              className="text-[#6E86AB] hover:underline font-bold text-sm"
                            >
                              Verify
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-gray-400 text-sm uppercase tracking-wider">
                      <th className="pb-4 font-medium">Item</th>
                      <th className="pb-4 font-medium">Seller</th>
                      <th className="pb-4 font-medium">College</th>
                      <th className="pb-4 font-medium">Status</th>
                      <th className="pb-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9D9C9]/30">
                    {items.map(i => (
                      <tr key={i.id} className="group hover:bg-[#F5EFE6]/50 transition-all">
                        <td className="py-4 font-bold text-[#2C3E50]">{i.title}</td>
                        <td className="py-4 text-gray-600 text-sm">{i.seller.email}</td>
                        <td className="py-4 text-gray-600 text-sm">{i.college.name}</td>
                        <td className="py-4">
                          <span className={`px-2 py-1 rounded-md text-xs font-bold ${i.status === 'AVAILABLE' ? 'bg-green-100 text-green-700' : i.status === 'BOOKED' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-700'}`}>
                            {i.status}
                          </span>
                        </td>
                        <td className="py-4 text-right">
                          <button 
                            onClick={() => handleDeleteItem(i.id)}
                            className="text-red-500 hover:text-red-700 p-2"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
