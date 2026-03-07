export interface User {
  id: string;
  fullName: string;
  aadhaar: string;
  phone: string; 
  selfieUrl: string;
  profilePhotoUrl?: string; // Photo specifically for the Pass (can be uploaded)
  aadhaarCardUrl: string; 
  verified: boolean;
  createdAt: string;
}

export enum TicketType {
  MALE = 'MALE',
  FEMALE = 'FEMALE'
}

export enum ParkingType {
  TWO_WHEELER = 'TWO_WHEELER',
  FOUR_WHEELER = 'FOUR_WHEELER',
  NONE = 'NONE'
}

export interface Booking {
  id: string;
  userId: string;
  ticketType: TicketType;
  parkingType: ParkingType;
  parkingCount: number;
  totalAmount: number;
  status: 'PENDING' | 'CONFIRMED' | 'REJECTED';
  paymentId?: string;
  signature?: string;
  timestamp: string;
}

export interface PricingStructure {
  MALE_PASS: number;
  FEMALE_PASS: number;
  TWO_WHEELER: number;
  FOUR_WHEELER: number;
}

export interface SystemSettings {
  parkingFull: boolean;
  lastAnnouncement: string;
  lastAnnouncementTime: string;
  registrationOpen: boolean;
  eventStartDate: string;
  eventEndDate: string;
  prices: PricingStructure;
}

export interface AuditLog {
  id: string;
  action: string;
  details: string;
  timestamp: string;
  adminId: string;
}

export const DEFAULT_PRICES: PricingStructure = {
  MALE_PASS: 1500,
  FEMALE_PASS: 500,
  TWO_WHEELER: 50,
  FOUR_WHEELER: 200,
};

export const PARKING_LIMITS = {
  TWO_WHEELER: 5,
  FOUR_WHEELER: 2,
};

export const MASTER_KEY = "GAJJAR SUTHAR";