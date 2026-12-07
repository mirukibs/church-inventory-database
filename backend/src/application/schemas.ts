import { z } from 'zod';
import {
  ACQUISITION_SOURCES,
  CONDITIONS,
  EQUIPMENT_STATUSES,
  INCIDENT_STATUSES,
  INCIDENT_TYPES,
  LOCATION_TYPES,
  MAINTENANCE_STATUSES,
  MAINTENANCE_TYPES,
  MOVEMENT_TYPES,
  OWNERSHIPS,
  STOCK_MOVEMENT_TYPES,
  TRACKING_METHODS,
  USER_ROLES,
} from '../domain/types.js';

const nullableUuid = z.string().uuid().nullable().optional();
const optionalDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format')
  .nullable()
  .optional();

export const loginSchema = z
  .object({
    email: z.string().email().max(255),
    password: z.string().min(6).max(128),
  })
  .strict();

export const createUserSchema = z
  .object({
    email: z.string().email().max(255),
    password: z.string().min(8).max(128),
    fullName: z.string().min(2).max(255),
    role: z.enum(USER_ROLES),
    departmentId: nullableUuid,
    personId: nullableUuid,
  })
  .strict();

export const updateUserSchema = z
  .object({
    fullName: z.string().min(2).max(255).optional(),
    role: z.enum(USER_ROLES).optional(),
    departmentId: nullableUuid,
    isActive: z.boolean().optional(),
  })
  .strict();

export const equipmentFilterSchema = z.object({
  search: z.string().max(120).optional(),
  departmentId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  locationId: z.string().uuid().optional(),
  condition: z.enum(CONDITIONS).optional(),
  status: z.enum(EQUIPMENT_STATUSES).optional(),
  ownership: z.enum(OWNERSHIPS).optional(),
  includeDisposed: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(25),
});

export const createEquipmentSchema = z
  .object({
    assetNumber: z.string().max(50).optional(),
    assetTag: z.string().max(100).nullable().optional(),
    serialNumber: z.string().max(255).nullable().optional(),
    equipmentName: z.string().min(2).max(255),
    categoryId: z.string().uuid(),
    brand: z.string().max(100).nullable().optional(),
    model: z.string().max(100).nullable().optional(),
    specifications: z.string().max(4000).nullable().optional(),
    trackingMethod: z.enum(TRACKING_METHODS).default('INDIVIDUAL'),
    quantity: z.number().int().positive().default(1),
    condition: z.enum(CONDITIONS).default('GOOD'),
    status: z.enum(EQUIPMENT_STATUSES).nullable().optional(),
    ownership: z.enum(OWNERSHIPS).default('CHURCH'),
    ownerPersonId: nullableUuid,
    departmentId: nullableUuid,
    custodianPersonId: nullableUuid,
    locationId: nullableUuid,
    acquisitionSource: z.enum(ACQUISITION_SOURCES).default('PURCHASE'),
    supplierOrDonor: z.string().max(255).nullable().optional(),
    invoiceReference: z.string().max(100).nullable().optional(),
    fundingSource: z.string().max(150).nullable().optional(),
    purchasePriceTzs: z.number().nonnegative().nullable().optional(),
    purchaseDate: optionalDate,
    warrantyExpiryDate: optionalDate,
    notes: z.string().max(2000).nullable().optional(),
  })
  .strict();

export const updateEquipmentSchema = createEquipmentSchema.partial().strict();

export const bulkEquipmentSchema = z
  .object({
    equipmentIds: z.array(z.string().uuid()).min(1).max(100),
    locationId: nullableUuid,
    departmentId: nullableUuid,
    status: z.enum(EQUIPMENT_STATUSES).optional(),
    condition: z.enum(CONDITIONS).optional(),
  })
  .strict();

export const retireEquipmentSchema = z
  .object({
    targetStatus: z.enum(['RETIRED', 'DISPOSED']),
    reason: z.string().min(3).max(1000),
  })
  .strict();

export const createMovementSchema = z
  .object({
    equipmentId: z.string().uuid(),
    movementType: z.enum(MOVEMENT_TYPES),
    fromLocationId: nullableUuid,
    toLocationId: nullableUuid,
    destinationName: z.string().max(255).nullable().optional(),
    movedByPersonId: z.string().uuid(),
    authorizedByPersonId: nullableUuid,
    purpose: z.string().max(1000).nullable().optional(),
    checkoutDate: optionalDate,
    expectedReturnDate: optionalDate,
    notes: z.string().max(1000).nullable().optional(),
  })
  .strict();

