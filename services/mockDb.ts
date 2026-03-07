import { User, Booking, TicketType, ParkingType, SystemSettings, DEFAULT_PRICES, AuditLog } from '../types';

const STORAGE_KEY_USERS = 'svar_db_users';
const STORAGE_KEY_BOOKINGS = 'svar_db_bookings';
const STORAGE_KEY_ID_COUNTER = 'svar_db_id_counter';
const STORAGE_KEY_BOOKING_COUNTER = 'svar_db_booking_counter';
const STORAGE_KEY_SETTINGS = 'svar_db_settings';
const STORAGE_KEY_RECENT_LOGIN = 'svar_smart_recent_login';
const STORAGE_KEY_AUDIT_LOGS = 'svar_db_audit_logs';

// CRASH PREVENTION: Robust storage loader
const loadFromStorage = <T>(key: string, defaultVal: T): T => {
  try {
    const stored = localStorage.getItem(key);
    if (!stored) return defaultVal;
    return JSON.parse(stored);
  } catch (e) {
    console.warn(`Error loading ${key} from storage. Resetting to default to prevent crash.`, e);
    return defaultVal;
  }
};

// Helper to save to storage with Self-Healing Quota protection
const saveToStorage = (key: string, data: any): boolean => {
  try {
    const serialized = JSON.stringify(data);
    localStorage.setItem(key, serialized);
    return true;
  } catch (e: any) {
    console.error("Storage quota exceeded or write error", e);
    
    // SELF-HEALING STRATEGY
    if (e.name === 'QuotaExceededError' || e.code === 22 || e.name === 'NS_ERROR_DOM_QUOTA_REACHED') {
        console.warn("Attempting storage cleanup...");
        try {
            // 1. Clear Audit Logs (Least critical)
            localStorage.removeItem(STORAGE_KEY_AUDIT_LOGS);
            auditLogs = [];
            
            // 2. Clear Recent Login
            localStorage.removeItem(STORAGE_KEY_RECENT_LOGIN);

            // 3. Try saving again
            try {
                localStorage.setItem(key, JSON.stringify(data));
                console.log("Storage recovered after cleanup.");
                return true;
            } catch(retryErr) {
                console.error("Critical Storage Failure: Unable to save data even after cleanup.", retryErr);
                return false;
            }
        } catch (cleanupError) {
             console.error("Cleanup failed", cleanupError);
             return false;
        }
    }
    return false;
  }
};

// Initial Data Loading with Crash Safety
let users: User[] = loadFromStorage(STORAGE_KEY_USERS, [
  {
    id: 'SVAR-100',
    fullName: 'Rajesh Gajjar',
    aadhaar: '123456789012',
    phone: '9876543210',
    selfieUrl: 'https://picsum.photos/200/200',
    profilePhotoUrl: 'https://picsum.photos/200/200',
    aadhaarCardUrl: '',
    verified: true,
    createdAt: new Date().toISOString()
  }
]);

let bookings: Booking[] = loadFromStorage(STORAGE_KEY_BOOKINGS, [
  {
    id: 'SVAR-PASS-100',
    userId: 'SVAR-100',
    ticketType: TicketType.MALE,
    parkingType: ParkingType.FOUR_WHEELER,
    parkingCount: 1,
    totalAmount: 1700,
    status: 'CONFIRMED',
    paymentId: 'pay_demo123',
    timestamp: new Date().toISOString()
  }
]);

let auditLogs: AuditLog[] = loadFromStorage(STORAGE_KEY_AUDIT_LOGS, []);

// Ensure settings always have defaults merged to prevent crash on missing keys
const storedSettings = loadFromStorage<Partial<SystemSettings>>(STORAGE_KEY_SETTINGS, {});
let settings: SystemSettings = {
    parkingFull: storedSettings.parkingFull ?? false,
    lastAnnouncement: storedSettings.lastAnnouncement ?? "Welcome to SVAR 2026. Please maintain discipline.",
    lastAnnouncementTime: storedSettings.lastAnnouncementTime ?? new Date().toISOString(),
    registrationOpen: storedSettings.registrationOpen ?? true,
    eventStartDate: storedSettings.eventStartDate ?? "2026-10-15T18:00",
    eventEndDate: storedSettings.eventEndDate ?? "2026-10-24T23:59",
    prices: { ...DEFAULT_PRICES, ...storedSettings.prices }
};

let idCounter = loadFromStorage(STORAGE_KEY_ID_COUNTER, 100);
let bookingCounter = loadFromStorage(STORAGE_KEY_BOOKING_COUNTER, 100);

