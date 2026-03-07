import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Logo } from './Logo';

export const SplashScreen: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    // Stage 1: Initial (Outline starts drawing)
    const timer1 = setTimeout(() => setStage(1), 100);
    
    // Stage 2: Fill transition (Matches new animation speed approx 3.5s)
    const timer2 = setTimeout(() => setStage(2), 3200); 
    
    // Stage 3: Complete
    const timer3 = setTimeout(() => {
      onComplete();
    }, 5000);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
    };
  }, [onComplete]);

  return (
    <motion.div
      className="fixed inset-0 z-[100] bg-viren-50 flex items-center justify-center overflow-hidden"
      exit={{ opacity: 0, transition: { duration: 0.8 } }}
    >
      <motion.div
        className="absolute inset-0 bg-gradient-radial from-viren-200 to-transparent opacity-0"
        animate={stage >= 2 ? { opacity: 0.3, scale: [0.8, 1.1, 1] } : {}}
        transition={{ duration: 1.5, ease: "easeInOut" }}
      />

      <div className="relative z-10 flex flex-col items-center">
        {/* Increased Size: w-80/h-80 on mobile, w-[500px]/h-[500px] on desktop */}
        <div className="w-80 h-80 md:w-[32rem] md:h-[32rem] relative text-viren-950">
           <Logo 
             className="w-full h-full drop-shadow-2xl" 
             variant={stage >= 2 ? 'filled' : 'outline'}
             animated={true}
           />
        </div>
        
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={stage >= 2 ? { opacity: 1, y: 0 } : {}}
          transition={{ delay: 0.2 }}
          className="mt-12 text-center"
        >
          <h1 className="text-5xl md:text-7xl font-serif font-bold text-viren-950 tracking-widest drop-shadow-md">SVAR</h1>
          <div className="h-2 w-0 bg-viren-600 mx-auto mt-6 rounded-full" 
               style={{ width: stage >= 2 ? '60%' : '0%', transition: 'width 1s ease-out' }}
          ></div>
          <p className="text-viren-800 text-sm md:text-base tracking-[0.4em] mt-6 uppercase font-bold">
            Shri Vishwakarma Arvachin Rasotsav
          </p>
        </motion.div>
      </div>
    </motion.div>
  );
};