export const approveMovementSchema = z
  .object({
    authorizedByPersonId: nullableUuid,
  })
  .strict();

export const returnMovementSchema = z
  .object({
    conditionIn: z.enum(CONDITIONS).optional(),
    returnLocationId: nullableUuid,
    notes: z.string().max(1000).nullable().optional(),
  })
  .strict();

export const createAssignmentSchema = z
  .object({
    equipmentId: z.string().uuid(),
    departmentId: z.string().uuid(),
    custodianPersonId: nullableUuid,
    notes: z.string().max(1000).nullable().optional(),
  })
  .strict();

export const releaseAssignmentSchema = z
  .object({
    conditionOnRelease: z.enum(CONDITIONS).nullable().optional(),
    notes: z.string().max(1000).nullable().optional(),
  })
  .strict();

export const createMaintenanceSchema = z
  .object({
    equipmentId: z.string().uuid(),
    maintenanceType: z.enum(MAINTENANCE_TYPES).default('CORRECTIVE'),
    status: z.enum(MAINTENANCE_STATUSES).default('IN_PROGRESS'),
    reportedDate: optionalDate,
    scheduledDate: optionalDate,
    problemDescription: z.string().min(3).max(2000),
    diagnosis: z.string().max(2000).nullable().optional(),
    serviceProvider: z.string().max(255).nullable().optional(),
    costTzs: z.number().nonnegative().default(0),
    reportedByPersonId: nullableUuid,
  })
  .strict();

export const completeMaintenanceSchema = z
  .object({
    diagnosis: z.string().max(2000).nullable().optional(),
    workPerformed: z.string().min(2).max(2000),
    serviceProvider: z.string().max(255).nullable().optional(),
    costTzs: z.number().nonnegative().default(0),
    conditionAfter: z.enum(CONDITIONS),
    completedDate: optionalDate,
  })
  .strict();

export const createIncidentSchema = z
  .object({
    equipmentId: z.string().uuid(),
    incidentType: z.enum(INCIDENT_TYPES),
    incidentDate: optionalDate,
    locationId: nullableUuid,
    reportedByPersonId: nullableUuid,
    responsiblePersonId: nullableUuid,
    description: z.string().min(3).max(2000),
    estimatedLossTzs: z.number().nonnegative().nullable().optional(),
  })
  .strict();

export const updateIncidentSchema = z
  .object({
    status: z.enum(INCIDENT_STATUSES).optional(),
    resolutionNotes: z.string().max(2000).nullable().optional(),
    resolvedDate: optionalDate,
    estimatedLossTzs: z.number().nonnegative().nullable().optional(),
  })
  .strict();

export const createConsumableSchema = z
  .object({
    sku: z.string().min(2).max(64),
    itemName: z.string().min(2).max(255),
    categoryId: nullableUuid,
    unitOfMeasure: z.string().min(1).max(50).default('pcs'),
    initialQuantity: z.number().int().nonnegative().default(0),
    reorderLevel: z.number().int().nonnegative().default(5),
    unitCostTzs: z.number().nonnegative().nullable().optional(),
    locationId: nullableUuid,
    departmentId: nullableUuid,
    notes: z.string().max(1000).nullable().optional(),
  })
  .strict();

export const stockMovementSchema = z
  .object({
    movementType: z.enum(STOCK_MOVEMENT_TYPES),
    quantity: z.number().int().refine((v) => v !== 0, 'Quantity must be non-zero'),
    departmentId: nullableUuid,
    personId: nullableUuid,
    referenceNote: z.string().max(1000).nullable().optional(),
  })
  .strict();

export const createLocationSchema = z
  .object({
    name: z.string().min(2).max(255),
    locationType: z.enum(LOCATION_TYPES).default('ROOM'),
    parentLocationId: nullableUuid,
    description: z.string().max(1000).nullable().optional(),
  })
  .strict();

export const createDepartmentSchema = z
  .object({
    code: z.string().max(32).nullable().optional(),
    name: z.string().min(2).max(255),
    description: z.string().max(1000).nullable().optional(),
  })
  .strict();

export const createCategorySchema = z
  .object({
    name: z.string().min(2).max(255),
    parentCategoryId: nullableUuid,
  })
  .strict();

export const createPersonSchema = z
  .object({
    name: z.string().min(2).max(255),
    phoneNumber: z.string().max(50).nullable().optional(),
    email: z.string().email().max(255).nullable().optional(),
  })
  .strict();

