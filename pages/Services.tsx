import React from 'react';
import { motion } from 'framer-motion';
import { Utensils, Wifi, Car, Shield } from 'lucide-react';

const Services: React.FC = () => {
  const services = [
    {
      icon: <Utensils size={32} />,
      title: "Premium Food Court",
      desc: "Experience gourmet vegetarian delicacies at our exclusive food court designed for comfort and hygiene."
    },
    {
      icon: <Wifi size={32} />,
      title: "High-Speed WiFi",
      desc: "Stay connected and share your moments instantly with our dedicated event-wide WiFi network."
    },
    {
      icon: <Car size={32} />,
      title: "Valet & Organized Parking",
      desc: "Hassle-free parking management for over 2000 vehicles with dedicated zones for 2-wheelers and 4-wheelers."
    },
    {
      icon: <Shield size={32} />,
      title: "High Security",
      desc: "Your safety is our priority. Full CCTV surveillance and professional security personnel throughout the venue."
    }
  ];

  return (
    <div className="py-20 px-4 max-w-7xl mx-auto bg-viren-50">
      <div className="text-center mb-16">
        <h1 className="text-4xl md:text-5xl font-serif font-bold text-viren-950 mb-4">Event Services</h1>
        <p className="text-viren-600 max-w-2xl mx-auto">We go the extra mile to ensure your experience at SVAR 2026 is nothing short of exceptional.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {services.map((s, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            className="flex gap-6 p-6 bg-white border border-viren-200 hover:border-viren-red hover:shadow-lg transition-all rounded-lg"
          >
            <div className="flex-shrink-0 w-16 h-16 bg-viren-redbg flex items-center justify-center text-viren-red border border-viren-200 rounded-lg">
              {s.icon}
            </div>
            <div>
              <h3 className="text-xl font-semibold text-viren-950 mb-2 font-serif">{s.title}</h3>
              <p className="text-viren-600 leading-relaxed">{s.desc}</p>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default Services;