import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCartStore, getCartTotal } from '../store/cartStore';
import { useAuthStore } from '../store/authStore';
import { motion } from 'framer-motion';
import { ArrowLeft, Trash2, ShoppingBag, CreditCard, ShieldCheck } from 'lucide-react';
import confetti from 'canvas-confetti';

export default function CartPage() {
  const { items, removeItem, clearCart } = useCartStore();
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [orderComplete, setOrderComplete] = useState(false);

  const total = getCartTotal(items);

  useEffect(() => {
    if (!user) {
      navigate('/login');
    }
  }, [user, navigate]);

  const handleCheckout = async () => {
    setIsCheckingOut(true);
    try {
      const token = useAuthStore.getState().token;
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ items }),
      });

      if (res.ok) {
        clearCart();
        setOrderComplete(true);
        confetti({
          particleCount: 150,
          spread: 100,
          origin: { y: 0.5 },
          colors: ['#10B981', '#F59E0B', '#6E86AB']
        });
      } else {
        const data = await res.json();
        alert(data.error || 'Checkout failed');
      }
    } catch (error) {
      console.error('Checkout error:', error);
      alert('An error occurred during checkout');
    } finally {
      setIsCheckingOut(false);
    }
  };

  if (orderComplete) {
    return (
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="min-h-screen bg-[#F5EFE6] flex flex-col items-center justify-center p-4 relative overflow-hidden"
      >
        {/* Dynamic Background */}
        <div className="fixed inset-0 pointer-events-none z-0">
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

        <div className="bg-white p-8 rounded-3xl shadow-xl max-w-md w-full text-center border border-[#E9D9C9] relative z-10">
          <div className="w-20 h-20 bg-green-100 text-green-500 rounded-full flex items-center justify-center mx-auto mb-6">
            <ShieldCheck className="w-10 h-10" />
          </div>
          <h2 className="text-3xl font-serif font-bold text-[#2C3E50] mb-4">Order Confirmed!</h2>
          <p className="text-[#2C3E50]/60 mb-8">
            Your items have been successfully purchased and booked. You can now chat with the sellers to arrange handovers.
          </p>
          <button 
            onClick={() => navigate('/feed')}
            className="w-full py-4 bg-[#2C3E50] text-white rounded-xl font-bold hover:bg-[#1A252F] transition-colors"
          >
            Back to Feed
          </button>
        </div>
      </motion.div>
    );
  }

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
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center gap-3">
          <button onClick={() => navigate('/feed')} className="p-2 hover:bg-[#F5EFE6] rounded-full transition-colors">
            <ArrowLeft className="w-5 h-5 text-[#2C3E50]" />
          </button>
          <h1 className="text-xl font-serif font-bold text-[#2C3E50]">Your Cart</h1>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8 relative z-10">
        {items.length === 0 ? (
          <div className="text-center py-32 bg-white rounded-[3rem] border border-dashed border-[#E9D9C9]">
            <div className="w-24 h-24 bg-[#F5EFE6] rounded-full flex items-center justify-center mx-auto mb-6">
              <ShoppingBag className="w-10 h-10 text-[#2C3E50]/20" />
            </div>
            <h3 className="text-2xl font-serif font-bold text-[#2C3E50] mb-2">Your cart is empty</h3>
            <p className="text-[#2C3E50]/40 mb-8">
              Looks like you haven't added any items to your cart yet.
            </p>
            <button 
              onClick={() => navigate('/feed')}
              className="px-8 py-3 bg-[#6E86AB] text-white rounded-xl font-bold hover:bg-[#5A7296] transition-colors"
            >
              Start Shopping
            </button>
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row gap-8">
            {/* Cart Items */}
            <div className="flex-1 space-y-4">
              {items.map((item) => (
                <div key={item.id} className="bg-white p-4 rounded-2xl border border-[#E9D9C9] flex items-center gap-4 shadow-sm">
                  <div className="w-20 h-20 bg-[#F5EFE6] rounded-xl overflow-hidden flex-shrink-0">
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <ShoppingBag className="w-8 h-8 text-[#2C3E50]/20" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold text-[#2C3E50] line-clamp-1">{item.title}</h3>
                    <p className="text-[#6E86AB] font-bold mt-1">${item.price.toFixed(2)}</p>
                  </div>
                  <button 
                    onClick={() => removeItem(item.id)}
                    className="p-3 text-red-500 hover:bg-red-50 rounded-xl transition-colors"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Order Summary */}
            <div className="w-full lg:w-80">
              <div className="bg-white p-6 rounded-3xl border border-[#E9D9C9] shadow-sm sticky top-24">
                <h3 className="text-xl font-serif font-bold text-[#2C3E50] mb-6">Order Summary</h3>
                
                <div className="space-y-3 mb-6 text-sm">
                  <div className="flex justify-between text-[#2C3E50]/70">
                    <span>Subtotal ({items.length} items)</span>
                    <span>${total.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[#2C3E50]/70">
                    <span>Campus Fee</span>
                    <span>$0.00</span>
                  </div>
                  <div className="h-px bg-[#E9D9C9] my-4" />
                  <div className="flex justify-between text-lg font-bold text-[#2C3E50]">
                    <span>Total</span>
                    <span>${total.toFixed(2)}</span>
                  </div>
                </div>

                <button 
                  onClick={handleCheckout}
                  disabled={isCheckingOut}
                  className="w-full py-4 bg-[#2C3E50] text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-[#1A252F] transition-colors shadow-md disabled:opacity-70"
                >
                  {isCheckingOut ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      <CreditCard className="w-5 h-5" />
                      Checkout
                    </>
                  )}
                </button>
                
                <p className="text-center text-xs text-[#2C3E50]/40 mt-4 flex items-center justify-center gap-1">
                  <ShieldCheck className="w-4 h-4" /> Secure Campus Transaction
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
