import React, { useState, useRef, useCallback, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Upload, CheckCircle, AlertCircle, Image as ImageIcon } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useNavigate } from 'react-router-dom';
import { GoogleGenAI } from '@google/genai';

export default function VerifyPage() {
  const [isUploading, setIsUploading] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const setVerified = useAuthStore((state) => state.setVerified);
  const navigate = useNavigate();

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setError(null);

    try {
      // Convert file to base64
      const reader = new FileReader();
      reader.readAsDataURL(file);
      
      reader.onload = async () => {
        const base64 = reader.result as string;
        setPreviewUrl(base64);
        
        try {
          // Extract mime type and base64 data
          const matches = base64.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
          if (!matches || matches.length !== 3) {
            setError('Invalid image format');
            setIsUploading(false);
            return;
          }
          
          const mimeType = matches[1];
          const base64Data = matches[2];

          // Initialize Gemini AI
          let apiKey = '';
          try {
            // Check process.env first (in case Vite define replaced it)
            // @ts-ignore
            if (typeof process !== 'undefined' && process.env && process.env.GEMINI_API_KEY) {
              // @ts-ignore
              apiKey = process.env.GEMINI_API_KEY;
            }
          } catch (e) {}

          if (!apiKey) {
            try {
              apiKey = (import.meta as any).env?.VITE_GEMINI_API_KEY || (import.meta as any).env?.GEMINI_API_KEY || '';
            } catch (e) {}
          }

          if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
            setError('Missing Gemini API Key. Please configure VITE_GEMINI_API_KEY in your .env file.');
            setIsUploading(false);
            return;
          }

          const ai = new GoogleGenAI({ apiKey });

          // Call Gemini API to extract the college name
          const aiResponse = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: base64Data,
                  },
                },
                {
                  text: 'Extract the name of the college or university from this student ID card. Return ONLY the name of the college/university, nothing else. If you cannot find one, return "UNKNOWN".',
                },
              ],
            },
          });

          const extractedText = aiResponse.text?.trim() || 'UNKNOWN';

          if (extractedText === 'UNKNOWN') {
            setError('Could not read college name from ID card. Please try a clearer photo.');
            setIsUploading(false);
            return;
          }

          // Call the verification API
          const token = useAuthStore.getState().token;
          const response = await fetch('/api/verify', {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              ...(token ? { 'Authorization': `Bearer ${token}` } : {})
            },
            body: JSON.stringify({ extractedText }),
          });

          const data = await response.json();

          if (response.ok) {
            setIsVerified(true);
            setVerified(data.user.collegeId);
            setTimeout(() => {
              navigate('/feed');
            }, 3000);
          } else {
            setError(data.error || 'Verification failed. Please try again.');
            setPreviewUrl(null);
          }
        } catch (apiError: any) {
          console.error('API Error:', apiError);
          setError('Failed to process image. ' + (apiError.message || ''));
          setPreviewUrl(null);
        } finally {
          setIsUploading(false);
        }
      };
    } catch (err) {
      setError('An error occurred during upload.');
      setIsUploading(false);
      setPreviewUrl(null);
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
      <div className="md:w-1/2 bg-[#2C3E50] relative overflow-hidden flex flex-col justify-between p-12 text-white">
        <div className="absolute top-0 right-0 w-full h-full bg-gradient-to-br from-[#6E86AB]/20 to-transparent pointer-events-none" />
        
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="relative z-10"
        >
          <h1 className="text-4xl font-serif font-bold tracking-tight">CampCart.</h1>
        </motion.div>

        <div className="relative z-10 max-w-md">
          <motion.h2 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-5xl md:text-7xl font-serif font-bold leading-tight mb-6"
          >
            Verify your <span className="italic text-[#E9D9C9]">identity</span>.
          </motion.h2>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="text-lg text-white/60 font-light leading-relaxed"
          >
            To maintain a safe and exclusive environment, we require all users to verify their student status.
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
          className="absolute bottom-1/3 right-20 w-32 h-32 bg-gradient-to-tr from-[#6E86AB] to-[#2C3E50] rounded-full opacity-40 blur-md"
        />
      </div>

      {/* Right Side - Form */}
      <div className="md:w-1/2 flex items-center justify-center p-8 md:p-20 bg-[#F5EFE6]">
        <motion.div 
          className="max-w-md w-full"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <div className="mb-10 text-center md:text-left">
            <h3 className="text-3xl font-serif font-bold text-[#2C3E50] mb-2">Student Verification</h3>
            <p className="text-[#2C3E50]/50 font-medium">
              {isVerified 
                ? "Verification complete! Redirecting to your college marketplace..." 
                : "Upload a clear photo of your student ID card to access your exclusive college marketplace."}
            </p>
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

          {previewUrl && !error && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mb-8 relative rounded-[2rem] overflow-hidden border-4 border-white shadow-2xl group"
            >
              <img src={previewUrl} alt="ID Preview" className="w-full h-56 object-cover transition-transform group-hover:scale-105 duration-700" />
              {isUploading && (
                <div className="absolute inset-0 bg-[#2C3E50]/80 backdrop-blur-md flex items-center justify-center p-6 text-center">
                  <div className="flex flex-col items-center gap-6">
                    <div className="w-12 h-12 border-4 border-[#E9D9C9]/30 border-t-[#E9D9C9] rounded-full animate-spin" />
                    <div className="h-6 overflow-hidden relative w-full">
                      <motion.div
                        animate={{ y: [0, -24, -48, -72] }}
                        transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
                        className="flex flex-col text-sm text-[#E9D9C9] font-bold tracking-widest uppercase absolute w-full"
                      >
                        <span className="h-6 flex items-center justify-center">Analyzing ID...</span>
                        <span className="h-6 flex items-center justify-center">Verifying Status...</span>
                        <span className="h-6 flex items-center justify-center">Securing Campus...</span>
                        <span className="h-6 flex items-center justify-center">Almost there...</span>
                      </motion.div>
                    </div>
                  </div>
                </div>
              )}
              {isVerified && (
                <div className="absolute inset-0 bg-green-500/40 backdrop-blur-md flex items-center justify-center">
                  <motion.div
                    initial={{ scale: 0, rotate: -20 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    className="w-20 h-20 bg-white rounded-full flex items-center justify-center text-green-500 shadow-2xl"
                  >
                    <CheckCircle className="w-10 h-10" />
                  </motion.div>
                </div>
              )}
            </motion.div>
          )}

          {!isVerified ? (
            <div className="relative">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept="image/*"
                className="hidden"
              />
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className={`w-full py-5 px-8 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all shadow-xl hover:shadow-2xl ${
                  isUploading 
                    ? 'bg-white text-[#2C3E50]/20 border border-[#E9D9C9] cursor-not-allowed' 
                    : 'bg-[#2C3E50] text-white hover:bg-[#1A252F]'
                }`}
              >
                {isUploading ? (
                  <>
                    Processing...
                  </>
                ) : (
                  <>
                    <Upload className="w-6 h-6" />
                    {previewUrl ? 'Upload Different ID' : 'Upload Student ID'}
                  </>
                )}
              </motion.button>
              {!previewUrl && (
                <p className="mt-6 text-center text-xs font-bold text-[#2C3E50]/30 uppercase tracking-widest">
                  Supported formats: JPG, PNG. Max size: 5MB.
                </p>
              )}
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="w-full py-5 px-8 rounded-2xl font-bold bg-green-50 text-green-600 border border-green-100 flex items-center justify-center gap-3 shadow-sm"
            >
              <CheckCircle className="w-6 h-6" />
              Successfully Verified
            </motion.div>
          )}

          <div className="mt-12 text-center">
            <button 
              onClick={() => navigate('/login')}
              className="text-xs font-bold text-[#2C3E50]/40 uppercase tracking-widest hover:text-[#6E86AB] transition-colors"
            >
              Back to Sign In
            </button>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
