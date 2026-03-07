import React, { useEffect, useState, useRef } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Logo } from '../components/Logo';
import { motion } from 'framer-motion';
import { CheckCircle, Clock, AlertTriangle, LogOut, Loader2, Download, Ticket, MapPin, Calendar, Hash } from 'lucide-react';
import { mockDb } from '../services/mockDb';
import { User as UserType, Booking as BookingType } from '../types';
import { useNavigate } from 'react-router-dom';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

// Base64 SVG of SVAR Logo (Maroon Background, White Text) for QR Code Center
const SVAR_QR_LOGO = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAiIGhlaWdodD0iMTAwIiB2aWV3Qm94PSIwIDAgMTAwIDEwMCI+PHJlY3Qgd2lkdGg9IjEwMCIgaGVpZ2h0PSIxMDAiIHJ4PSIxNSIgZmlsbD0iIzczMTUxNSIvPjx0ZXh0IHg9IjUwIiB5PSI2NSIgZm9udC1mYW1pbHk9InNlcmlmIiBmb250LXdlaWdodD0iYm9sZCIgZm9udC1zaXplPSIzNSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZmlsbD0iI2ZmZmZmZiI+U1ZBUjwvdGV4dD48L3N2Zz4=";

const Profile: React.FC = () => {
  const [user, setUser] = useState<UserType | null>(null);
  const [booking, setBooking] = useState<BookingType | null>(null);
  const [loading, setLoading] = useState(true);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const navigate = useNavigate();
  
  const printPassRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchUser = async () => {
      const userId = localStorage.getItem('svar_user_id');
      if (userId) {
        const foundUser = await mockDb.getUserById(userId);
        if (foundUser) {
            setUser(foundUser);
            const allBookings = await mockDb.getBookings();
            const foundBooking = allBookings.find(b => b.userId === foundUser.id);
            setBooking(foundBooking || null);
        }
      }
      setLoading(false);
    };
    fetchUser();
  }, []);

  const handleLogout = () => {
      localStorage.removeItem('svar_user_id');
      navigate('/');
  };

  const downloadPDF = async () => {
    if (!printPassRef.current) return;
    setIsGeneratingPdf(true);
    
    try {
        await new Promise(resolve => setTimeout(resolve, 500));

        const element = printPassRef.current;
        const canvas = await html2canvas(element, {
            scale: 2, // Reduced from 3 to 2 to prevent memory crash
            useCORS: true,
            backgroundColor: '#ffffff',
            logging: false,
            windowWidth: element.scrollWidth,
            windowHeight: element.scrollHeight
        });

        // Use JPEG 0.8 to optimize file size
        const imgData = canvas.toDataURL('image/jpeg', 0.8);
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pdfWidth = pdf.internal.pageSize.getWidth();
        
        const ticketWidthOnPdf = 100;
        const scaleFactor = ticketWidthOnPdf / canvas.width;
        const ticketHeightOnPdf = canvas.height * scaleFactor;
        
        const xOffset = (pdfWidth - ticketWidthOnPdf) / 2;
        const yOffset = 20;

        pdf.addImage(imgData, 'JPEG', xOffset, yOffset, ticketWidthOnPdf, ticketHeightOnPdf);
        pdf.save(`SVAR_PASS_${user?.id || 'DIGITAL'}.pdf`);
    } catch (error) {
        console.error("PDF Generation Failed", error);
        alert("Failed to generate PDF. Please take a screenshot of your pass instead.");
    } finally {
        setIsGeneratingPdf(false);
    }
  };

  if (loading) {
      return (
          <div className="min-h-screen flex items-center justify-center bg-viren-50">
              <Loader2 className="animate-spin text-viren-950" size={48} />
          </div>
      );
  }

  if (!user) {
      return (
          <div className="min-h-screen flex flex-col items-center justify-center bg-viren-50 p-4 text-center">
              <AlertTriangle className="text-red-500 mb-4" size={48} />
              <h2 className="text-2xl font-bold text-viren-950">User Not Found</h2>
              <p className="text-viren-600 mb-8">Please login again to view your pass.</p>
              <button onClick={() => navigate('/login')} className="btn-viren-filled">Go to Login</button>
          </div>
      );
  }

  return (
    <div className="min-h-screen bg-viren-50 py-8 px-2 md:px-4">
        <div className="max-w-xl mx-auto">
            {/* Action Bar */}
            <div className="flex justify-between items-center mb-6 px-2">
                <button onClick={() => navigate('/')} className="text-viren-600 hover:text-viren-950 font-bold text-sm">
                    &larr; Back to Home
                </button>
                <button onClick={handleLogout} className="flex items-center gap-2 text-red-600 hover:text-red-800 font-bold text-sm">
                    <LogOut size={16} /> Logout
                </button>
            </div>

            {/* 
               DIGITAL PASS CONTAINER 
            */}
            <div className="flex justify-center w-full">
                <div 
                    ref={printPassRef}
                    className="w-full max-w-[360px] bg-white rounded-3xl shadow-2xl overflow-hidden border border-viren-200 relative"
                    style={{ transform: 'translateZ(0)' }} 
                >
                    {/* Header Design */}
                    <div className="bg-viren-950 p-6 pt-8 text-center relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-full h-full opacity-10 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]"></div>
                        
                        <div className="absolute top-[-20px] left-[-20px] w-20 h-20 bg-white/5 rounded-full blur-xl"></div>
                        <div className="absolute top-[10px] right-[-20px] w-32 h-32 bg-viren-red/20 rounded-full blur-2xl"></div>

                        <div className="w-14 h-14 mx-auto mb-3 text-white relative z-10">
                            <Logo variant="filled" className="w-full h-full text-white" />
                        </div>
                        <h1 className="text-xl font-serif font-bold text-white tracking-[0.2em] relative z-10">SVAR 2026</h1>
                        <p className="text-viren-200 text-[10px] uppercase tracking-widest font-medium mt-1 relative z-10">Official Entry Pass</p>
                    </div>

                    {/* STATUS STRIP */}
                    {booking && (
                        <div className={`py-1.5 flex justify-center items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest ${booking.status === 'CONFIRMED' ? 'bg-green-600 text-white' : 'bg-yellow-500 text-viren-950'}`}>
                            {booking.status === 'CONFIRMED' ? <CheckCircle size={12}/> : <Clock size={12}/>}
                            {booking.status === 'CONFIRMED' ? 'Confirmed Entry' : 'Verification Pending'}
                        </div>
                    )}

                    {/* Cutout Effect (Top) */}
                    <div className="relative h-4 bg-viren-50 flex justify-between items-center -mt-[1px]">
                         <div className="w-6 h-6 rounded-full bg-viren-50 -ml-3"></div>
                         <div className="flex-1 border-t-2 border-dashed border-viren-300 mx-2"></div>
                         <div className="w-6 h-6 rounded-full bg-viren-50 -mr-3"></div>
                    </div>

                    {/* Profile Section */}
                    <div className="bg-white px-6 pb-2 pt-4 flex flex-col items-center relative z-20">
                         <div className="w-32 h-32 rounded-full border-[6px] border-viren-50 shadow-lg overflow-hidden mb-4">
                             <img 
                                src={user.profilePhotoUrl || user.selfieUrl} 
                                alt="Profile" 
                                className="w-full h-full object-cover"
                                crossOrigin="anonymous" 
                             />
                         </div>
                         <h2 className="text-xl font-bold text-viren-950 text-center uppercase leading-tight line-clamp-1 px-2">{user.fullName}</h2>
                         
                         {/* Booking ID Highlight */}
                         {booking && (
                             <div className="mt-3 bg-viren-50 border border-viren-200 rounded-lg px-4 py-2 flex flex-col items-center">
                                 <p className="text-[10px] uppercase text-viren-500 font-bold tracking-wider">Booking ID</p>
                                 <p className="text-2xl font-mono font-bold text-viren-950 tracking-wide">{booking.id.split('-').pop()}</p>
                             </div>
                         )}
                    </div>

                    {/* Pass Details Grid */}
                    {booking ? (
                        <div className="px-5 pb-2 pt-2">
                            {/* EVENT DATE HIGHLIGHT */}
                            <div className="mb-3 flex items-center justify-center gap-2 text-viren-800 bg-viren-50 p-2 rounded border border-viren-100">
                                <Calendar size={14} className="text-viren-red" />
                                <span className="text-xs font-bold uppercase">Oct 15 - Oct 24, 2026</span>
                            </div>

                            <div className="grid grid-cols-2 gap-3 bg-white border-t border-b border-viren-100 py-3">
                                <div className="text-center border-r border-viren-100">
                                    <p className="text-[10px] uppercase text-viren-400 font-bold tracking-wider">Pass Type</p>
                                    <p className="text-sm font-bold text-viren-950 mt-1">{booking.ticketType}</p>
                                </div>
                                <div className="text-center">
                                    <p className="text-[10px] uppercase text-viren-400 font-bold tracking-wider">Parking</p>
                                    <p className="text-sm font-bold text-viren-950 mt-1">{booking.parkingType === 'NONE' ? 'NO' : booking.parkingType.split('_')[0]}</p>
                                </div>
                            </div>

                            <div className="mt-4 flex items-start gap-3 p-3 bg-viren-50 rounded-lg border border-viren-100">
                                <div className="bg-white p-1.5 rounded-full shadow-sm text-viren-red shrink-0 mt-0.5">
                                    <MapPin size={16} />
                                </div>
                                <div>
                                    <p className="text-[10px] uppercase text-viren-500 font-bold">Venue Location</p>
                                    <p className="text-xs font-bold text-viren-900 leading-snug mt-0.5">PD Malaviya College Ground, Gondal Rd, Rajkot</p>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="px-6 pb-6 text-center">
                            <div className="p-4 bg-red-50 border border-red-100 rounded-lg text-red-600 text-sm">
                                <AlertTriangle className="mx-auto mb-2" />
                                No Active Booking Found
                            </div>
                        </div>
                    )}

                    {/* Cutout Effect (Bottom) */}
                    <div className="relative h-4 bg-white flex justify-between items-center -mb-[1px] mt-2">
                         <div className="w-6 h-6 rounded-full bg-viren-50 -ml-3"></div>
                         <div className="flex-1 border-t-2 border-dashed border-viren-200 mx-2"></div>
                         <div className="w-6 h-6 rounded-full bg-viren-50 -mr-3"></div>
                    </div>

                    {/* QR Code Section */}
                    {booking && (
                         <div className="bg-white px-6 pb-8 pt-6 flex flex-col items-center justify-center">
                             <div className="bg-white p-2 border-2 border-viren-950 rounded-xl shadow-sm">
                                 <QRCodeCanvas 
                                    value={JSON.stringify({ passId: booking.id, uid: user.id })}
                                    size={160}
                                    level="M"
                                    fgColor="#20324C"
                                    imageSettings={{
                                        src: SVAR_QR_LOGO,
                                        height: 34,
                                        width: 34,
                                        excavate: true,
                                    }}
                                 />
                             </div>
                             <p className="text-[10px] text-viren-400 mt-4 font-mono text-center tracking-wide leading-relaxed">
                                 SCAN AT ENTRY • GATE 1
                                 <br/><span className="text-[9px] opacity-70">NON-TRANSFERABLE • GOVERNMENT ID REQUIRED</span>
                             </p>
                         </div>
                    )}
                    
                    {/* Bottom Color Strip */}
                    <div className="h-3 bg-gradient-to-r from-viren-950 via-viren-900 to-viren-800 w-full"></div>
                </div>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-center w-full mt-6">
                 <div className="w-full max-w-[360px] flex flex-col gap-3">
                    {booking ? (
                        <>
                            <button 
                                onClick={downloadPDF}
                                disabled={isGeneratingPdf}
                                className="btn-viren-filled w-full py-3.5 shadow-xl flex items-center justify-center gap-2 rounded-lg"
                            >
                                {isGeneratingPdf ? <Loader2 className="animate-spin" size={20} /> : <Download size={20} />}
                                Download Pass as PDF
                            </button>
                            <p className="text-center text-[10px] text-viren-500 uppercase tracking-wide">
                                Save to phone gallery or print for entry
                            </p>
                        </>
                    ) : (
                        <button onClick={() => navigate('/booking')} className="btn-viren-filled w-full py-4 shadow-xl flex items-center justify-center gap-2">
                             <Ticket size={20} /> Book a Pass Now
                        </button>
                    )}
                 </div>
            </div>
        </div>
    </div>
  );
};

export default Profile;