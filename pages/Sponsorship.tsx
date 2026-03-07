import React from 'react';
import { motion } from 'framer-motion';
import { Logo } from '../components/Logo';

const Sponsorship: React.FC = () => {
  const tiers = [
    { name: "Royal Title Sponsor", price: "₹5,00,000", color: "from-viren-950 to-viren-red", benefits: ["Main Stage Branding", "VIP Seating (10)", "Digital Ad Slot", "Social Media Shoutout"] },
    { name: "Platinum Partner", price: "₹2,50,000", color: "from-viren-red to-viren-800", benefits: ["Gate Branding", "VIP Seating (5)", "Logo on Tickets", "Website Feature"] },
    { name: "Gold Associate", price: "₹1,00,000", color: "from-viren-800 to-viren-600", benefits: ["Food Court Branding", "VIP Seating (2)", "Banner Ad"] },
  ];

  return (
    <div className="py-20 px-4 max-w-7xl mx-auto bg-viren-50">
      <div className="text-center mb-16">
        <div className="w-16 h-16 mx-auto mb-6 text-viren-950">
            <Logo className="w-full h-full" />
        </div>
        <h1 className="text-4xl md:text-5xl font-serif font-bold text-viren-950 mb-4">Sponsorship Opportunities</h1>
        <p className="text-viren-600 max-w-2xl mx-auto">
          Partner with SVAR 2026 and showcase your brand to a community of over 50,000 individuals. 
          Experience brand visibility like never before.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {tiers.map((tier, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.2 }}
            className="relative bg-white border border-viren-200 p-8 overflow-hidden group hover:border-viren-red transition-all shadow-sm hover:shadow-lg rounded-lg"
          >
            <div className={`absolute top-0 left-0 w-full h-2 bg-gradient-to-r ${tier.color}`}></div>
            <h3 className="text-2xl font-bold text-viren-950 mb-2 font-serif">{tier.name}</h3>
            <p className={`text-xl font-bold bg-gradient-to-r ${tier.color} bg-clip-text text-transparent mb-6`}>{tier.price}</p>
            
            <ul className="space-y-3 mb-8">
              {tier.benefits.map((b, i) => (
                <li key={i} className="flex items-center text-viren-800 text-sm">
                  <span className="w-2 h-2 bg-viren-red mr-2 rounded-full"></span>
                  {b}
                </li>
              ))}
            </ul>

            <a 
                href={`mailto:sponsor@svar2026.com?subject=Inquiry for ${tier.name}`}
                className="btn-viren w-full py-3 hover:bg-viren-red hover:text-white hover:border-viren-red text-center block"
            >
              Inquire Now
            </a>
          </motion.div>
        ))}
      </div>

      <div className="mt-20 text-center bg-white p-10 border border-viren-200 shadow-sm rounded-lg">
        <h2 className="text-2xl font-bold text-viren-950 mb-4 font-serif">Why Sponsor SVAR?</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mt-8">
            <div>
                <div className="text-3xl font-bold text-viren-red mb-1">100k+</div>
                <div className="text-viren-600 text-xs uppercase">Footfall</div>
            </div>
            <div>
                <div className="text-3xl font-bold text-viren-red mb-1">50k+</div>
                <div className="text-viren-600 text-xs uppercase">Digital Reach</div>
            </div>
            <div>
                <div className="text-3xl font-bold text-viren-red mb-1">9 Days</div>
                <div className="text-viren-600 text-xs uppercase">Of Celebration</div>
            </div>
            <div>
                <div className="text-3xl font-bold text-viren-red mb-1">Elite</div>
                <div className="text-viren-600 text-xs uppercase">Audience Profile</div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default Sponsorship;