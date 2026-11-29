export type UserRole = "PATIENT" | "PHARMACY" | "ADMIN";

export interface AuthUser {
  id: number;
  email: string;
  role: UserRole;
  phone_number?: string;
}

export interface DrugProduct {
  id: number;
  nafdac_reg_no: string;
  brand_name: string;
  generic_name: string;
  dosage_form: string;
  strength: string;
  manufacturer: string;
  importer: string;
  is_rx_only: boolean;
  status: "ACTIVE" | "RECALLED" | "EXPIRED";
  recall_reason?: string;
}

export type VerifyOutcome =
  | "VERIFIED"
  | "RECALLED"
  | "EXPIRED"
  | "SEARCH_MATCHES"
  | "UNRECOGNIZED";

export interface VerifyResponse {
  outcome: VerifyOutcome;
  match_type: string;
  query_entered?: string;
  drug: DrugProduct | null;
  matches: DrugProduct[];
  disclaimer: string;
}

export interface NearbyPharmacyItem {
  pharmacy_id: number;
  name: string;
  address: string;
  city: string;
  state: string;
  latitude: string;
  longitude: string;
  distance_km: number;
  is_verified_stockist: boolean;
  stock_status: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
  quantity: number;
  unit_price: string | null;
  stock_updated_at: string;
  stale_warning: boolean;
}

export interface NearbyPharmaciesResponse {
  drug: {
    id: number;
    brand_name: string;
    nafdac_reg_no: string;
  };
  radius_km: number;
  count: number;
  results: NearbyPharmacyItem[];
}