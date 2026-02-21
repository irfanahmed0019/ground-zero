import Database from "better-sqlite3";
import { randomUUID } from "crypto";

const db = new Database("./lan.db");

db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS camps (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    location TEXT NOT NULL,
    capacity INTEGER NOT NULL,
    occupancy INTEGER DEFAULT 0,
    status TEXT DEFAULT 'OPERATIONAL',
    lead TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS shipments (
    id TEXT PRIMARY KEY,
    tracking_id TEXT NOT NULL,
    origin TEXT NOT NULL,
    destination TEXT NOT NULL,
    resource TEXT NOT NULL,
    quantity TEXT NOT NULL,
    urgency TEXT DEFAULT 'MEDIUM',
    status TEXT DEFAULT 'IN_TRANSIT',
    vehicle_id TEXT,
    weight REAL,
    eta TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS inventory (
    id TEXT PRIMARY KEY,
    camp_id TEXT,
    item_name TEXT NOT NULL,
    category TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    unit TEXT DEFAULT 'units',
    min_threshold INTEGER DEFAULT 0,
    is_critical INTEGER DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    action TEXT NOT NULL,
    actor_name TEXT,
    details TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS change_log (
    id TEXT PRIMARY KEY,
    table_name TEXT NOT NULL,
    operation TEXT NOT NULL,
    payload TEXT NOT NULL,
    created_at TEXT NOT NULL,
    synced_at TEXT
  );
`);

function now() {
  return new Date().toISOString();
}

function seedIfEmpty() {
  const count = db.prepare("SELECT COUNT(1) as count FROM camps").get().count;
  if (count > 0) return;

  const insertCamp = db.prepare(`
    INSERT INTO camps (id, name, location, capacity, occupancy, status, lead, created_at, updated_at)
    VALUES (@id, @name, @location, @capacity, @occupancy, @status, @lead, @created_at, @updated_at)
  `);

  insertCamp.run({
    id: randomUUID(),
    name: "Blue Bay Hub",
    location: "Coastal Zone A",
    capacity: 1500,
    occupancy: 1240,
    status: "OPERATIONAL",
    lead: "Sarah Jenkins",
    created_at: now(),
    updated_at: now(),
  });

  insertCamp.run({
    id: randomUUID(),
    name: "Riverdale Center",
    location: "Central Basin",
    capacity: 900,
    occupancy: 850,
    status: "CRITICAL",
    lead: "Nathan Park",
    created_at: now(),
    updated_at: now(),
  });

  const insertShipment = db.prepare(`
    INSERT INTO shipments (id, tracking_id, origin, destination, resource, quantity, urgency, status, vehicle_id, weight, eta, created_at, updated_at)
    VALUES (@id, @tracking_id, @origin, @destination, @resource, @quantity, @urgency, @status, @vehicle_id, @weight, @eta, @created_at, @updated_at)
  `);

  insertShipment.run({
    id: randomUUID(),
    tracking_id: "HQ-SHIP-7721",
    origin: "North Depot",
    destination: "Blue Bay Hub",
    resource: "Medical Supplies",
    quantity: "300",
    urgency: "HIGH",
    status: "IN_TRANSIT",
    vehicle_id: "TRK-204",
    weight: 1200,
    eta: "2h",
    created_at: now(),
    updated_at: now(),
  });

  const insertInventory = db.prepare(`
    INSERT INTO inventory (id, camp_id, item_name, category, quantity, unit, min_threshold, is_critical, created_at, updated_at)
    VALUES (@id, @camp_id, @item_name, @category, @quantity, @unit, @min_threshold, @is_critical, @created_at, @updated_at)
  `);

  insertInventory.run({
    id: randomUUID(),
    camp_id: null,
    item_name: "Water Bottles",
    category: "Hydration",
    quantity: 5000,
    unit: "units",
    min_threshold: 1200,
    is_critical: 0,
    created_at: now(),
    updated_at: now(),
  });

  const insertLog = db.prepare(`
    INSERT INTO audit_logs (id, entity_type, entity_id, action, actor_name, details, created_at)
    VALUES (@id, @entity_type, @entity_id, @action, @actor_name, @details, @created_at)
  `);

  insertLog.run({
    id: randomUUID(),
    entity_type: "system",
    entity_id: "LAN",
    action: "LAN_MODE_READY",
    actor_name: "LAN Ops",
    details: "LAN database initialized.",
    created_at: now(),
  });
}

function logChange(tableName, operation, payload) {
  const stmt = db.prepare(`
    INSERT INTO change_log (id, table_name, operation, payload, created_at)
    VALUES (@id, @table_name, @operation, @payload, @created_at)
  `);
  stmt.run({
    id: randomUUID(),
    table_name: tableName,
    operation,
    payload: JSON.stringify(payload),
    created_at: now(),
  });
}

export { db, now, seedIfEmpty, logChange };
