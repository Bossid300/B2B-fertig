export interface FreeSpot {
  id: number | string;
  owner_id: number | string;
  title: string;
  spot_date: string;
  description?: string | null;
  time_from?: string | null;
  time_to?: string | null;
  location?: string | null;
  city?: string | null;
  street?: string | null;
  plz?: string | null;
  region?: string | null;
  category?: string | null;
  lat?: number | string | null;
  lng?: number | string | null;
  budget_type?: 'free' | 'fixed' | 'range' | null;
  budget_min?: number | string | null;
  budget_max?: number | string | null;
  duration_info?: string | null;
  capacity?: number | string | null;
  tech_status?: 'available' | 'partial' | 'none' | null;
  tech_notes?: string | null;
  booking_contact_user_id?: number | string | null;
  status?: string;
  created_at?: string;
  updated_at?: string;
}

export type FreeSpotInput = Omit<FreeSpot, 'id'> & { id?: number | string };

export const freeSpotService: {
  saveFreeSpot(freeSpot: FreeSpotInput): Promise<{ success: boolean; id: number }>;
  getFreeSpots(): Promise<FreeSpot[]>;
  updateFreeSpot(freeSpot: FreeSpotInput & { id: number | string }): Promise<{ success: boolean; id: number }>;
  deleteFreeSpot(id: number | string, ownerId: number | string): Promise<{ success: boolean }>;
};
