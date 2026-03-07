import React, { useState, useEffect, useRef, useCallback } from 'react';
import { MASTER_KEY, User, Booking, SystemSettings, DEFAULT_PRICES, AuditLog } from '../types';
import { mockDb } from '../services/mockDb';
import { CheckCircle, XCircle, Lock, Shield, IndianRupee, Users, Ticket, AlertTriangle, Mic, Volume2, Car, Ban, Radio, Phone, FileText, ExternalLink, TrendingUp, Clock, Settings, Save, Calendar, ToggleRight, ToggleLeft, Search, Download, Loader2, RefreshCw, Filter, FileDown, ScanLine, History, Camera, Eye, MoreVertical, Wifi, CreditCard } from 'lucide-react';
import { Logo } from '../components/Logo';
import { QRCodeCanvas } from 'qrcode.react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import Webcam from 'react-webcam';
import jsQR from 'jsqr';

const Admin: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  
  // Real-time user simulation
  const [activeUsers, setActiveUsers] = useState(Math.floor(Math.random() * (150 - 80 + 1)) + 80);
  
  // Tabs
  const [activeTab, setActiveTab] = useState<'dashboard' | 'registrations' | 'scanner' | 'audit'>('dashboard');
  
  // Registration Management
  const [passSearch, setPassSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [generatingPassId, setGeneratingPassId] = useState<string | null>(null);
  const [selectedPassUser, setSelectedPassUser] = useState<{user: User, booking: Booking} | null>(null);
  const [viewUser, setViewUser] = useState<User | null>(null);
  const adminPassRef = useRef<HTMLDivElement>(null); 

  // Smart Analytics
  const [analytics, setAnalytics] = useState<{predictedFootfall: number, peakTime: string} | null>(null);
  
  // Announcement State
  const [announcement, setAnnouncement] = useState('');
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const speechRef = useRef<SpeechSynthesisUtterance | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  // Edit Settings State
  const [editPrices, setEditPrices] = useState(DEFAULT_PRICES);
  const [editRegistrationOpen, setEditRegistrationOpen] = useState(true);
  const [editStartDate, setEditStartDate] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  // Scanner State
  const webcamRef = useRef<Webcam>(null);
  const scannerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [scannedResult, setScannedResult] = useState<{id: string, valid: boolean, user?: User, booking?: Booking} | null>(null);
  const [isScanning, setIsScanning] = useState(true);

  // Load Voices & Cleanup
  useEffect(() => {
    // Feature detection for SpeechSynthesis
    if (!('speechSynthesis' in window)) return;
    
    const loadVoices = () => {
        const available = window.speechSynthesis.getVoices();
        setVoices(available);
    };
    loadVoices();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
        window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    
    return () => {
        window.speechSynthesis.cancel();
    };
  }, []);

  // Simulate Real-time Users
  useEffect(() => {
    if (!isAuthenticated) return;
    
    const interval = setInterval(() => {
      // Simulate fluctuation based on "network activity"
      setActiveUsers(prev => {
        const change = Math.floor(Math.random() * 7) - 3; // -3 to +3
        const newValue = prev + change;
        return Math.max(45, Math.min(300, newValue)); // Keep between reasonable bounds
      });
    }, 4000);

    return () => clearInterval(interval);
  }, [isAuthenticated]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (keyInput === MASTER_KEY) {
      setIsAuthenticated(true);
      fetchData();
      mockDb.logAction("LOGIN", "Admin logged in");
    } else {
      alert("Invalid Master Key");
    }
  };

  const fetchData = async () => {
    const [u, b, s, a, logs] = await Promise.all([
        mockDb.getUsers(), 
        mockDb.getBookings(), 
        mockDb.getSettings(),
        mockDb.getSmartAnalytics(),
        mockDb.getAuditLogs()
    ]);
    setUsers(u);
    setBookings(b);
    setSettings(s);
    setAnalytics(a);
    setAuditLogs(logs);

    if (s) {
        setEditPrices(s.prices);
        setEditRegistrationOpen(s.registrationOpen);
        setEditStartDate(s.eventStartDate);
        setEditEndDate(s.eventEndDate);
    }
  };

  // Audio Feedback for Scanner
  const playScanSound = (success: boolean) => {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    if (success) {
        // Success: High pitch beep sequence
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1200, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
    } else {
        // Failure: Low pitch buzz
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(100, ctx.currentTime + 0.3);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
    }
  };

  // Optimized Scanner Loop
  useEffect(() => {
    if (activeTab !== 'scanner' || !isScanning) return;
    
    // Reuse canvas or create once
    if (!scannerCanvasRef.current) {
        scannerCanvasRef.current = document.createElement("canvas");
    }

    const interval = setInterval(() => {
        if (!isScanning) {
            clearInterval(interval);
            return;
        }

        if (webcamRef.current && webcamRef.current.video && scannerCanvasRef.current) {
            const video = webcamRef.current.video;
            // Strict check to ensure video is ready
            if (video.readyState === 4) {
                const canvas = scannerCanvasRef.current;
                
                // Only resize if dimensions changed to avoid memory thrashing
                if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
                    canvas.width = video.videoWidth;
                    canvas.height = video.videoHeight;
                }
                
                const ctx = canvas.getContext("2d", { willReadFrequently: true });
                if (ctx) {
                    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                    
                    try {
                        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                        const code = jsQR(imageData.data, imageData.width, imageData.height);
                        
                        if (code) {
                            handleScan(code.data);
                        }
                    } catch (e) {
                        // Ignore sporadic frame read errors
                    }
                }
            }
        }
    }, 500); 
    
    return () => clearInterval(interval);
  }, [activeTab, isScanning, bookings, users]);

  const handleScan = (data: string) => {
      if (!data) return;

      try {
          let bookingId: string | null = null;
          
          // Robust parsing: Try JSON first, fallback to string if it looks like an ID
          try {
              const parsed = JSON.parse(data);
              bookingId = parsed.passId || parsed.id;
          } catch (e) {
              // Not JSON, check if it matches ID pattern
              if (data.includes('SVAR-PASS-')) {
                  bookingId = data;
              }
          }
          
          if (bookingId) {
              const booking = bookings.find(b => b.id === bookingId);
              
              if (booking) {
                  const user = users.find(u => u.id === booking.userId);
                  
                  if (user) {
                      // Perform strict validation
                      const isValid = booking.status === 'CONFIRMED' && user.verified;
                      
                      setScannedResult({
                          id: bookingId,
                          valid: isValid,
                          user,
                          booking
                      });
                      setIsScanning(false);
                      playScanSound(isValid);
                      
                      let logMsg = `Scanned ${bookingId} - ${isValid ? 'APPROVED' : 'DENIED'}`;
                      if (!isValid) {
                          if (booking.status !== 'CONFIRMED') logMsg += ` (Status: ${booking.status})`;
                          if (!user.verified) logMsg += ` (User Not Verified)`;
                      }
                      mockDb.logAction("SCAN_ENTRY", logMsg);
                  } else {
                      // Booking exists but User missing (Data Integrity Issue)
                      setScannedResult({ id: bookingId, valid: false });
                      setIsScanning(false);
                      playScanSound(false);
                      mockDb.logAction("SCAN_ENTRY", `Scanned ${bookingId}: DENIED (User Data Missing)`);
                  }
              } else {
                   // Booking ID not found in system
                   setScannedResult({ id: bookingId, valid: false });
                   setIsScanning(false);
                   playScanSound(false);
                   mockDb.logAction("SCAN_ENTRY", `Scanned ${bookingId}: DENIED (Invalid Pass ID)`);
              }
          }
      } catch (e) {
          console.error("Scanner Error", e);
      }
  };

  const resetScanner = () => {
      setScannedResult(null);
      setIsScanning(true);
  };

  const saveSystemSettings = async () => {
      if (!settings) return;
      setIsSavingSettings(true);
      
      const changes: string[] = [];
      if (editRegistrationOpen !== settings.registrationOpen) changes.push(`Registration: ${editRegistrationOpen ? 'OPEN' : 'CLOSED'}`);
      if (editStartDate !== settings.eventStartDate) changes.push(`Start Date: ${editStartDate}`);
      if (editEndDate !== settings.eventEndDate) changes.push(`End Date: ${editEndDate}`);
      
      // Price changes
      if (editPrices.MALE_PASS !== settings.prices.MALE_PASS) changes.push(`Male Pass: ${settings.prices.MALE_PASS}->${editPrices.MALE_PASS}`);
      if (editPrices.FEMALE_PASS !== settings.prices.FEMALE_PASS) changes.push(`Female Pass: ${settings.prices.FEMALE_PASS}->${editPrices.FEMALE_PASS}`);
      if (editPrices.TWO_WHEELER !== settings.prices.TWO_WHEELER) changes.push(`2W Parking: ${settings.prices.TWO_WHEELER}->${editPrices.TWO_WHEELER}`);
      if (editPrices.FOUR_WHEELER !== settings.prices.FOUR_WHEELER) changes.push(`4W Parking: ${settings.prices.FOUR_WHEELER}->${editPrices.FOUR_WHEELER}`);

      await mockDb.updateSettings({
          prices: editPrices,
          registrationOpen: editRegistrationOpen,
          eventStartDate: editStartDate,
          eventEndDate: editEndDate
      });
      
      if (changes.length > 0) {
          await mockDb.logAction("SETTINGS_UPDATE", `Updated: ${changes.join(', ')}`);
      }

      setIsSavingSettings(false);
      alert("Event Settings Updated Successfully");
      fetchData();
  };

  const speakText = (text: string) => {
    if (!('speechSynthesis' in window)) {
        return;
    }
    window.speechSynthesis.cancel(); 
    const utterance = new SpeechSynthesisUtterance(text);
    const preferredVoice = voices.find(v => v.name.includes('Google US English')) || voices.find(v => v.lang === 'en-US');
    if (preferredVoice) utterance.voice = preferredVoice;
    speechRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  const handleBroadcast = async () => {
      if (!announcement) return;
      speakText(announcement);
      setIsBroadcasting(true);
      await mockDb.updateSettings({
          lastAnnouncement: announcement,
          lastAnnouncementTime: new Date().toISOString()
      });
      fetchData();
      mockDb.logAction("BROADCAST", `Announcement: ${announcement}`);
      setTimeout(() => {
          setIsBroadcasting(false);
          setAnnouncement('');
      }, 5000);
  };

  const toggleParking = async () => {
      if (!settings) return;
      const newStatus = !settings.parkingFull;
      const msg = newStatus 
        ? "Attention please. Parking is now Full. Please use alternative parking areas." 
        : "Attention please. Parking is now Open for all vehicles.";
      speakText(msg);
      await mockDb.updateSettings({ parkingFull: newStatus });
      fetchData();
      mockDb.logAction("PARKING_TOGGLE", `Parking set to ${newStatus ? 'FULL' : 'OPEN'}`);
  };

  const toggleUserVerification = async (userId: string, currentStatus: boolean) => {
      if(window.confirm(`Are you sure you want to ${currentStatus ? 'revoke' : 'grant'} verification for this user?`)) {
          await mockDb.updateUserVerification(userId, !currentStatus);
          await fetchData();
      }
  };

  const getBookingForUser = (userId: string) => bookings.find(b => b.userId === userId);

  const totalRevenue = bookings.filter(b => b.status === 'CONFIRMED').reduce((acc, curr) => acc + curr.totalAmount, 0);
  const verifiedUsers = users.filter(u => u.verified).length;
  const pendingUsers = users.filter(u => !u.verified).length;

  const handleExportCSV = () => {
      const headers = ['User ID', 'Full Name', 'Phone', 'Aadhaar', 'Verified', 'Created At', 'Booking ID', 'Status', 'Ticket Type', 'Parking', 'Amount', 'Payment ID'];
      const rows = filteredUsers.map(user => {
          const booking = getBookingForUser(user.id);
          return [
              user.id, `"${user.fullName}"`, user.phone, `'${user.aadhaar}`, user.verified ? 'Yes' : 'No',
              user.createdAt, booking?.id || 'N/A', booking?.status || 'NO_BOOKING', booking?.ticketType || '-',
              booking?.parkingType || '-', booking ? booking.totalAmount : 0, booking?.paymentId || '-'
          ].join(',');
      });
      const csvContent = [headers.join(','), ...rows].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `SVAR_Registrations_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      mockDb.logAction("EXPORT_CSV", "Downloaded registration CSV");
  };

  const filteredUsers = users.filter(u => {
    const searchLower = passSearch.toLowerCase();
    const cleanSearch = passSearch.replace(/\s/g, ''); 
    const matchesSearch = 
        u.fullName.toLowerCase().includes(searchLower) || 
        u.id.toLowerCase().includes(searchLower) ||
        u.phone.includes(searchLower) ||
        u.aadhaar.includes(cleanSearch) || 
        u.aadhaar.toLowerCase().includes(searchLower);

    const booking = getBookingForUser(u.id);
    let matchesStatus = true;
    if (statusFilter !== 'ALL') {
        if (statusFilter === 'NO_BOOKING') {
            matchesStatus = !booking;
        } else {
            matchesStatus = booking?.status === statusFilter;
        }
    }
    return matchesSearch && matchesStatus;
  });

  const handleRegeneratePass = async (user: User, booking: Booking) => {
      setGeneratingPassId(user.id);
      setSelectedPassUser({ user, booking });
      
      // Allow DOM update for ghost canvas
      setTimeout(async () => {
          if (!adminPassRef.current) return;
          try {
              const canvas = await html2canvas(adminPassRef.current, { 
                  scale: 2, // Reduced from 3 to 2 to prevent memory crash
                  useCORS: true, 
                  allowTaint: true, 
                  backgroundColor: "#F8FAFC",
                  logging: false,
                  width: 800, 
                  height: 1200
              });
              
              // Optimization: Use JPEG 0.8 instead of PNG to drastically reduce PDF size
              const imgData = canvas.toDataURL('image/jpeg', 0.8);
              const pdf = new jsPDF('p', 'mm', 'a4');
              const pageWidth = pdf.internal.pageSize.getWidth();
              const printWidth = 90; 
              const printHeight = (1200 / 800) * printWidth; 
              const x = (pageWidth - printWidth) / 2;
              const y = 20; 

              pdf.setDrawColor(180, 180, 180);
              pdf.setLineWidth(0.5);
              pdf.setLineDashPattern([3, 3], 0);
              pdf.rect(x - 2, y - 2, printWidth + 4, printHeight + 4);
              pdf.setLineDashPattern([], 0);
              pdf.addImage(imgData, 'JPEG', x, y, printWidth, printHeight); // Use JPEG format
              pdf.setFontSize(10);
              pdf.text("ADMIN GENERATED COPY", pageWidth / 2, y + printHeight + 10, { align: "center" });
              
              pdf.save(`ADMIN_COPY_${user.id}.pdf`);
              mockDb.logAction("GENERATE_PASS", `Generated pass for user ${user.id}`);
          } catch (e) {
              console.error(e);
              alert("Failed to regenerate pass. Please try again on a desktop device.");
          } finally {
              setGeneratingPassId(null);
              setSelectedPassUser(null);
          }
      }, 1500); 
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4 bg-viren-50">
        <div className="bg-white border border-viren-200 p-8 max-w-md w-full text-center shadow-2xl animate-liquid-up rounded-lg">
          <div className="w-16 h-16 bg-viren-50 flex items-center justify-center mx-auto mb-6 text-viren-950 border border-viren-200 rounded-full">
            <Lock size={32} />
          </div>
          <h2 className="text-2xl font-bold text-viren-950 mb-6 font-serif">SVAR Admin Core</h2>
          <form onSubmit={handleLogin}>
            <input 
              type="password" 
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Enter Master Key"
              className="w-full bg-viren-50 border border-viren-200 p-3 text-viren-950 mb-4 focus:border-viren-red outline-none transition-colors rounded-md"
            />
            <button type="submit" className="btn-viren-filled w-full py-3">
              Access Portal
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="py-12 px-4 max-w-7xl mx-auto bg-viren-50 relative">
      
      {/* 
        ================================================================
        PIXEL PERFECT PASS GENERATION CANVAS (Hidden)
        Fixed 800x1200px Canvas using Absolute Positioning
        ================================================================
      */}
      {selectedPassUser && (
        <div style={{ position: 'absolute', left: '-9999px', top: 0, zIndex: -1 }}>
            <div 
                ref={adminPassRef}
                style={{ 
                    width: '800px', 
                    height: '1200px', 
                    backgroundColor: '#FFFFFF',
                    position: 'relative', 
                    overflow: 'hidden', 
                    fontFamily: "'Inter', sans-serif",
                    color: '#1E293B'
                }}
            >
                {/* Header Block */}
                <div style={{ position: 'absolute', top: 0, left: 0, width: '800px', height: '380px', backgroundColor: '#20324C' }}></div>
                
                {/* Decorative Elements */}
                <div style={{ position: 'absolute', top: '-50px', right: '-50px', width: '300px', height: '300px', borderRadius: '50%', border: '2px solid rgba(255,255,255,0.1)' }}></div>
                <div style={{ position: 'absolute', top: '50px', left: '-50px', width: '200px', height: '200px', borderRadius: '50%', border: '2px solid rgba(255,255,255,0.05)' }}></div>
                
                {/* Event Title */}
                <div style={{ position: 'absolute', top: '60px', left: '0', width: '800px', textAlign: 'center' }}>
                    <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: '64px', fontWeight: 'bold', color: '#FFFFFF', margin: 0, letterSpacing: '2px' }}>SVAR 2026</h1>
                    <p style={{ fontSize: '20px', color: '#94A3B8', letterSpacing: '6px', textTransform: 'uppercase', marginTop: '10px' }}>Shri Vishwakarma Arvachin Rasotsav</p>
                </div>
                
                {/* Profile Photo - Centered (800/2 - 250/2 = 275) */}
                <div style={{ 
                    position: 'absolute', 
                    top: '200px', 
                    left: '275px', 
                    width: '250px', 
                    height: '250px', 
                    backgroundColor: '#FFFFFF', 
                    borderRadius: '50%', 
                    border: '8px solid #FFFFFF',
                    boxShadow: '0 20px 40px rgba(0,0,0,0.15)',
                    overflow: 'hidden'
                }}>
                    <img 
                        src={selectedPassUser.user.profilePhotoUrl || selectedPassUser.user.selfieUrl} 
                        crossOrigin="anonymous" 
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                    />
                </div>
                
                {/* User Name & Phone */}
                <div style={{ position: 'absolute', top: '480px', left: '0', width: '800px', textAlign: 'center' }}>
                    <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: '48px', fontWeight: 'bold', color: '#0F172A', margin: 0, textTransform: 'uppercase' }}>{selectedPassUser.user.fullName}</h2>
                    {/* Fixed Phone Positioning */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginTop: '10px' }}>
                        <span style={{ fontSize: '28px', color: '#64748B', fontWeight: '500', fontFamily: 'monospace' }}>+91 {selectedPassUser.user.phone}</span>
                    </div>
                </div>
                
                {/* Details Grid - Centered (800/2 - 600/2 = 100) */}
                <div style={{ 
                    position: 'absolute', 
                    top: '600px', 
                    left: '100px', 
                    width: '600px', 
                    height: '140px', 
                    borderTop: '2px solid #E2E8F0', 
                    borderBottom: '2px solid #E2E8F0', 
                    display: 'flex' 
                }}>
                    <div style={{ width: '300px', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', borderRight: '2px solid #E2E8F0' }}>
                        <span style={{ fontSize: '18px', textTransform: 'uppercase', color: '#64748B', fontWeight: 'bold' }}>Booking ID</span>
                        <span style={{ fontSize: '32px', fontWeight: 'bold', color: '#20324C', marginTop: '5px', fontFamily: 'monospace' }}>{selectedPassUser.booking.id.split('-').pop()}</span>
                    </div>
                    <div style={{ width: '300px', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                        <span style={{ fontSize: '18px', textTransform: 'uppercase', color: '#64748B', fontWeight: 'bold' }}>Pass Type</span>
                        <span style={{ fontSize: '32px', fontWeight: 'bold', color: '#731515', marginTop: '5px' }}>{selectedPassUser.booking.ticketType}</span>
                    </div>
                </div>
                
                {/* QR Code */}
                <div style={{ position: 'absolute', top: '780px', left: '0', width: '800px', textAlign: 'center' }}>
                    <div style={{ display: 'inline-block', padding: '20px', backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '16px' }}>
                        <QRCodeCanvas 
                            value={JSON.stringify({ passId: selectedPassUser.booking.id, uid: selectedPassUser.user.id })} 
                            size={220} 
                            fgColor="#000000" 
                            level="Q"
                        />
                    </div>
                </div>
                
                {/* Footer with Venue Details - Absolutely Positioned */}
                <div style={{ position: 'absolute', bottom: '0', left: '0', width: '800px', height: '120px', backgroundColor: '#20324C', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div style={{ textAlign: 'center', color: 'white', padding: '0 40px' }}>
                        <p style={{ fontSize: '24px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '1px', margin: 0 }}>PD Malaviya College Ground</p>
                        <p style={{ fontSize: '18px', opacity: 0.9, marginTop: '8px', margin: '5px 0 0 0' }}>Gondal Road, Rajkot • Gate Opens 6:00 PM</p>
                    </div>
                </div>
            </div>
        </div>
      )}

      {/* ADMIN HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-center mb-10 border-b border-viren-200 pb-6">
        <div className="flex items-center gap-4 mb-4 md:mb-0">
            <div className="w-12 h-12 text-viren-950">
                <Logo className="w-full h-full" />
            </div>
            <div>
                <h1 className="text-3xl font-bold text-viren-950 font-serif">Admin Dashboard</h1>
                <p className="text-viren-600 text-xs tracking-wider uppercase">Gajjar Suthar Gnati • High Command</p>
            </div>
        </div>
        <div className="flex gap-4">
             <div className="flex bg-white rounded-lg border border-viren-200 p-1">
                 <button onClick={() => setActiveTab('dashboard')} className={`px-4 py-2 rounded text-sm font-bold flex items-center gap-2 ${activeTab === 'dashboard' ? 'bg-viren-950 text-white' : 'text-viren-600 hover:bg-viren-50'}`}><TrendingUp size={16}/> Dash</button>
                 <button onClick={() => setActiveTab('registrations')} className={`px-4 py-2 rounded text-sm font-bold flex items-center gap-2 ${activeTab === 'registrations' ? 'bg-viren-950 text-white' : 'text-viren-600 hover:bg-viren-50'}`}><Users size={16}/> Registry</button>
                 <button onClick={() => setActiveTab('scanner')} className={`px-4 py-2 rounded text-sm font-bold flex items-center gap-2 ${activeTab === 'scanner' ? 'bg-viren-950 text-white' : 'text-viren-600 hover:bg-viren-50'}`}><ScanLine size={16}/> Scanner</button>
                 <button onClick={() => setActiveTab('audit')} className={`px-4 py-2 rounded text-sm font-bold flex items-center gap-2 ${activeTab === 'audit' ? 'bg-viren-950 text-white' : 'text-viren-600 hover:bg-viren-50'}`}><History size={16}/> Logs</button>
             </div>
            <button onClick={() => setIsAuthenticated(false)} className="px-4 py-2 border border-red-500 text-red-500 hover:bg-red-50 transition-colors font-medium rounded-md">Logout</button>
        </div>
      </div>

      {activeTab === 'dashboard' && (
      <>
      {/* DASHBOARD CONTENT */}
      {analytics && (
          <div className="mb-8 bg-gradient-to-r from-viren-950 to-viren-900 rounded-lg p-6 text-white shadow-lg relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-5">
                  <TrendingUp size={150} />
              </div>
              <h3 className="text-sm uppercase tracking-widest font-bold text-viren-200 mb-4 flex items-center gap-2">
                  <Ticket size={16} /> SVAR Smart AI Insights
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
                  <div>
                      <p className="text-xs text-viren-200 mb-1">Predicted Footfall</p>
                      <p className="text-3xl font-bold">{analytics.predictedFootfall.toLocaleString()}</p>
                      <p className="text-[10px] text-green-400">+12% vs last year</p>
                  </div>
                   <div>
                      <p className="text-xs text-viren-200 mb-1">Peak Entry Time</p>
                      <p className="text-3xl font-bold flex items-center gap-2"><Clock size={24} /> {analytics.peakTime}</p>
                      <p className="text-[10px] text-yellow-400">Manage Gate 2 Security</p>
                  </div>
                   <div>
                      <p className="text-xs text-viren-200 mb-1">Revenue Projection</p>
                      <p className="text-3xl font-bold">₹{(totalRevenue * 1.1).toLocaleString()}</p>
                      <p className="text-[10px] text-viren-400">Based on current velocity</p>
                  </div>
                  {/* REAL-TIME ACTIVE USERS WIDGET */}
                  <div>
                      <p className="text-xs text-viren-200 mb-1 flex items-center gap-1"><Wifi size={12} className="animate-pulse text-green-400"/> Live Active Users</p>
                      <p className="text-3xl font-bold">{activeUsers}</p>
                      <p className="text-[10px] text-green-400">Browsing & Booking now</p>
                  </div>
              </div>
          </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          <div className="bg-white p-6 rounded-lg border border-viren-200 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 bg-green-100 text-green-700 flex items-center justify-center rounded-full">
                  <IndianRupee size={24} />
              </div>
              <div>
                  <p className="text-sm text-viren-600 uppercase font-bold">Total Collection</p>
                  <h3 className="text-2xl font-bold text-viren-950">₹{totalRevenue.toLocaleString()}</h3>
              </div>
          </div>
          <div className="bg-white p-6 rounded-lg border border-viren-200 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-100 text-blue-700 flex items-center justify-center rounded-full">
                  <Ticket size={24} />
              </div>
              <div>
                  <p className="text-sm text-viren-600 uppercase font-bold">Active Passes</p>
                  <h3 className="text-2xl font-bold text-viren-950">{verifiedUsers}</h3>
              </div>
          </div>
          <div className="bg-white p-6 rounded-lg border border-viren-200 shadow-sm flex items-center gap-4">
              <div className="w-12 h-12 bg-yellow-100 text-yellow-700 flex items-center justify-center rounded-full">
                  <AlertTriangle size={24} />
              </div>
              <div>
                  <p className="text-sm text-viren-600 uppercase font-bold">Pending Approvals</p>
                  <h3 className="text-2xl font-bold text-viren-950">{pendingUsers}</h3>
              </div>
          </div>
      </div>

      <div className="mb-10 bg-white border border-viren-200 rounded-lg p-6 shadow-lg">
          <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold font-serif text-viren-950 flex items-center gap-2">
                  <Settings className="text-viren-red" /> Event Configuration & Pricing
              </h3>
              <button 
                onClick={saveSystemSettings}
                disabled={isSavingSettings}
                className="flex items-center gap-2 bg-viren-950 text-white px-4 py-2 rounded hover:bg-viren-800 transition-colors"
              >
                  {isSavingSettings ? <Radio className="animate-spin" size={16} /> : <Save size={16} />}
                  Save Changes
              </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-6">
                  {/* General Controls */}
                  <div className="space-y-2">
                    <h4 className="text-sm font-bold text-viren-600 uppercase tracking-wide border-b border-viren-100 pb-2">General Controls</h4>
                    <div className="flex items-center justify-between bg-viren-50 p-4 rounded border border-viren-200">
                        <div>
                            <p className="font-bold text-viren-900">Registration Status</p>
                            <p className="text-xs text-viren-500">Allow new users to book passes</p>
                        </div>
                        <button 
                            onClick={() => setEditRegistrationOpen(!editRegistrationOpen)}
                            className={`flex items-center gap-2 px-3 py-1 rounded-full text-sm font-bold transition-colors ${editRegistrationOpen ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}
                        >
                            {editRegistrationOpen ? <ToggleRight size={20}/> : <ToggleLeft size={20}/>}
                            {editRegistrationOpen ? 'OPEN' : 'CLOSED'}
                        </button>
                    </div>
                  </div>

                  {/* Event Timings */}
                  <div className="space-y-2">
                     <h4 className="text-sm font-bold text-viren-600 uppercase tracking-wide border-b border-viren-100 pb-2">Event Timings</h4>
                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs text-viren-500 mb-1 font-bold">Start Date & Time</label>
                            <input 
                                type="datetime-local" 
                                value={editStartDate} 
                                onChange={(e) => setEditStartDate(e.target.value)} 
                                className="w-full p-2 border border-viren-200 rounded text-sm bg-viren-50 font-mono"
                            />
                        </div>
                        <div>
                            <label className="block text-xs text-viren-500 mb-1 font-bold">End Date & Time</label>
                            <input 
                                type="datetime-local" 
                                value={editEndDate} 
                                onChange={(e) => setEditEndDate(e.target.value)} 
                                className="w-full p-2 border border-viren-200 rounded text-sm bg-viren-50 font-mono"
                            />
                        </div>
                     </div>
                  </div>
              </div>

              <div className="space-y-4">
                  <h4 className="text-sm font-bold text-viren-600 uppercase tracking-wide border-b border-viren-100 pb-2">Ticket Pricing (INR)</h4>
                  <div className="grid grid-cols-2 gap-4">
                       <div>
                          <label className="block text-xs text-viren-500 mb-1">Male Pass</label>
                          <input type="number" value={editPrices.MALE_PASS} onChange={(e) => setEditPrices({...editPrices, MALE_PASS: parseInt(e.target.value) || 0})} className="w-full p-2 border border-viren-200 rounded text-sm bg-viren-50 font-bold"/>
                      </div>
                      <div>
                          <label className="block text-xs text-viren-500 mb-1">Female Pass</label>
                          <input type="number" value={editPrices.FEMALE_PASS} onChange={(e) => setEditPrices({...editPrices, FEMALE_PASS: parseInt(e.target.value) || 0})} className="w-full p-2 border border-viren-200 rounded text-sm bg-viren-50 font-bold"/>
                      </div>
                  </div>
              </div>
          </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-10">
        <div className="lg:col-span-2 bg-viren-950 text-white rounded-lg p-6 shadow-xl relative overflow-hidden">
             <div className="absolute top-0 right-0 p-4 opacity-10"><Volume2 size={120} /></div>
             <h3 className="text-xl font-bold font-serif mb-4 flex items-center gap-2"><Mic className="text-viren-red" /> Ground PA System</h3>
             <div className="flex gap-4 items-start">
                 <textarea 
                    value={announcement} 
                    onChange={(e) => setAnnouncement(e.target.value)} 
                    placeholder="Type announcement here..." 
                    className="w-full bg-viren-900 border border-viren-800 rounded p-3 text-white h-24 resize-none" 
                 />
                 <button 
                    onClick={handleBroadcast} 
                    disabled={!announcement || isBroadcasting} 
                    className={`h-24 px-6 font-bold uppercase rounded flex flex-col items-center justify-center gap-2 transition-all ${isBroadcasting ? 'bg-red-600 animate-pulse' : 'bg-viren-red hover:bg-red-600'}`}
                 >
                    {isBroadcasting ? <Radio className="animate-spin" /> : <Volume2 />}
                    {isBroadcasting ? 'Live' : 'Broadcast'}
                 </button>
             </div>
        </div>
        <div className="bg-white border border-viren-200 rounded-lg p-6 shadow-lg flex flex-col">
            <h3 className="text-xl font-bold font-serif text-viren-950 mb-4 flex items-center gap-2"><Car className="text-viren-800" /> Parking Control</h3>
            <div className="flex-grow flex flex-col items-center justify-center">
                <button 
                    onClick={toggleParking} 
                    className={`w-full py-8 rounded-lg text-2xl font-bold shadow-inner transition-all flex flex-col items-center gap-2 border-4 ${settings?.parkingFull ? 'bg-red-50 text-red-600 border-red-500' : 'bg-green-50 text-green-600 border-green-500'}`}
                >
                    {settings?.parkingFull ? <Ban size={48} /> : <CheckCircle size={48} />}
                    {settings?.parkingFull ? 'FULL' : 'OPEN'}
                </button>
            </div>
        </div>
      </div>
      </>
      )}

      {activeTab === 'registrations' && (
      /* REGISTRATIONS TAB */
      <div className="space-y-6">
          <div className="bg-white p-6 rounded-lg border border-viren-200 shadow-sm space-y-4">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <h2 className="text-xl font-bold text-viren-950 flex items-center gap-2"><Search size={20}/> Registry Filters</h2>
                <button onClick={handleExportCSV} className="btn-viren flex items-center gap-2 px-4 py-2 text-sm">
                    <FileDown size={16} /> Export CSV
                </button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Search Input */}
                  <div className="col-span-2 relative">
                    <input 
                        type="text" 
                        value={passSearch}
                        onChange={(e) => setPassSearch(e.target.value)}
                        placeholder="Search by User ID, Name, Phone or Aadhaar..."
                        className="w-full p-3 pl-10 bg-viren-50 border border-viren-200 rounded-lg outline-none focus:border-viren-red"
                    />
                    <Search className="absolute left-3 top-3.5 text-viren-400" size={18} />
                  </div>
                  
                  {/* Status Filter */}
                  <div className="relative">
                      <select 
                        value={statusFilter} 
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="w-full p-3 pl-10 bg-viren-50 border border-viren-200 rounded-lg outline-none focus:border-viren-red appearance-none"
                      >
                          <option value="ALL">All Status</option>
                          <option value="CONFIRMED">Confirmed</option>
                          <option value="PENDING">Pending</option>
                          <option value="REJECTED">Rejected</option>
                          <option value="NO_BOOKING">No Booking</option>
                      </select>
                      <Filter className="absolute left-3 top-3.5 text-viren-400" size={18} />
                  </div>
              </div>
          </div>

          <div className="bg-white border border-viren-200 overflow-hidden shadow-xl rounded-lg">
            <div className="p-4 bg-viren-50 border-b border-viren-200 flex justify-between items-center">
                <h3 className="text-viren-950 font-semibold flex items-center gap-2">
                    <Users size={18} className="text-viren-red" />
                    Filtered Users ({filteredUsers.length})
                </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-viren-100 text-viren-600 uppercase text-xs">
                  <tr>
                    <th className="p-4">User Details</th>
                    <th className="p-4">Booking Info</th>
                    <th className="p-4">Verification</th>
                    <th className="p-4">Manage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-viren-200">
                  {filteredUsers.map(user => {
                    const booking = getBookingForUser(user.id);
                    return (
                    <tr key={user.id} className="hover:bg-viren-50 transition-colors">
                      <td className="p-4">
                          <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-viren-100 overflow-hidden border border-viren-200 shrink-0">
                                  <img 
                                      src={user.profilePhotoUrl || user.selfieUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.fullName)}&background=random`} 
                                      alt="Profile"
                                      className="w-full h-full object-cover"
                                      onError={(e) => {
                                          (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(user.fullName)}&background=random`;
                                      }}
                                  />
                              </div>
                              <div>
                                  <div className="font-bold text-viren-950">{user.fullName}</div>
                                  <div className="text-xs text-viren-600 font-mono">ID: {user.id}</div>
                                  <div className="text-xs text-viren-600">{user.phone}</div>
                                  <div className="text-[10px] text-viren-400 mt-1">Joined: {new Date(user.createdAt).toLocaleDateString()}</div>
                              </div>
                          </div>
                      </td>
                      <td className="p-4">
                        {booking ? (
                             <div className="space-y-1">
                                <span className={`px-2 py-0.5 text-[10px] font-bold border rounded uppercase ${
                                    booking.status === 'CONFIRMED' ? 'bg-green-100 text-green-800 border-green-300' : 
                                    booking.status === 'PENDING' ? 'bg-yellow-50 text-yellow-800 border-yellow-300' : 
                                    'bg-red-50 text-red-800 border-red-300'
                                }`}>
                                    {booking.status}
                                </span>
                                <div className="text-xs font-bold">{booking.ticketType}</div>
                                {booking.parkingType !== 'NONE' && <div className="text-[10px] text-viren-600">Parking: {booking.parkingType}</div>}
                                
                                {/* UPDATED: Payment Details */}
                                <div className="flex items-center gap-1 text-xs text-viren-800 font-bold mt-1 pt-1 border-t border-viren-100">
                                    <IndianRupee size={10} /> {booking.totalAmount.toLocaleString()}
                                </div>
                                {booking.paymentId && (
                                    <div className="flex items-center gap-1 text-[10px] text-viren-500 font-mono" title="Payment ID">
                                        <CreditCard size={10} /> {booking.paymentId.slice(0, 10)}...
                                    </div>
                                )}
                             </div>
                        ) : (
                            <span className="text-xs text-gray-400 italic">No Booking</span>
                        )}
                      </td>
                      <td className="p-4">
                          <div className="flex flex-col gap-2">
                              {user.verified ? (
                                  <div className="flex items-center gap-1 text-green-700 text-xs font-bold"><CheckCircle size={14}/> Verified</div>
                              ) : (
                                  <div className="flex items-center gap-1 text-red-500 text-xs"><XCircle size={14}/> Not Verified</div>
                              )}
                              <button 
                                onClick={() => toggleUserVerification(user.id, user.verified)}
                                className="text-[10px] underline text-viren-600 hover:text-viren-950"
                              >
                                Toggle Status
                              </button>
                          </div>
                      </td>
                      <td className="p-4">
                         <div className="flex flex-col gap-2 items-start w-full">
                            {booking && user.verified && (
                                <button 
                                    onClick={() => handleRegeneratePass(user, booking)}
                                    disabled={generatingPassId === user.id}
                                    className="flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-bold bg-viren-950 text-white rounded hover:bg-black transition-colors w-full"
                                >
                                    {generatingPassId === user.id ? <Loader2 className="animate-spin" size={14} /> : <Download size={14} />}
                                    Pass
                                </button>
                            )}
                            <button 
                                onClick={() => setViewUser(user)}
                                className="flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-bold border border-viren-200 text-viren-700 rounded hover:bg-viren-50 transition-colors w-full"
                            >
                                <Eye size={14} /> Details
                            </button>
                         </div>
                      </td>
                    </tr>
                  )})}
                  {filteredUsers.length === 0 && (
                      <tr>
                          <td colSpan={4} className="p-8 text-center text-viren-500 italic">No users found matching your filters.</td>
                      </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
      </div>
      )}

      {activeTab === 'scanner' && (
          <div className="flex flex-col items-center justify-center min-h-[500px] bg-white border border-viren-200 rounded-lg shadow-lg p-6">
              <h2 className="text-2xl font-bold text-viren-950 mb-4 flex items-center gap-2"><Camera size={24}/> Gate Entry Scanner</h2>
              
              {!scannedResult ? (
                  <div className="w-full max-w-md bg-black rounded-lg overflow-hidden relative aspect-square border-4 border-viren-950">
                      <Webcam
                          ref={webcamRef}
                          audio={false}
                          className="w-full h-full object-cover"
                          videoConstraints={{ facingMode: "environment" }}
                      />
                      <div className="absolute inset-0 border-[40px] border-black/50 pointer-events-none flex items-center justify-center">
                          <div className="w-64 h-64 border-2 border-red-500/50 rounded-lg animate-pulse relative">
                              <div className="absolute top-0 left-0 w-full h-0.5 bg-red-500 animate-[float_2s_infinite]"></div>
                          </div>
                      </div>
                      <p className="absolute bottom-4 w-full text-center text-white text-sm font-bold bg-black/50 py-1">Align QR Code within frame</p>
                  </div>
              ) : (
                  <div className="w-full max-w-md animate-fade-in text-center p-8 bg-viren-50 rounded-xl border-2 border-dashed border-viren-300">
                      {scannedResult.valid ? (
                          <>
                              <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                  <CheckCircle size={48} />
                              </div>
                              <h2 className="text-3xl font-bold text-green-800 mb-2">ENTRY APPROVED</h2>
                              <div className="bg-white p-4 rounded-lg shadow-sm text-left mb-6">
                                  <p className="text-sm text-gray-500 uppercase">User Name</p>
                                  <p className="text-xl font-bold text-viren-950 mb-2">{scannedResult.user?.fullName}</p>
                                  <p className="text-sm text-gray-500 uppercase">Ticket Type</p>
                                  <p className="text-lg font-bold text-viren-red">{scannedResult.booking?.ticketType}</p>
                              </div>
                              <div className="flex items-center justify-center mb-6">
                                  <img src={scannedResult.user?.profilePhotoUrl || scannedResult.user?.selfieUrl} className="w-32 h-32 rounded-full border-4 border-white shadow-lg object-cover" />
                              </div>
                              <button onClick={resetScanner} className="btn-viren-filled w-full py-3 shadow-lg hover:shadow-xl transform hover:-translate-y-1 transition-all">Scan Next</button>
                          </>
                      ) : (
                          <>
                              <div className="w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                  <Ban size={48} />
                              </div>
                              <h2 className="text-3xl font-bold text-red-800 mb-2">ENTRY DENIED</h2>
                              <p className="text-red-600 mb-6">Invalid QR Code or User not verified.</p>
                              <div className="bg-white p-4 rounded-lg shadow-sm text-left mb-6 border border-red-200">
                                  <p className="text-xs text-gray-400 font-mono">Scan Data: {scannedResult.id}</p>
                              </div>
                              <button onClick={resetScanner} className="btn-viren w-full py-3">Scan Next</button>
                          </>
                      )}
                  </div>
              )}
          </div>
      )}

      {/* VIEW DETAILS MODAL */}
      {viewUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
            <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl relative">
                <button 
                    onClick={() => setViewUser(null)}
                    className="absolute top-4 right-4 p-2 bg-gray-100 rounded-full hover:bg-gray-200 text-viren-950 transition-colors"
                >
                    <XCircle size={24} />
                </button>
                
                <div className="p-6 md:p-8">
                    <h2 className="text-2xl font-bold text-viren-950 mb-6 border-b border-viren-200 pb-4 font-serif">User Details: {viewUser.fullName}</h2>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-4">
                            <div className="bg-viren-50 p-6 rounded-lg border border-viren-200">
                                <h3 className="font-bold text-viren-950 mb-4 flex items-center gap-2"><Users size={18}/> Personal Info</h3>
                                <div className="space-y-2">
                                    <p className="text-sm text-viren-700"><span className="font-bold text-viren-900 w-24 inline-block">ID:</span> {viewUser.id}</p>
                                    <p className="text-sm text-viren-700"><span className="font-bold text-viren-900 w-24 inline-block">Phone:</span> {viewUser.phone}</p>
                                    <p className="text-sm text-viren-700"><span className="font-bold text-viren-900 w-24 inline-block">Aadhaar:</span> {viewUser.aadhaar}</p>
                                    <p className="text-sm text-viren-700"><span className="font-bold text-viren-900 w-24 inline-block">Registered:</span> {new Date(viewUser.createdAt).toLocaleString()}</p>
                                    <p className="text-sm text-viren-700"><span className="font-bold text-viren-900 w-24 inline-block">Status:</span> 
                                        <span className={`px-2 py-0.5 rounded text-xs font-bold ${viewUser.verified ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                            {viewUser.verified ? 'Verified' : 'Pending Verification'}
                                        </span>
                                    </p>
                                </div>
                            </div>
                            
                             {(() => {
                                const booking = getBookingForUser(viewUser.id);
                                if (booking) {
                                    return (
                                        <div className="bg-viren-50 p-6 rounded-lg border border-viren-200">
                                            <h3 className="font-bold text-viren-950 mb-4 flex items-center gap-2"><Ticket size={18}/> Booking Info</h3>
                                            <div className="space-y-2">
                                                <p className="text-sm text-viren-700"><span className="font-bold text-viren-900 w-24 inline-block">Booking ID:</span> {booking.id}</p>
                                                <p className="text-sm text-viren-700"><span className="font-bold text-viren-900 w-24 inline-block">Status:</span> 
                                                    <span className={`px-2 py-0.5 rounded text-xs font-bold uppercase ${booking.status === 'CONFIRMED' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                                                        {booking.status}
                                                    </span>
                                                </p>
                                                <p className="text-sm text-viren-700"><span className="font-bold text-viren-900 w-24 inline-block">Type:</span> {booking.ticketType}</p>
                                                <p className="text-sm text-viren-700"><span className="font-bold text-viren-900 w-24 inline-block">Parking:</span> {booking.parkingType} {booking.parkingCount > 0 && `(${booking.parkingCount})`}</p>
                                                <p className="text-sm text-viren-700"><span className="font-bold text-viren-900 w-24 inline-block">Amount:</span> ₹{booking.totalAmount}</p>
                                                <p className="text-sm text-viren-700"><span className="font-bold text-viren-900 w-24 inline-block">Tx ID:</span> <span className="font-mono text-xs">{booking.paymentId || 'N/A'}</span></p>
                                            </div>
                                        </div>
                                    );
                                }
                                return <div className="p-6 border border-dashed border-gray-300 rounded-lg text-gray-400 text-sm text-center flex flex-col items-center justify-center h-32 italic">No Booking Found</div>;
                            })()}
                        </div>

                        <div className="space-y-6">
                            <div>
                                <h3 className="font-bold text-viren-950 mb-3 text-sm uppercase tracking-wide">Profile Photo (Pass)</h3>
                                <div className="aspect-square w-40 h-40 bg-gray-100 rounded-lg overflow-hidden border border-viren-200 shadow-sm mx-auto md:mx-0">
                                    <img src={viewUser.profilePhotoUrl || viewUser.selfieUrl} className="w-full h-full object-cover" />
                                </div>
                            </div>
                            
                            <div>
                                <h3 className="font-bold text-viren-950 mb-3 text-sm uppercase tracking-wide">Verification Documents</h3>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-gray-50 p-2 rounded border border-gray-200">
                                        <p className="text-[10px] text-gray-500 font-bold mb-2 uppercase text-center">Live Selfie</p>
                                        <div className="aspect-[3/4] bg-white rounded overflow-hidden border border-gray-100 shadow-sm">
                                            <img src={viewUser.selfieUrl} className="w-full h-full object-cover" />
                                        </div>
                                    </div>
                                    <div className="bg-gray-50 p-2 rounded border border-gray-200">
                                        <p className="text-[10px] text-gray-500 font-bold mb-2 uppercase text-center">Aadhaar Card</p>
                                        <div className="aspect-[3/4] bg-white rounded overflow-hidden border border-gray-100 shadow-sm flex items-center justify-center relative">
                                            {viewUser.aadhaarCardUrl?.startsWith('data:application/pdf') ? (
                                                <div 
                                                    className="w-full h-full flex flex-col items-center justify-center text-center p-2 cursor-pointer hover:bg-gray-50 transition-colors group"
                                                    onClick={() => {
                                                        const win = window.open();
                                                        if(win) {
                                                            win.document.write('<iframe src="' + viewUser.aadhaarCardUrl + '" frameborder="0" style="border:0; top:0px; left:0px; bottom:0px; right:0px; width:100%; height:100%;" allowfullscreen></iframe>');
                                                        }
                                                    }}
                                                >
                                                    <FileText size={40} className="text-red-500 mb-2 group-hover:scale-110 transition-transform"/>
                                                    <p className="text-xs font-bold text-gray-600">View PDF</p>
                                                    <p className="text-[9px] text-blue-500 mt-1 underline">Click to Open</p>
                                                </div>
                                            ) : (
                                                <img src={viewUser.aadhaarCardUrl} className="w-full h-full object-contain" />
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default Admin;