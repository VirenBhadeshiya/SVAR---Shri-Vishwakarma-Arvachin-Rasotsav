import React, { useState, useRef, useCallback, useEffect } from 'react';
import Webcam from 'react-webcam';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, Check, AlertCircle, Loader2, RefreshCw, Upload, Image as ImageIcon, CreditCard, FileText, AlertTriangle, UserCircle, Sparkles, Smartphone, Wallet, X, ShieldCheck, Ban, ArrowRight, Scan, Eye, FileType } from 'lucide-react';
import { DEFAULT_PRICES, PARKING_LIMITS, TicketType, ParkingType } from '../types';
import { mockDb } from '../services/mockDb';
import { useNavigate, Link } from 'react-router-dom';
import { GoogleGenAI, Type } from "@google/genai";
import { Logo } from './Logo';
import { compressImage } from '../utils/imageProcessor';

const steps = ['Details', 'Verification', 'Passes', 'Payment'];

declare global {
    interface Window {
        Razorpay: any;
    }
}

const RAZORPAY_KEY_ID = "rzp_test_S6c0fBtu9nFKwc"; 

// Robust script loader with timeout
const loadRazorpayScript = () => {
    return new Promise((resolve) => {
        if (window.Razorpay) {
            resolve(true);
            return;
        }
        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.async = true;
        
        // Network timeout for script
        const timeoutId = setTimeout(() => {
            console.error("Razorpay script load timed out");
            resolve(false);
        }, 10000);

        script.onload = () => {
            clearTimeout(timeoutId);
            resolve(true);
        };
        script.onerror = () => {
            clearTimeout(timeoutId);
            resolve(false);
        };
        document.body.appendChild(script);
    });
};

