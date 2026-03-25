import React, { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { motion, AnimatePresence } from 'framer-motion';
import Webcam from 'react-webcam';
import { Camera, RefreshCw, Check, X, User as UserIcon } from 'lucide-react';

export default function RegisterPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('STUDENT');
  const [photo, setPhoto] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showWebcam, setShowWebcam] = useState(false);
  
  const webcamRef = useRef<Webcam>(null);
  const navigate = useNavigate();
  const setUser = useAuthStore((state) => state.setUser);

  const capture = useCallback(() => {
    const imageSrc = webcamRef.current?.getScreenshot();
    if (imageSrc) {
      setPhoto(imageSrc);
      setShowWebcam(false);
    }
  }, [webcamRef]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name, role, photoUrl: photo }),
      });
      
      const data = await res.json();
      
      if (res.ok) {
        setUser(data.user, data.token);
        if (data.user.isVerified) {
          navigate('/feed');
        } else {
          navigate('/verify');
        }
      } else {
        setError(data.error || 'Registration failed');
      }
    } catch (err) {
      setError('An error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="min-h-screen bg-white flex flex-col md:flex-row overflow-hidden"
    >
      {/* Left Side - Visual/Branding */}
      <div className="md:w-1/2 bg-[#2C3E50] relative overflow-hidden flex flex-col justify-between p-12 text-[#F5EFE6]">
        <div className="absolute top-0 right-0 w-full h-full bg-gradient-to-br from-[#6E86AB]/20 to-transparent pointer-events-none" />
        
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="relative z-10"
        >
          <h1 className="text-4xl font-serif font-bold tracking-tight" onClick={() => navigate('/login')} style={{ cursor: 'pointer' }}>CampCart.</h1>
        </motion.div>

        <div className="relative z-10 max-w-md">
          <motion.h2 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-5xl md:text-7xl font-serif font-bold leading-tight mb-6"
          >
            Join the <span className="italic text-[#6E86AB]">community</span>.
          </motion.h2>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="text-lg text-white/60 font-light leading-relaxed"
          >
            Start your journey in the most trusted campus marketplace. Buy, sell, and connect with your peers.
          </motion.p>
        </div>

        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="relative z-10 flex items-center gap-4 text-xs font-bold uppercase tracking-widest text-white/40"
        >
          <span>Verified Students</span>
          <div className="w-1 h-1 rounded-full bg-white/20" />
          <span>Secure Trades</span>
          <div className="w-1 h-1 rounded-full bg-white/20" />
          <span>Campus Only</span>
        </motion.div>

        {/* Decorative elements */}
        <div className="absolute -bottom-20 -left-20 w-64 h-64 bg-[#6E86AB] rounded-full blur-[100px] opacity-20" />
        
        {/* Floating 3D Shapes */}
        <motion.div 
          animate={{ 
            y: [0, -20, 0],
            rotate: [0, 10, 0]
          }}
          transition={{ 
            duration: 5, 
            repeat: Infinity,
            ease: "easeInOut" 
          }}
          className="absolute top-1/4 right-10 w-24 h-24 bg-gradient-to-br from-[#E9D9C9] to-[#6E86AB] rounded-2xl opacity-30 blur-sm transform rotate-12"
        />
        <motion.div 
          animate={{ 
            y: [0, 30, 0],
            rotate: [0, -15, 0]
          }}
          transition={{ 
            duration: 7, 
            repeat: Infinity,
            ease: "easeInOut",
            delay: 1
          }}
          className="absolute bottom-1/3 right-20 w-32 h-32 bg-gradient-to-tr from-[#E9D9C9] to-[#F5EFE6] rounded-full opacity-40 blur-md"
        />
      </div>

      {/* Right Side - Form */}
      <div className="md:w-1/2 flex items-center justify-center p-8 md:p-20 bg-[#F5EFE6] overflow-y-auto">
        <motion.div 
          className="max-w-md w-full py-12"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <div className="mb-10">
            <h3 className="text-3xl font-serif font-bold text-[#2C3E50] mb-2">Create your account</h3>
            <p className="text-[#2C3E50]/50 font-medium">Please fill in your details to get started</p>
          </div>

          {error && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mb-8 p-4 bg-red-50 border border-red-100 text-red-600 rounded-2xl text-sm font-medium flex items-center gap-3"
            >
              <div className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
              {error}
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex justify-center mb-8">
              <div className="relative group">
                <div className="w-28 h-28 bg-white rounded-full overflow-hidden border-4 border-white shadow-xl flex items-center justify-center transition-transform group-hover:scale-105">
                  {photo ? (
                    <img src={photo} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <UserIcon className="w-12 h-12 text-[#2C3E50]/10" />
                  )}
                </div>
                <button 
                  type="button"
                  onClick={() => setShowWebcam(true)}
                  className="absolute bottom-0 right-0 bg-[#2C3E50] text-white p-3 rounded-full shadow-lg hover:bg-[#6E86AB] transition-all"
                >
                  <Camera className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6">
              <div>
                <label className="block text-xs font-bold text-[#2C3E50]/40 uppercase tracking-widest mb-2 ml-1">Full Name</label>
                <input 
                  type="text" 
                  placeholder="John Doe" 
                  className="w-full p-4 bg-white border border-[#E9D9C9] rounded-2xl focus:ring-2 focus:ring-[#6E86AB] focus:border-transparent outline-none transition-all text-[#2C3E50] font-medium placeholder-[#2C3E50]/20 shadow-sm" 
                  value={name} 
                  onChange={(e) => setName(e.target.value)} 
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2C3E50]/40 uppercase tracking-widest mb-2 ml-1">Email Address</label>
                <input 
                  type="email" 
                  placeholder="student@college.edu" 
                  className="w-full p-4 bg-white border border-[#E9D9C9] rounded-2xl focus:ring-2 focus:ring-[#6E86AB] focus:border-transparent outline-none transition-all text-[#2C3E50] font-medium placeholder-[#2C3E50]/20 shadow-sm" 
                  value={email} 
                  onChange={(e) => setEmail(e.target.value)} 
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2C3E50]/40 uppercase tracking-widest mb-2 ml-1">Password</label>
                <input 
                  type="password" 
                  placeholder="••••••••" 
                  className="w-full p-4 bg-white border border-[#E9D9C9] rounded-2xl focus:ring-2 focus:ring-[#6E86AB] focus:border-transparent outline-none transition-all text-[#2C3E50] font-medium placeholder-[#2C3E50]/20 shadow-sm" 
                  value={password} 
                  onChange={(e) => setPassword(e.target.value)} 
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2C3E50]/40 uppercase tracking-widest mb-2 ml-1">I am a...</label>
                <div className="grid grid-cols-2 gap-4">
                  <button 
                    type="button"
                    onClick={() => setRole('STUDENT')}
                    className={`p-4 rounded-2xl border-2 font-bold transition-all ${role === 'STUDENT' ? 'bg-[#2C3E50] text-white border-[#2C3E50] shadow-lg' : 'bg-white text-[#2C3E50]/40 border-[#E9D9C9] hover:border-[#6E86AB]'}`}
                  >
                    Student
                  </button>
                  <button 
                    type="button"
                    onClick={() => setRole('TEACHER')}
                    className={`p-4 rounded-2xl border-2 font-bold transition-all ${role === 'TEACHER' ? 'bg-[#2C3E50] text-white border-[#2C3E50] shadow-lg' : 'bg-white text-[#2C3E50]/40 border-[#E9D9C9] hover:border-[#6E86AB]'}`}
                  >
                    Teacher
                  </button>
                </div>
              </div>
            </div>

            <button 
              type="submit" 
              disabled={isLoading}
              className="w-full bg-[#6E86AB] text-white p-4 rounded-2xl font-bold hover:bg-[#5A7296] transition-all shadow-md hover:shadow-lg disabled:opacity-70 flex justify-center items-center mt-8"
            >
              {isLoading ? (
                <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                'Create Account'
              )}
            </button>
          </form>

          <div className="mt-10 text-center">
            <p className="text-sm text-[#2C3E50]/50 font-medium">
              Already have an account?{' '}
              <button 
                onClick={() => navigate('/login')}
                className="text-[#6E86AB] font-bold hover:underline ml-1"
              >
                Sign in instead
              </button>
            </p>
          </div>
        </motion.div>
      </div>

      {/* Webcam Modal */}
      <AnimatePresence>
        {showWebcam && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[#2C3E50]/80 backdrop-blur-md"
              onClick={() => setShowWebcam(false)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white rounded-[2.5rem] overflow-hidden shadow-2xl max-w-lg w-full relative z-10"
            >
              <div className="p-6 border-b border-[#E9D9C9] flex justify-between items-center">
                <h3 className="text-xl font-serif font-bold text-[#2C3E50]">Capture Profile Photo</h3>
                <button onClick={() => setShowWebcam(false)} className="p-2 hover:bg-[#F5F7FA] rounded-full transition-colors">
                  <X className="w-5 h-5 text-[#2C3E50]/40" />
                </button>
              </div>
              <div className="aspect-video bg-[#2C3E50] relative">
                {/* @ts-ignore */}
                <Webcam
                  audio={false}
                  ref={webcamRef}
                  screenshotFormat="image/jpeg"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 border-[12px] border-white/10 pointer-events-none" />
              </div>
              <div className="p-8 flex justify-center">
                <button 
                  onClick={capture}
                  className="bg-[#2C3E50] text-white px-10 py-4 rounded-2xl font-bold flex items-center gap-3 hover:bg-[#1A252F] transition-all shadow-xl hover:shadow-2xl active:scale-95"
                >
                  <Camera className="w-6 h-6" />
                  Capture Photo
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
