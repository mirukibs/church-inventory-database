export type UserRole =
  | 'ADMIN'
  | 'INVENTORY_MANAGER'
  | 'DEPARTMENT_LEAD'
  | 'STOREKEEPER'
  | 'AUDITOR'
  | 'VIEWER';

export interface AuthUser {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  departmentId: string | null;
  personId: string | null;
  isActive: boolean;
}

export interface EquipmentRow {
  equipment_id: string;
  asset_number: string;
  asset_tag: string | null;
  serial_number: string | null;
  equipment_name: string;
  category_id: string;
  category_name: string | null;
  parent_category_id: string | null;
  parent_category_name: string | null;
  brand: string | null;
  model: string | null;
  specifications: string | null;
  tracking_method: 'INDIVIDUAL' | 'QUANTITY';
  quantity: number;
  condition: 'GOOD' | 'NEEDS_REPAIR' | 'BROKEN' | 'UNKNOWN';
  status:
    | 'IN_USE'
    | 'IN_STORAGE'
    | 'CHECKED_OUT'
    | 'UNDER_MAINTENANCE'
    | 'LOST'
    | 'RETIRED'
    | 'DISPOSED'
    | null;
  ownership: 'CHURCH' | 'PERSONAL' | 'BORROWED';
  owner_person_id: string | null;
  owner_name: string | null;
  department_id: string | null;
  department_name: string | null;
  custodian_person_id: string | null;
  custodian_name: string | null;
  location_id: string | null;
  location_name: string | null;
  location_type: string | null;
  acquisition_source: 'PURCHASE' | 'DONATION' | 'GRANT' | 'MINISTRY_PROJECT' | 'OTHER';
  supplier_or_donor: string | null;
  invoice_reference: string | null;
  funding_source: string | null;
  purchase_price_tzs: string | number | null;
  purchase_date: string | null;
  warranty_expiry_date: string | null;
  notes: string | null;
  retired_at: string | null;
  disposal_reason: string | null;
  is_checked_out: boolean;
  maintenance_count: number;
  total_maintenance_cost_tzs: string | number;
  created_at: string;
  updated_at: string;
}

export interface ReferenceItem {
  departments: { department_id: string; code: string | null; name: string; description: string | null }[];
  locations: {
    location_id: string;
    name: string;
    location_type: string;
    parent_location_id: string | null;
    parent_location_name: string | null;
    description: string | null;
  }[];
  categories: {
    category_id: string;
    name: string;
    parent_category_id: string | null;
    parent_category_name: string | null;
  }[];
  people: { person_id: string; name: string; phone_number: string | null; email: string | null }[];
}

export function formatTzs(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return `TZS ${num.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  return value.slice(0, 10);
}