export const mockDb = {
  logAction: async (action: string, details: string, adminId: string = 'ADMIN'): Promise<void> => {
      return new Promise(resolve => {
          auditLogs = loadFromStorage(STORAGE_KEY_AUDIT_LOGS, auditLogs);
          const newLog: AuditLog = {
              id: Date.now().toString(),
              action,
              details,
              timestamp: new Date().toISOString(),
              adminId
          };
          auditLogs.unshift(newLog); 
          // Optimization: Keep logs strictly limited to 50 to save space
          if (auditLogs.length > 50) auditLogs = auditLogs.slice(0, 50);
          
          saveToStorage(STORAGE_KEY_AUDIT_LOGS, auditLogs);
          resolve();
      });
  },

  getAuditLogs: async (): Promise<AuditLog[]> => {
      return new Promise(resolve => {
          auditLogs = loadFromStorage(STORAGE_KEY_AUDIT_LOGS, auditLogs);
          resolve([...auditLogs]);
      });
  },

  checkUserExists: async (aadhaar: string): Promise<boolean> => {
      return new Promise(resolve => {
          try {
             const cleanAadhaar = aadhaar.replace(/\s/g, '');
             const currentUsers = loadFromStorage<User[]>(STORAGE_KEY_USERS, users);
             const exists = currentUsers.some(u => u.aadhaar === cleanAadhaar);
             resolve(exists);
          } catch(e) {
             console.error("DB check failed", e);
             resolve(false); 
          }
      });
  },

  createUser: async (user: Omit<User, 'id' | 'createdAt' | 'verified'>): Promise<User> => {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        try {
            // Reload latest users to avoid race conditions (in a real app this is handled by DB)
            users = loadFromStorage(STORAGE_KEY_USERS, users);
            
            const cleanAadhaar = user.aadhaar.replace(/\s/g, '');
            const existingUser = users.find(u => u.aadhaar === cleanAadhaar);
            
            if (existingUser) {
                // Update existing user
                existingUser.fullName = user.fullName;
                existingUser.phone = user.phone;
                existingUser.selfieUrl = user.selfieUrl;
                if (user.profilePhotoUrl) existingUser.profilePhotoUrl = user.profilePhotoUrl;
                existingUser.aadhaarCardUrl = user.aadhaarCardUrl;
                
                if (saveToStorage(STORAGE_KEY_USERS, users)) {
                    resolve(existingUser);
                } else {
                    reject(new Error("Storage Full: Could not update user data. Clear browser cache."));
                }
                return;
            }

            idCounter = loadFromStorage(STORAGE_KEY_ID_COUNTER, idCounter);
            idCounter++;
            saveToStorage(STORAGE_KEY_ID_COUNTER, idCounter);
            
            const newId = `SVAR-${idCounter}`;
            
            const newUser: User = {
            ...user,
            aadhaar: cleanAadhaar,
            id: newId,
            verified: false, 
            createdAt: new Date().toISOString()
            };
            
            // Optimistic update
            users.push(newUser);
            
            if (saveToStorage(STORAGE_KEY_USERS, users)) {
                resolve(newUser);
            } else {
                // Rollback
                users.pop();
                reject(new Error("Storage Full: Registration failed. Please free up space on your device."));
            }
        } catch (e) {
            console.error("Create user failed", e);
            reject(new Error("System Error: Unable to process registration."));
        }
      }, 300);
    });
  },

  createBooking: async (booking: Omit<Booking, 'id' | 'timestamp' | 'status'> & { verified?: boolean }): Promise<Booking> => {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        try {
            bookings = loadFromStorage(STORAGE_KEY_BOOKINGS, bookings);
            bookingCounter = loadFromStorage(STORAGE_KEY_BOOKING_COUNTER, bookingCounter);
            
            bookingCounter++;
            
            const newBookingId = `SVAR-PASS-${bookingCounter}`;
            const isPaid = !!booking.paymentId;

            const newBooking: Booking = {
            id: newBookingId,
            userId: booking.userId,
            ticketType: booking.ticketType,
            parkingType: booking.parkingType,
            parkingCount: booking.parkingCount,
            totalAmount: booking.totalAmount,
            paymentId: booking.paymentId,
            signature: booking.signature,
            status: isPaid ? 'CONFIRMED' : 'PENDING',
            timestamp: new Date().toISOString()
            };
            
            const existingBookingIndex = bookings.findIndex(b => b.userId === booking.userId);
            let success = false;

            if (existingBookingIndex !== -1) {
                if (bookings[existingBookingIndex].status !== 'CONFIRMED') {
                    bookings[existingBookingIndex] = newBooking;
                    success = saveToStorage(STORAGE_KEY_BOOKINGS, bookings);
                } else {
                    resolve(bookings[existingBookingIndex]);
                    return;
                }
            } else {
                bookings.push(newBooking);
                success = saveToStorage(STORAGE_KEY_BOOKINGS, bookings);
                saveToStorage(STORAGE_KEY_BOOKING_COUNTER, bookingCounter); // Only increment if push likely to succeed
            }
            
            if (success) {
                if (isPaid) {
                    users = loadFromStorage(STORAGE_KEY_USERS, users);
                    const userIndex = users.findIndex(u => u.id === booking.userId);
                    if (userIndex !== -1) {
                        users[userIndex].verified = true;
                        saveToStorage(STORAGE_KEY_USERS, users);
                    }
                }
                resolve(newBooking);
            } else {
                reject(new Error("Storage Full: Could not save booking."));
            }
        } catch(e) {
             console.error("Booking creation failed", e);
             reject(new Error("Local Database Error: Unable to save booking."));
        }
      }, 300);
    });
  },

  getUsers: async (): Promise<User[]> => {
    return new Promise(resolve => {
        users = loadFromStorage(STORAGE_KEY_USERS, users);
        resolve([...users]);
    });
  },

  getUserById: async (id: string): Promise<User | undefined> => {
    return new Promise(resolve => {
        users = loadFromStorage(STORAGE_KEY_USERS, users);
        resolve(users.find(u => u.id === id));
    });
  },

  loginUser: async (aadhaar: string): Promise<User | undefined> => {
    return new Promise(resolve => {
        try {
            const cleanAadhaar = aadhaar.replace(/\s/g, '');
            users = loadFromStorage(STORAGE_KEY_USERS, users);
            const user = users.find(u => u.aadhaar === cleanAadhaar);
            
            if (user) {
                try {
                    saveToStorage(STORAGE_KEY_RECENT_LOGIN, { name: user.fullName, aadhaar: user.aadhaar });
                } catch(e) {}
            }
            resolve(user);
        } catch(e) {
            console.error("Login failed", e);
            resolve(undefined);
        }
    });
  },

  getRecentLogin: (): { name: string, aadhaar: string } | null => {
      return loadFromStorage(STORAGE_KEY_RECENT_LOGIN, null);
  },

  getBookings: async (): Promise<Booking[]> => {
    return new Promise(resolve => {
        bookings = loadFromStorage(STORAGE_KEY_BOOKINGS, bookings);
        resolve([...bookings]);
    });
  },

  updateUserVerification: async (userId: string, status: boolean): Promise<void> => {
    return new Promise(resolve => {
      users = loadFromStorage(STORAGE_KEY_USERS, users);
      users = users.map(u => u.id === userId ? { ...u, verified: status } : u);
      saveToStorage(STORAGE_KEY_USERS, users);
      mockDb.logAction("UPDATE_VERIFICATION", `User ${userId} verified: ${status}`);
      resolve();
    });
  },

  getSettings: async (): Promise<SystemSettings> => {
    return new Promise(resolve => {
        const freshSettings = loadFromStorage<Partial<SystemSettings>>(STORAGE_KEY_SETTINGS, {});
        const merged: SystemSettings = {
            parkingFull: freshSettings.parkingFull ?? settings.parkingFull,
            lastAnnouncement: freshSettings.lastAnnouncement ?? settings.lastAnnouncement,
            lastAnnouncementTime: freshSettings.lastAnnouncementTime ?? settings.lastAnnouncementTime,
            registrationOpen: freshSettings.registrationOpen ?? settings.registrationOpen,
            eventStartDate: freshSettings.eventStartDate ?? settings.eventStartDate,
            eventEndDate: freshSettings.eventEndDate ?? settings.eventEndDate,
            prices: { ...DEFAULT_PRICES, ...freshSettings.prices }
        };
        settings = merged;
        resolve(settings);
    });
  },

  updateSettings: async (newSettings: Partial<SystemSettings>): Promise<SystemSettings> => {
      return new Promise(resolve => {
          settings = { ...settings, ...newSettings };
          saveToStorage(STORAGE_KEY_SETTINGS, settings);
          mockDb.logAction("UPDATE_SETTINGS", `Updated settings keys: ${Object.keys(newSettings).join(', ')}`);
          resolve(settings);
      });
  },

  getSmartAnalytics: async () => {
      return new Promise<{predictedFootfall: number, peakTime: string}>(resolve => {
          bookings = loadFromStorage(STORAGE_KEY_BOOKINGS, bookings);
          const totalBookings = bookings.length;
          const predicted = Math.floor(totalBookings * 1.5) + 100; 
          resolve({
              predictedFootfall: predicted,
              peakTime: '09:30 PM'
          });
      });
  }
};
