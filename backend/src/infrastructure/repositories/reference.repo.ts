import { query } from '../db.js';
import type { LocationType } from '../../domain/types.js';

export const referenceRepo = {
  async listLocations() {
    return query(
      `SELECT l.*, p.name AS parent_location_name
       FROM locations l
       LEFT JOIN locations p ON p.location_id = l.parent_location_id
       ORDER BY (l.parent_location_id IS NOT NULL), l.name ASC`,
    );
  },

  async createLocation(input: {
    name: string;
    locationType: LocationType;
    parentLocationId?: string | null;
    description?: string | null;
  }) {
    const rows = await query(
      `INSERT INTO locations (name, location_type, parent_location_id, description)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [input.name, input.locationType, input.parentLocationId ?? null, input.description ?? null],
    );
    return rows[0];
  },

  async listDepartments() {
    return query(`SELECT * FROM departments ORDER BY name ASC`);
  },

  async createDepartment(input: { code?: string | null; name: string; description?: string | null }) {
    const rows = await query(
      `INSERT INTO departments (code, name, description)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [input.code ?? null, input.name, input.description ?? null],
    );
    return rows[0];
  },

  async listCategories() {
    return query(
      `SELECT c.*, p.name AS parent_category_name
       FROM categories c
       LEFT JOIN categories p ON p.category_id = c.parent_category_id
       ORDER BY COALESCE(p.name, c.name), (c.parent_category_id IS NOT NULL), c.name`,
    );
  },

  async createCategory(input: { name: string; parentCategoryId?: string | null }) {
    const rows = await query(
      `INSERT INTO categories (name, parent_category_id)
       VALUES ($1, $2)
       RETURNING *`,
      [input.name, input.parentCategoryId ?? null],
    );
    return rows[0];
  },

  async listPeople() {
    return query(`SELECT * FROM people ORDER BY name ASC`);
  },

  async createPerson(input: { name: string; phoneNumber?: string | null; email?: string | null }) {
    const rows = await query(
      `INSERT INTO people (name, phone_number, email)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [input.name, input.phoneNumber ?? null, input.email ?? null],
    );
    return rows[0];
  },
};

