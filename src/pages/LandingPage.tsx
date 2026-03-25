import { motion, useScroll, useTransform } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ShoppingBag, ShieldCheck, Zap, Star } from 'lucide-react';
import { useRef } from 'react';

export default function LandingPage() {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"]
  });

  const y1 = useTransform(scrollYProgress, [0, 1], [0, 200]);
  const y2 = useTransform(scrollYProgress, [0, 1], [0, -200]);
  const opacity = useTransform(scrollYProgress, [0, 0.5], [1, 0]);

  return (
    <div ref={containerRef} className="min-h-screen bg-[#F5EFE6] text-[#2C3E50] overflow-hidden font-sans selection:bg-[#6E86AB] selection:text-white">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 px-6 py-6 flex justify-between items-center bg-[#F5EFE6]/80 backdrop-blur-md border-b border-[#E9D9C9]">
        <div className="text-2xl font-serif font-bold tracking-tighter text-[#2C3E50]">CampCart.</div>
        <div className="flex gap-4">
          <button 
            onClick={() => navigate('/login')}
            className="px-6 py-2.5 rounded-full text-sm font-medium text-[#2C3E50] hover:bg-[#E9D9C9] transition-colors"
          >
            Log In
          </button>
          <button 
            onClick={() => navigate('/register')}
            className="px-6 py-2.5 bg-[#6E86AB] text-white rounded-full text-sm font-bold hover:bg-[#5A7296] transition-colors shadow-md"
          >
            Get Started
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="relative min-h-screen flex items-center justify-center pt-20">
        {/* Abstract 3D-like Background Elements */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <motion.div 
            style={{ y: y1 }}
            animate={{ 
              rotate: [0, 10, 0],
              scale: [1, 1.05, 1]
            }}
            transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
            className="absolute top-1/4 -left-1/4 w-[800px] h-[800px] bg-gradient-to-br from-[#6E86AB]/20 to-transparent rounded-full blur-[120px]"
          />
          <motion.div 
            style={{ y: y2 }}
            animate={{ 
              rotate: [0, -10, 0],
              scale: [1, 1.1, 1]
            }}
            transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
            className="absolute bottom-1/4 -right-1/4 w-[600px] h-[600px] bg-gradient-to-tl from-[#E9D9C9]/40 to-transparent rounded-full blur-[100px]"
          />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-6 w-full grid lg:grid-cols-2 gap-12 items-center">
          <motion.div 
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-2xl"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#E9D9C9]/50 border border-[#2C3E50]/10 backdrop-blur-md mb-8">
              <span className="w-2 h-2 rounded-full bg-[#6E86AB] animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-widest text-[#2C3E50]/70">Campus Exclusive</span>
            </div>
            
            <h1 className="text-6xl sm:text-8xl font-serif font-bold leading-[0.9] tracking-tighter mb-8 title-wrapper text-[#2C3E50]">
              TRADE <br/>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#6E86AB] to-[#8FA4C7] italic">SMARTER.</span>
            </h1>
            
            <p className="text-xl sm:text-2xl text-[#2C3E50]/60 font-light leading-relaxed mb-10 max-w-xl">
              The premium marketplace designed exclusively for students. Buy, sell, and discover items within your verified college community.
            </p>

            <div className="flex flex-col sm:flex-row gap-4">
              <button 
                onClick={() => navigate('/register')}
                className="group relative px-8 py-4 bg-[#2C3E50] text-white rounded-full text-lg font-bold overflow-hidden flex items-center justify-center gap-2 shadow-lg"
              >
                <div className="absolute inset-0 w-full h-full bg-[#6E86AB] translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out" />
                <span className="relative z-10 transition-colors duration-300">Start Trading Now</span>
                <ArrowRight className="relative z-10 w-5 h-5 transition-colors duration-300 group-hover:translate-x-1" />
              </button>
              <button 
                onClick={() => navigate('/login')}
                className="px-8 py-4 rounded-full text-lg font-medium border border-[#2C3E50]/20 text-[#2C3E50] hover:bg-[#E9D9C9] transition-colors flex items-center justify-center"
              >
                I already have an account
              </button>
            </div>
          </motion.div>

          {/* 3D/Glassmorphic Floating Cards Composition */}
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative h-[600px] hidden lg:block perspective-1000"
          >
            {/* Main Card */}
            <motion.div 
              animate={{ y: [-10, 10, -10], rotateY: [-5, 5, -5] }}
              transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 aspect-[3/4] bg-white/70 backdrop-blur-2xl border border-[#E9D9C9] rounded-3xl p-6 shadow-2xl transform-style-3d"
            >
              <div className="w-full h-48 bg-gradient-to-br from-[#E9D9C9] to-[#F5EFE6] rounded-2xl mb-6 relative overflow-hidden">
                <div className="absolute inset-0 bg-black/5 mix-blend-overlay" />
                <img src="https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&q=80&w=800" alt="Product" className="w-full h-full object-cover opacity-90 mix-blend-luminosity" />
              </div>
              <div className="space-y-4">
                <div className="h-6 w-2/3 bg-[#2C3E50]/20 rounded-md" />
                <div className="h-4 w-1/3 bg-[#2C3E50]/10 rounded-md" />
                <div className="pt-4 flex justify-between items-center border-t border-[#2C3E50]/10">
                  <div className="h-8 w-20 bg-[#2C3E50]/20 rounded-full" />
                  <div className="h-8 w-8 bg-[#6E86AB] rounded-full" />
                </div>
              </div>
            </motion.div>

            {/* Floating Elements */}
            <motion.div 
              animate={{ y: [10, -10, 10], rotateZ: [0, 5, 0] }}
              transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 1 }}
              className="absolute top-20 right-10 bg-white/80 backdrop-blur-xl border border-[#E9D9C9] p-4 rounded-2xl flex items-center gap-4 shadow-xl"
            >
              <div className="w-12 h-12 bg-[#6E86AB] rounded-full flex items-center justify-center text-white">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#2C3E50]">Verified</p>
                <p className="text-xs text-[#2C3E50]/60">Campus ID</p>
              </div>
            </motion.div>

            <motion.div 
              animate={{ y: [-15, 15, -15], rotateZ: [0, -5, 0] }}
              transition={{ duration: 7, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
              className="absolute bottom-32 left-0 bg-white/80 backdrop-blur-xl border border-[#E9D9C9] p-4 rounded-2xl flex items-center gap-4 shadow-xl"
            >
              <div className="w-12 h-12 bg-[#2C3E50] rounded-full flex items-center justify-center text-white">
                <Zap className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#2C3E50]">Instant</p>
                <p className="text-xs text-[#2C3E50]/60">QR Checkout</p>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </main>

      {/* Features Section */}
      <section className="py-32 relative z-10 bg-[#E9D9C9]">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                icon: <ShieldCheck className="w-8 h-8" />,
                title: "100% Verified",
                desc: "Every user is verified with their official college email. No outsiders, no scams."
              },
              {
                icon: <Zap className="w-8 h-8" />,
                title: "Lightning Fast",
                desc: "Real-time chat, instant notifications, and seamless QR code handoffs."
              },
              {
                icon: <Star className="w-8 h-8" />,
                title: "Community Rated",
                desc: "Build your reputation. Rate buyers and sellers to keep the community trustworthy."
              }
            ].map((feature, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.2 }}
                className="p-8 rounded-3xl bg-white/50 border border-white/40 hover:bg-white/80 transition-colors group shadow-sm hover:shadow-md"
              >
                <div className="w-16 h-16 rounded-2xl bg-[#6E86AB]/10 flex items-center justify-center text-[#6E86AB] mb-6 group-hover:scale-110 transition-transform">
                  {feature.icon}
                </div>
                <h3 className="text-2xl font-serif font-bold mb-4 text-[#2C3E50]">{feature.title}</h3>
                <p className="text-[#2C3E50]/70 leading-relaxed">{feature.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer CTA */}
      <section className="py-32 relative z-10 overflow-hidden bg-[#F5EFE6]">
        <div className="absolute inset-0 bg-gradient-to-b from-[#E9D9C9] to-[#F5EFE6]" />
        <div className="max-w-4xl mx-auto px-6 text-center relative z-10">
          <h2 className="text-5xl md:text-7xl font-serif font-bold mb-8 text-[#2C3E50]">Ready to upgrade your campus life?</h2>
          <button 
            onClick={() => navigate('/register')}
            className="px-10 py-5 bg-[#6E86AB] text-white rounded-full text-xl font-bold hover:scale-105 transition-transform shadow-lg"
          >
            Join CampCart Today
          </button>
        </div>
      </section>
    </div>
  );
}
