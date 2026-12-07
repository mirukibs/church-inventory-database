export const USER_ROLES = [
  'ADMIN',
  'INVENTORY_MANAGER',
  'DEPARTMENT_LEAD',
  'STOREKEEPER',
  'AUDITOR',
  'VIEWER',
] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const TRACKING_METHODS = ['INDIVIDUAL', 'QUANTITY'] as const;
export type TrackingMethod = (typeof TRACKING_METHODS)[number];

export const CONDITIONS = ['GOOD', 'NEEDS_REPAIR', 'BROKEN', 'UNKNOWN'] as const;
export type Condition = (typeof CONDITIONS)[number];

export const EQUIPMENT_STATUSES = [
  'IN_USE',
  'IN_STORAGE',
  'CHECKED_OUT',
  'UNDER_MAINTENANCE',
  'LOST',
  'RETIRED',
  'DISPOSED',
] as const;
export type EquipmentStatus = (typeof EQUIPMENT_STATUSES)[number];

export const OWNERSHIPS = ['CHURCH', 'PERSONAL', 'BORROWED'] as const;
export type Ownership = (typeof OWNERSHIPS)[number];

export const ACQUISITION_SOURCES = [
  'PURCHASE',
  'DONATION',
  'GRANT',
  'MINISTRY_PROJECT',
  'OTHER',
] as const;
export type AcquisitionSource = (typeof ACQUISITION_SOURCES)[number];

export const LOCATION_TYPES = ['CAMPUS', 'BUILDING', 'ROOM', 'STORAGE', 'EXTERNAL'] as const;
export type LocationType = (typeof LOCATION_TYPES)[number];

export const MOVEMENT_TYPES = ['INTERNAL_TRANSFER', 'EXTERNAL_CHECKOUT', 'BORROW_REQUEST'] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export const MOVEMENT_STATUSES = [
  'REQUESTED',
  'APPROVED',
  'CHECKED_OUT',
  'RETURNED',
  'REJECTED',
  'CANCELLED',
] as const;
export type MovementStatus = (typeof MOVEMENT_STATUSES)[number];

export const MAINTENANCE_TYPES = ['CORRECTIVE', 'PREVENTIVE', 'INSPECTION'] as const;
export type MaintenanceType = (typeof MAINTENANCE_TYPES)[number];

export const MAINTENANCE_STATUSES = ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const;
export type MaintenanceStatus = (typeof MAINTENANCE_STATUSES)[number];

export const INCIDENT_TYPES = ['DAMAGE', 'LOSS', 'THEFT', 'MALFUNCTION'] as const;
export type IncidentType = (typeof INCIDENT_TYPES)[number];

export const INCIDENT_STATUSES = ['REPORTED', 'INVESTIGATING', 'RESOLVED', 'CLOSED'] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export const STOCK_MOVEMENT_TYPES = [
  'RECEIPT',
  'ISSUE',
  'RETURN',
  'TRANSFER',
  'ADJUSTMENT',
  'LOSS',
] as const;
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

export interface AuthUser {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  departmentId: string | null;
  personId: string | null;
  isActive: boolean;
}