export const BookingForm: React.FC = () => {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  
  // AI State
  const [aiVerifying, setAiVerifying] = useState(false);
  const [isAiVerified, setIsAiVerified] = useState(false);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [qualityWarning, setQualityWarning] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  
  // Settings State
  const [prices, setPrices] = useState(DEFAULT_PRICES);
  const [registrationOpen, setRegistrationOpen] = useState(true);
  const [isLoadingSettings, setIsLoadingSettings] = useState(true);

  // Form State
  const [fullName, setFullName] = useState('');
  const [aadhaar, setAadhaar] = useState('');
  const [phone, setPhone] = useState('');
  const [existingUserFound, setExistingUserFound] = useState(false);
  const [isCheckingUser, setIsCheckingUser] = useState(false);
  
  // Validation Errors
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  
  // Terms & Confirmation
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);

  // Profile Photo
  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);

  // Verification State
  const [selfie, setSelfie] = useState<string | null>(null);
  const [aadhaarFile, setAadhaarFile] = useState<string | null>(null);
  const [aadhaarFileName, setAadhaarFileName] = useState<string>('');
  
  const [ticketType, setTicketType] = useState<TicketType>(TicketType.MALE);
  const [parkingType, setParkingType] = useState<ParkingType>(ParkingType.NONE);
  const [parkingCount, setParkingCount] = useState(0);
  const [bookingComplete, setBookingComplete] = useState(false);
  const [bookingDetails, setBookingDetails] = useState<{id: string, amount: number, txId: string} | null>(null);
  const [cameraError, setCameraError] = useState(false);
  
  // Refs
  const webcamRef = useRef<Webcam>(null);
  const aadhaarInputRef = useRef<HTMLInputElement>(null);
  const profilePhotoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
      const fetchSettings = async () => {
          try {
            const settings = await mockDb.getSettings();
            setPrices(settings.prices);
            setRegistrationOpen(settings.registrationOpen);
          } catch (e) {
            console.error("Failed to load settings", e);
            setApiError("Failed to load event settings. Please refresh the page.");
          } finally {
            setIsLoadingSettings(false);
          }
      };
      fetchSettings();
  }, []);

  // Enhanced AI Face Match Verification
  const performAiVerification = async () => {
    if (!selfie || !aadhaarFile) return;
    
    // Check network status first
    if (!navigator.onLine) {
        setVerificationError("No internet connection. Please verify your network and try again.");
        return;
    }

    setAiVerifying(true);
    setVerificationError(null);
    setQualityWarning(null);
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      const prepareImagePart = (dataUri: string) => {
          // Robust regex to extract base64 data, handling optional newlines
          const matches = dataUri.match(/^data:([^;]+);base64,(.+)$/);
          if (!matches || matches.length !== 3) {
              throw new Error("Invalid image format found.");
          }
          const mimeType = matches[1];
          let data = matches[2];
          
          // CRITICAL FIX: Remove any potential whitespace/newlines from base64 string to prevent 'Invalid Argument'
          data = data.replace(/[\r\n\s]/g, '');

          // Supported MIME types check (Includes PDF and HEIC)
          const supportedTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'];
          if (!supportedTypes.includes(mimeType.toLowerCase())) {
              throw new Error(`Unsupported format: ${mimeType}. Please upload JPEG, PNG, HEIC or PDF.`);
          }
          
          return { inlineData: { data, mimeType } };
      };

      const selfiePart = prepareImagePart(selfie);
      const aadhaarPart = prepareImagePart(aadhaarFile);

      // Create a timeout promise
      const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error("AI Verification Timed Out. Please try again or check your internet.")), 25000)
      );

      // Using the object format for contents { parts: [...] } which is robust for single-turn requests
      const apiCall = ai.models.generateContent({
        model: 'gemini-3-flash-preview', 
        contents: {
          parts: [
            selfiePart,
            aadhaarPart,
            { text: `
                Compare the face in the first image (live selfie) with the face in the second document (ID card/PDF).
                If the document is a PDF, scan the pages to find a face photo.
                
                You must return a JSON object with:
                1. isMatch (boolean): Do they represent the same person?
                2. confidence (number 0.0 to 1.0): How confident are you?
                3. reasonGujarati (string): A helpful explanation in Gujarati language (ગુજરાતી) regarding the match result.
                4. qualityWarning (boolean): Is the ID photo too old, blurry, or damaged?
                
                Strict Rules:
                - If ID photo is extremely blurry or face is not visible, isMatch = false.
                - If confidence is below 0.65, consider it a mismatch.
                - Respond ONLY with the JSON object.
            ` }
          ]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isMatch: { type: Type.BOOLEAN },
              confidence: { type: Type.NUMBER },
              reasonGujarati: { type: Type.STRING },
              qualityWarning: { type: Type.BOOLEAN }
            },
            required: ["isMatch", "confidence", "reasonGujarati", "qualityWarning"]
          }
        }
      });

      // Race against timeout
      const response: any = await Promise.race([apiCall, timeoutPromise]);

      const resultText = response.text;
      if (!resultText) throw new Error("Empty response from AI");
      
      const result = JSON.parse(resultText);
      
      if (result.isMatch && result.confidence > 0.65) {
          setIsAiVerified(true);
          if (result.qualityWarning) {
              setQualityWarning("તમારો આધાર ફોટો જૂનો અથવા અસ્પષ્ટ લાગે છે, પરંતુ મેચ થયો છે. (Your Aadhaar photo seems old or unclear, but matched.)");
          }
      } else {
          setIsAiVerified(false);
          // Fallback message if reasonGujarati is missing
          const defaultErr = "ચહેરો મેચ થતો નથી. કૃપા કરીને ખાતરી કરો કે તમે તમારું સ્પષ્ટ આધાર કાર્ડ અપલોડ કરી રહ્યાં છો.";
          setVerificationError(result.reasonGujarati || defaultErr);
      }

    } catch (error: any) {
      console.error("AI Verification Error:", error);
      let msg = "સર્વર સમસ્યા: ચકાસણી કરવામાં અસમર્થ. કૃપા કરીને ફરી પ્રયાસ કરો.";
      
      if (error.message && (error.message.includes("Invalid argument") || error.message.includes("400"))) {
          msg = "અમાન્ય ડેટા. કૃપા કરીને ફોટો ફરીથી લો અથવા બીજો ફોટો અપલોડ કરો. (Invalid Image Data)";
      } else if (error.message && error.message.includes("Unsupported")) {
          msg = "અમાન્ય ફોર્મેટ. કૃપા કરીને JPEG, PNG અથવા PDF અપલોડ કરો.";
      } else if (error.message && (error.message.includes("Timed Out") || error.message.includes("fetch"))) {
          msg = "નેટવર્ક ધીમું છે. કૃપા કરીને ફરી પ્રયાસ કરો. (Slow Network)";
      }
      
      setVerificationError(msg);
    } finally {
        setAiVerifying(false);
    }
  };

  const validateField = (name: string, value: string) => {
    let error = '';
    switch (name) {
      case 'fullName':
        if (!value.trim()) error = 'Full Name is required.';
        break;
      case 'phone':
        if (!value) error = 'Phone number is required.';
        else if (!/^[6-9]\d{9}$/.test(value)) error = 'Invalid 10-digit number.';
        break;
      case 'aadhaar':
        const cleanAadhaar = value.replace(/\s/g, '');
        if (!value) error = 'Aadhaar number is required.';
        else if (cleanAadhaar.length !== 12) error = 'Must be 12 digits.';
        break;
    }
    setErrors(prev => ({ ...prev, [name]: error }));
    return error;
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      const { name, value } = e.target;
      validateField(name, value);
  };

  const formatAadhaar = (val: string) => {
      const digits = val.replace(/\D/g, '');
      const formatted = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
      return formatted.substring(0, 14);
  };

  const handleAadhaarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value;
      const formatted = formatAadhaar(val);
      setAadhaar(formatted);
      if (formatted.length === 14) {
          setIsCheckingUser(true);
          try {
            const exists = await mockDb.checkUserExists(formatted);
            setExistingUserFound(exists);
          } catch(e) {
            console.error("DB check failed");
          }
          setIsCheckingUser(false);
      }
  };

  const capture = useCallback(() => {
    // Ensure quality is high enough for AI but size is managed
    const imageSrc = webcamRef.current?.getScreenshot({ quality: 0.85, format: 'image/jpeg' });
    if (imageSrc) {
        setSelfie(imageSrc);
        setIsAiVerified(false); 
    } else {
        setCameraError(true);
    }
  }, [webcamRef]);

  const handleAadhaarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate File Size (Max 10MB)
      if (file.size > 10 * 1024 * 1024) {
          alert("File size too large. Please upload a file smaller than 10MB.");
          return;
      }

      setCompressing(true);
      try {
          if (file.type === 'application/pdf') {
              // HANDLE PDF: Read directly as Data URL (No Compression)
              const reader = new FileReader();
              reader.readAsDataURL(file);
              reader.onload = (e) => {
                  setAadhaarFile(e.target?.result as string);
                  setAadhaarFileName(file.name);
                  setIsAiVerified(false);
                  setCompressing(false);
              };
              reader.onerror = () => {
                  alert("Failed to read PDF file.");
                  setCompressing(false);
              }
          } else {
              // HANDLE IMAGES: Try to compress
              try {
                  const compressed = await compressImage(file);
                  setAadhaarFile(compressed);
                  setAadhaarFileName(file.name);
                  setIsAiVerified(false);
              } catch (e) {
                  // Fallback for HEIC or other formats that canvas might not handle natively on all browsers
                  console.warn("Compression skipped/failed, using original file", e);
                  const reader = new FileReader();
                  reader.readAsDataURL(file);
                  reader.onload = (e) => {
                      setAadhaarFile(e.target?.result as string);
                      setAadhaarFileName(file.name);
                      setIsAiVerified(false);
                  };
              }
          }
      } catch (e) {
          console.error("File Processing Failed", e);
          alert("Could not process file. Please try another format.");
      } finally {
          setCompressing(false);
      }
    }
    if (event.target) event.target.value = '';
  };

  const handleProfilePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
          alert("For profile photo, please upload a valid image (JPEG, PNG).");
          return;
      }
      setCompressing(true);
      try {
          const compressed = await compressImage(file);
          setProfilePhoto(compressed);
      } catch (e) {
          console.error("Image Compression Failed", e);
          alert("Could not process image.");
      } finally {
          setCompressing(false);
      }
    }
    if (event.target) event.target.value = '';
  };

  const handleNext = () => {
    if (currentStep === 0) {
        if (!fullName || !phone || !aadhaar || !profilePhoto || existingUserFound) return;
    }
    if (currentStep === 1) {
        if (!isAiVerified) return;
    }
    setCurrentStep(prev => prev + 1);
  };

  const calculateTotal = () => {
    let total = ticketType === TicketType.MALE ? prices.MALE_PASS : prices.FEMALE_PASS;
    if (parkingType === ParkingType.TWO_WHEELER) total += (parkingCount * prices.TWO_WHEELER);
    if (parkingType === ParkingType.FOUR_WHEELER) total += (parkingCount * prices.FOUR_WHEELER);
    return total;
  };

  const handlePayment = async () => {
    if (paymentProcessing) return;
    setPaymentProcessing(true);
    setApiError(null);
    
    if (!navigator.onLine) {
        setApiError("No internet connection. Please connect to proceed.");
        setPaymentProcessing(false);
        return;
    }

    const isScriptLoaded = await loadRazorpayScript();
    if (!isScriptLoaded) {
        setApiError("Payment gateway failed to load. Please check your internet connection.");
        setPaymentProcessing(false);
        return;
    }
    
    try {
        let user;
        try {
            user = await mockDb.createUser({
                fullName, aadhaar, phone, selfieUrl: selfie!, profilePhotoUrl: profilePhoto!, aadhaarCardUrl: aadhaarFile!
            });
            localStorage.setItem('svar_user_id', user.id);
        } catch (dbError: any) {
             console.error("User Creation Failed", dbError);
             throw new Error(dbError.message || "Failed to register user. Storage might be full.");
        }
        
        const totalAmount = calculateTotal();

        const options = {
            key: RAZORPAY_KEY_ID, 
            amount: totalAmount * 100, 
            currency: "INR",
            name: "SVAR 2026",
            description: "Event Entry Pass",
            handler: async function (response: any) {
                try {
                    const newBooking = await mockDb.createBooking({
                        userId: user.id, ticketType, parkingType, parkingCount, totalAmount, paymentId: response.razorpay_payment_id
                    });
                    setBookingDetails({
                        id: newBooking.id,
                        amount: totalAmount,
                        txId: response.razorpay_payment_id
                    });
                    setBookingComplete(true);
                } catch (bookingError: any) {
                     console.error("Booking Creation Failed after Payment", bookingError);
                     setApiError(`Payment received (ID: ${response.razorpay_payment_id}) but booking failed: ${bookingError.message}. Please screenshot this and contact support.`);
                } finally {
                    setPaymentProcessing(false);
                }
            },
            prefill: { name: fullName, contact: phone },
            modal: { ondismiss: () => setPaymentProcessing(false) }
        };

        const rzp1 = new window.Razorpay(options);
        rzp1.on('payment.failed', function (response: any){
            setPaymentProcessing(false);
            setApiError(`Payment Failed: ${response.error.description || 'Transaction declined'}`);
        });
        rzp1.open();
    } catch (err: any) {
        setPaymentProcessing(false);
        setApiError(err.message || "An unexpected error occurred. Please try again.");
    }
  };

  if (isLoadingSettings) return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="w-20 h-20 text-viren-950 animate-pulse">
            <Logo animated={true} />
          </div>
          <p className="text-viren-600 text-sm font-serif">Loading Event Settings...</p>
      </div>
  );

  if (!registrationOpen) {
      return (
          <div className="bg-white border border-viren-200 rounded-lg p-10 max-w-2xl mx-auto shadow-xl text-center">
              <Ban className="text-red-600 w-16 h-16 mx-auto mb-6" />
              <h2 className="text-3xl font-bold text-viren-950 mb-4">Registrations Closed</h2>
              <p className="text-viren-600 mb-8">We are no longer accepting new registrations for SVAR 2026.</p>
              <Link to="/login" className="btn-viren-filled px-8 py-3">Login with Existing Pass</Link>
          </div>
      );
  }

  if (bookingComplete && bookingDetails) {
      return (
          <div className="text-center py-20 animate-liquid-up max-w-2xl mx-auto">
              <div className="inline-block relative">
                 <div className="absolute inset-0 bg-green-200 rounded-full animate-ping opacity-20"></div>
                 <Check className="relative text-green-600 w-24 h-24 mx-auto mb-6 bg-green-50 rounded-full p-5 border-4 border-green-100" />
              </div>
              <h2 className="text-3xl font-bold text-viren-950 mb-2">Booking Confirmed!</h2>
              <p className="text-viren-600 mb-8">Your payment has been successfully processed.</p>
              
              <div className="bg-viren-50 border border-viren-200 rounded-lg p-6 mb-8 text-left max-w-md mx-auto shadow-sm">
                  <div className="flex justify-between mb-2">
                      <span className="text-viren-600 text-sm">Booking ID</span>
                      <span className="font-mono font-bold text-viren-950">{bookingDetails.id}</span>
                  </div>
                  <div className="flex justify-between mb-2">
                      <span className="text-viren-600 text-sm">Transaction ID</span>
                      <span className="font-mono font-bold text-viren-950 text-xs">{bookingDetails.txId}</span>
                  </div>
                  <div className="border-t border-viren-200 my-2"></div>
                  <div className="flex justify-between">
                      <span className="text-viren-950 font-bold">Amount Paid</span>
                      <span className="text-green-700 font-bold">₹{bookingDetails.amount}</span>
                  </div>
              </div>

              <button onClick={() => navigate('/pass')} className="btn-viren-filled px-8 py-3 flex items-center gap-2 mx-auto">
                View Digital Pass <ArrowRight size={18} />
              </button>
          </div>
      );
  }

  return (
    <>
    {/* TOP MANDATORY NOTICE */}
    <div className="mb-8 bg-viren-950 text-white p-4 rounded-lg border-l-4 border-viren-red shadow-lg animate-fade-in">
        <div className="flex items-center gap-3">
            <ShieldCheck className="text-viren-red shrink-0" size={24} />
            <div>
                <h4 className="font-bold text-sm uppercase tracking-wider">Security Notice / સુરક્ષા સૂચના</h4>
                <p className="text-xs text-viren-200 mt-1 leading-relaxed">
                    Aadhar card and real face match thase tyare j pass book thase. Please ensure your Aadhaar card has an updated photo.
                    <br/>
                    આધાર કાર્ડ અને અસલી ચહેરો મેચ થશે ત્યારે જ પાસ બુક થશે. મહેરબાની કરીને આધાર કાર્ડ અપડેટેડ ફોટા વાળું અપલોડ કરો.
                </p>
            </div>
        </div>
    </div>

    <div className="bg-white border border-viren-200 rounded-lg p-8 max-w-3xl mx-auto shadow-xl animate-liquid-up relative">
      <AnimatePresence>
        {paymentProcessing && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 bg-white/95 z-50 flex flex-col items-center justify-center rounded-lg backdrop-blur-sm">
                <div className="w-24 h-24 text-viren-950 mb-6">
                    <Logo animated={true} />
                </div>
                <h3 className="text-xl font-bold text-viren-950 mb-2">Processing Payment</h3>
                <p className="text-viren-600 text-sm animate-pulse">Please do not refresh the page...</p>
            </motion.div>
        )}
      </AnimatePresence>

      <div className="flex justify-between mb-12 relative">
        <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-viren-200 -z-10"></div>
        {steps.map((step, idx) => (
            <div key={idx} className="flex flex-col items-center gap-2 bg-white px-2">
                <div className={`w-8 h-8 flex items-center justify-center text-xs font-bold transition-colors rounded-full border-2 ${idx <= currentStep ? 'bg-viren-red text-white border-viren-red' : 'bg-white text-viren-400 border-viren-200'}`}>
                    {idx + 1}
                </div>
                <span className={`text-xs ${idx <= currentStep ? 'text-viren-red font-bold' : 'text-viren-400'}`}>{step}</span>
            </div>
        ))}
      </div>

      <motion.div key={currentStep} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
        {currentStep === 0 && (
            <div className="space-y-6">
                <h3 className="text-2xl font-bold text-viren-950 font-serif">Personal Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-viren-800 text-sm mb-2 font-semibold">Full Name</label>
                        <input type="text" value={fullName} onChange={e => setFullName(e.target.value)} onBlur={handleBlur} name="fullName" className="w-full bg-viren-50 border p-3 rounded-md outline-none focus:border-viren-red" placeholder="Name as per Aadhaar" />
                    </div>
                    <div>
                        <label className="block text-viren-800 text-sm mb-2 font-semibold">Phone Number</label>
                        <input type="tel" value={phone} onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} onBlur={handleBlur} name="phone" className="w-full bg-viren-50 border p-3 rounded-md outline-none focus:border-viren-red" placeholder="10-digit mobile" />
                    </div>
                </div>
                <div>
                    <label className="block text-viren-800 text-sm mb-2 font-semibold flex justify-between">
                        <span>Aadhaar Number</span>
                        {isCheckingUser && <Loader2 className="animate-spin w-4 h-4" />}
                    </label>
                    <input type="text" value={aadhaar} onChange={handleAadhaarChange} onBlur={handleBlur} name="aadhaar" className="w-full bg-viren-50 border p-3 rounded-md outline-none focus:border-viren-red" placeholder="0000 0000 0000" />
                    {existingUserFound && <p className="text-red-500 text-xs mt-1">Aadhaar already registered. Please login.</p>}
                </div>
                <div>
                    <label className="block text-viren-800 text-sm mb-2 font-semibold">Display Photo for Pass</label>
                    <div className="flex items-center gap-4">
                        <div onClick={() => profilePhotoInputRef.current?.click()} className="w-24 h-24 border-2 border-dashed border-viren-300 rounded-lg flex items-center justify-center cursor-pointer overflow-hidden bg-viren-50 relative">
                            {profilePhoto ? <img src={profilePhoto} className="w-full h-full object-cover" /> : <UserCircle className="text-viren-300 w-12 h-12" />}
                            {compressing && <div className="absolute inset-0 bg-white/80 flex items-center justify-center"><Loader2 className="animate-spin" /></div>}
                        </div>
                        <input type="file" ref={profilePhotoInputRef} onChange={handleProfilePhotoUpload} accept="image/png, image/jpeg, image/webp" className="hidden" />
                        <button onClick={() => profilePhotoInputRef.current?.click()} className="text-viren-red text-sm font-bold flex items-center gap-2"><ImageIcon size={16} /> Select Gallery Photo</button>
                    </div>
                </div>
                <button onClick={handleNext} disabled={!fullName || !phone || aadhaar.length < 14 || !profilePhoto || existingUserFound || compressing} className="btn-viren-filled w-full mt-4 disabled:opacity-50">Continue to Identity Match</button>
            </div>
        )}

        {currentStep === 1 && (
             <div className="space-y-8">
                <div className="text-center">
                    <h3 className="text-2xl font-bold text-viren-950 font-serif">Biometric Identity Verification</h3>
                    <p className="text-viren-600 text-sm mt-1">Our AI will match your live face with your Aadhaar photo.</p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                        <h4 className="font-bold text-viren-800 flex items-center gap-2 text-sm"><Camera size={16}/> 1. Live Selfie Capture</h4>
                        <div className="aspect-[4/5] bg-black rounded-lg overflow-hidden relative border-2 border-viren-200">
                            {!selfie ? (
                                <>
                                    <Webcam 
                                        audio={false} 
                                        ref={webcamRef} 
                                        screenshotFormat="image/jpeg"
                                        videoConstraints={{ facingMode: "user" }}
                                        className="w-full h-full object-cover" 
                                        onUserMediaError={() => setCameraError(true)} 
                                    />
                                    <div className="absolute inset-0 pointer-events-none border-[16px] border-black/40 flex items-center justify-center">
                                        <div className="w-48 h-64 border-2 border-white/80 rounded-[50%]"></div>
                                    </div>
                                    <button onClick={capture} className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white text-viren-950 p-3 rounded-full shadow-xl hover:scale-110 transition-transform"><Camera size={24} /></button>
                                </>
                            ) : (
                                <div className="relative h-full">
                                    <img src={selfie} className="w-full h-full object-cover" />
                                    <button onClick={() => {setSelfie(null); setIsAiVerified(false);}} className="absolute top-2 right-2 bg-black/60 text-white p-2 rounded-full"><RefreshCw size={16}/></button>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="space-y-4">
                        <h4 className="font-bold text-viren-800 flex items-center gap-2 text-sm"><FileText size={16}/> 2. Aadhaar Upload (Any Format)</h4>
                        <div onClick={() => aadhaarInputRef.current?.click()} className="aspect-[4/5] border-2 border-dashed border-viren-300 rounded-lg flex flex-col items-center justify-center cursor-pointer bg-viren-50 overflow-hidden relative transition-colors hover:bg-viren-100">
                            {aadhaarFile ? (
                                <div className="relative w-full h-full flex flex-col items-center justify-center">
                                    {aadhaarFile.startsWith('data:application/pdf') ? (
                                        <div className="text-center p-4">
                                            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-lg flex items-center justify-center mx-auto mb-2">
                                                <FileType size={32} />
                                            </div>
                                            <p className="text-xs font-bold text-viren-900 break-all px-2 line-clamp-2">{aadhaarFileName}</p>
                                            <p className="text-[10px] text-viren-500 mt-1 uppercase font-bold">PDF Document</p>
                                        </div>
                                    ) : (
                                        <img src={aadhaarFile} className="w-full h-full object-contain p-2" />
                                    )}
                                    <div className="absolute top-2 right-2">
                                        <div className="bg-black/60 text-white p-2 rounded-full">
                                            <RefreshCw size={14} />
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-center p-6">
                                    <Upload className="mx-auto mb-2 text-viren-400" size={32} />
                                    <p className="text-xs font-bold text-viren-600">Upload Aadhaar</p>
                                    <p className="text-[10px] text-viren-400 mt-1">PDF, JPG, PNG, HEIC Supported</p>
                                </div>
                            )}
                            <input 
                                type="file" 
                                ref={aadhaarInputRef} 
                                onChange={handleAadhaarUpload} 
                                accept="image/png,image/jpeg,image/webp,image/heic,image/heif,application/pdf" 
                                className="hidden" 
                            />
                            {compressing && <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-10"><div className="text-center"><Loader2 className="animate-spin mx-auto text-viren-red" /><p className="text-xs font-bold text-viren-950 mt-2">Processing...</p></div></div>}
                        </div>
                    </div>
                </div>

                <div className="bg-viren-50 p-6 rounded-lg border border-viren-200 relative overflow-hidden">
                    {/* AI VERIFICATION LOADING OVERLAY */}
                    <AnimatePresence>
                        {aiVerifying && (
                            <motion.div 
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="absolute inset-0 bg-white/95 z-10 flex flex-col items-center justify-center backdrop-blur-sm"
                            >
                                <div className="w-20 h-20 text-viren-950 mb-4">
                                    <Logo animated={true} />
                                </div>
                                <h4 className="font-bold text-viren-950 text-lg animate-pulse">AI Verification in Progress</h4>
                                <p className="text-viren-500 text-xs mt-1">Analyzing document and matching face...</p>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {!isAiVerified ? (
                        <div className="flex flex-col items-center gap-4">
                            {verificationError && (
                                <div className="w-full p-4 bg-red-50 border border-red-200 text-red-600 text-xs rounded flex gap-2 items-start">
                                    <AlertCircle size={16} className="shrink-0" />
                                    <p>{verificationError}</p>
                                </div>
                            )}
                            <button 
                                onClick={performAiVerification} 
                                disabled={!selfie || !aadhaarFile || aiVerifying || compressing} 
                                className={`w-full py-4 rounded-md font-bold flex items-center justify-center gap-3 transition-all ${(!selfie || !aadhaarFile) ? 'bg-gray-200 text-gray-500' : 'bg-viren-950 text-white shadow-lg hover:bg-black'}`}
                            >
                                {aiVerifying ? 'Processing...' : <><Scan size={20}/> Verify Identity with AI</>}
                            </button>
                        </div>
                    ) : (
                        <div className="text-center py-2 animate-fade-in">
                            <div className="flex items-center justify-center gap-2 text-green-700 font-bold text-lg mb-2">
                                <ShieldCheck size={28} /> AI Verification Match
                            </div>
                            <p className="text-xs text-viren-600">Your live face successfully matched with your official document.</p>
                            
                            {qualityWarning && (
                                <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded text-left flex gap-2">
                                    <Eye className="text-yellow-600 shrink-0" size={16} />
                                    <p className="text-xs text-yellow-800">{qualityWarning}</p>
                                </div>
                            )}

                            <button onClick={handleNext} className="btn-viren-filled w-full mt-6 flex items-center justify-center gap-2">Proceed to Payment <ArrowRight size={18} /></button>
                        </div>
                    )}
                </div>
             </div>
        )}

        {currentStep === 2 && (
            <div className="space-y-6">
                <h3 className="text-2xl font-bold text-viren-950 font-serif">Select Your Passes</h3>
                <div className="grid grid-cols-2 gap-4">
                    <div onClick={() => setTicketType(TicketType.MALE)} className={`p-6 border-2 cursor-pointer transition-all rounded-lg ${ticketType === TicketType.MALE ? 'border-viren-red bg-viren-redbg ring-2 ring-viren-red/20' : 'border-viren-200 bg-white'}`}>
                        <h4 className="font-bold text-viren-950">Male Pass</h4>
                        <p className="text-viren-red font-bold text-xl mt-1">₹{prices.MALE_PASS}</p>
                    </div>
                    <div onClick={() => setTicketType(TicketType.FEMALE)} className={`p-6 border-2 cursor-pointer transition-all rounded-lg ${ticketType === TicketType.FEMALE ? 'border-viren-red bg-viren-redbg ring-2 ring-viren-red/20' : 'border-viren-200 bg-white'}`}>
                        <h4 className="font-bold text-viren-950">Female Pass</h4>
                        <p className="text-viren-red font-bold text-xl mt-1">₹{prices.FEMALE_PASS}</p>
                    </div>
                </div>
                <div>
                    <label className="block text-viren-800 text-sm mb-2 font-semibold">Parking Requirements</label>
                    <select value={parkingType} onChange={e => {setParkingType(e.target.value as ParkingType); setParkingCount(0);}} className="w-full bg-viren-50 border border-viren-200 p-3 rounded-md outline-none focus:border-viren-red">
                        <option value={ParkingType.NONE}>No Parking Needed</option>
                        <option value={ParkingType.TWO_WHEELER}>Two Wheeler (₹{prices.TWO_WHEELER}/Vehicle)</option>
                        <option value={ParkingType.FOUR_WHEELER}>Four Wheeler (₹{prices.FOUR_WHEELER}/Vehicle)</option>
                    </select>
                </div>
                {parkingType !== ParkingType.NONE && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
                        <label className="block text-viren-800 text-sm mb-2 font-semibold">Number of Vehicles</label>
                        <input type="number" min="1" max={parkingType === ParkingType.TWO_WHEELER ? PARKING_LIMITS.TWO_WHEELER : PARKING_LIMITS.FOUR_WHEELER} value={parkingCount} onChange={e => setParkingCount(Math.min(parseInt(e.target.value) || 0, 5))} className="w-full bg-viren-50 border border-viren-200 p-3 rounded-md" />
                    </motion.div>
                )}
                <button onClick={handleNext} className="btn-viren-filled w-full mt-4 shadow-lg">Final Review & Checkout</button>
            </div>
        )}

        {currentStep === 3 && (
            <div className="space-y-6">
                <h3 className="text-2xl font-bold text-viren-950 font-serif">Order Summary</h3>
                <div className="bg-viren-50 p-6 rounded-lg border border-viren-200">
                    <div className="flex justify-between py-2 border-b border-viren-200/50">
                        <span className="text-viren-700 font-medium">Pass Type:</span>
                        <span className="font-bold text-viren-950">{ticketType}</span>
                    </div>
                    {parkingType !== ParkingType.NONE && (
                        <div className="flex justify-between py-2 border-b border-viren-200/50">
                            <span className="text-viren-700 font-medium">Parking ({parkingCount} Unit):</span>
                            <span className="font-bold text-viren-950">₹{parkingCount * (parkingType === ParkingType.TWO_WHEELER ? prices.TWO_WHEELER : prices.FOUR_WHEELER)}</span>
                        </div>
                    )}
                    <div className="flex justify-between py-4 mt-2">
                        <span className="text-xl font-bold text-viren-950">Total Payable:</span>
                        <span className="text-2xl font-bold text-viren-red">₹{calculateTotal()}</span>
                    </div>
                </div>

                {apiError && (
                    <div className="p-4 bg-red-50 border border-red-200 text-red-600 rounded-lg flex items-start gap-2">
                        <AlertCircle className="shrink-0 mt-0.5" size={18} />
                        <p className="text-sm font-medium">{apiError}</p>
                    </div>
                )}
                
                <div className="flex items-start gap-3 p-4 bg-viren-50 border border-viren-200 rounded-md">
                    <input type="checkbox" id="terms" checked={agreedToTerms} onChange={e => setAgreedToTerms(e.target.checked)} className="mt-1 w-4 h-4 text-viren-red rounded" />
                    <label htmlFor="terms" className="text-xs text-viren-700 leading-relaxed cursor-pointer">
                        I confirm that the uploaded identity images are authentic and belong to me. I agree to the <button type="button" onClick={() => setShowTermsModal(true)} className="text-viren-950 font-bold underline">Terms of Entry</button>.
                    </label>
                </div>

                <button onClick={() => setShowConfirmation(true)} disabled={!agreedToTerms || paymentProcessing} className="btn-viren-filled w-full py-4 flex flex-col items-center justify-center gap-1 shadow-2xl h-auto disabled:opacity-50">
                    <span className="flex items-center gap-2 text-lg">Secure Checkout <ShieldCheck size={20}/></span>
                    <span className="text-[10px] opacity-70 uppercase tracking-widest font-bold">Encrypted Transaction</span>
                </button>
            </div>
        )}
      </motion.div>
    </div>

    {/* Confirmation Modal */}
    <AnimatePresence>
        {showConfirmation && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
                <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-lg p-8 max-w-sm w-full shadow-2xl">
                    <h3 className="text-xl font-bold text-viren-950 flex items-center gap-2 mb-4 font-serif">Confirm & Pay</h3>
                    <div className="bg-viren-50 p-4 rounded mb-6 text-sm">
                        <p className="flex justify-between mb-2"><span>Payable Amount:</span> <span className="font-bold text-viren-red">₹{calculateTotal()}</span></p>
                        <p className="text-[10px] text-viren-500 italic">By clicking pay, you will be redirected to the secure gateway.</p>
                    </div>
                    <div className="flex gap-3">
                        <button onClick={() => setShowConfirmation(false)} className="flex-1 py-3 text-viren-600 font-bold">Cancel</button>
                        <button onClick={handlePayment} className="flex-1 btn-viren-filled py-3">Pay Now</button>
                    </div>
                </motion.div>
            </div>
        )}
    </AnimatePresence>

    {/* Terms Modal */}
    <AnimatePresence>
        {showTermsModal && (
            <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
                <motion.div initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="bg-white rounded-lg max-w-lg w-full shadow-2xl flex flex-col max-h-[80vh]">
                    <div className="p-4 border-b flex justify-between items-center bg-viren-950 text-white rounded-t-lg">
                        <h3 className="font-bold">Terms & Conditions</h3>
                        <button onClick={() => setShowTermsModal(false)}><X size={20}/></button>
                    </div>
                    <div className="p-6 overflow-y-auto text-sm space-y-4">
                        <p className="font-bold text-viren-red">1. Mandatory Identity Check</p>
                        <p>Our AI face recognition system ensures that the pass holder is the same individual as the Aadhaar card holder. Discrepancies will lead to entry denial without refund.</p>
                        <p className="font-bold text-viren-red">2. Dress Code</p>
                        <p>Traditional Gujarati attire is mandatory for all participants. Management reserves the right to deny entry for dress code violations.</p>
                        <p className="font-bold text-viren-red">3. Non-Transferable</p>
                        <p>Digital passes are locked to your biometric ID and Aadhaar number. They cannot be sold or transferred.</p>
                    </div>
                    <div className="p-4 border-t text-right">
                        <button onClick={() => setShowTermsModal(false)} className="btn-viren-filled px-6 py-2">Close</button>
                    </div>
                </motion.div>
            </div>
        )}
    </AnimatePresence>
    </>
  );
};