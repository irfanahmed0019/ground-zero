import express from "express";
import cors from "cors";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { randomUUID } from "crypto";
import { db, now, seedIfEmpty, logChange } from "./db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

seedIfEmpty();

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", mode: "lan" });
});

app.get("/api/camps", (req, res) => {
  const rows = db.prepare("SELECT * FROM camps ORDER BY created_at ASC").all();
  res.json(rows);
});

app.post("/api/camps", (req, res) => {
  const payload = req.body ?? {};
  const record = {
    id: payload.id ?? randomUUID(),
    name: payload.name,
    location: payload.location,
    capacity: Number(payload.capacity ?? 0),
    occupancy: Number(payload.occupancy ?? 0),
    status: payload.status ?? "OPERATIONAL",
    lead: payload.lead ?? null,
    created_at: payload.created_at ?? now(),
    updated_at: payload.updated_at ?? now(),
  };

  db.prepare(`
    INSERT INTO camps (id, name, location, capacity, occupancy, status, lead, created_at, updated_at)
    VALUES (@id, @name, @location, @capacity, @occupancy, @status, @lead, @created_at, @updated_at)
  `).run(record);

  logChange("camps", "upsert", record);
  res.status(201).json(record);
});

app.get("/api/shipments", (req, res) => {
  const destination = req.query.destination?.toString();
  const rows = destination
    ? db
        .prepare("SELECT * FROM shipments WHERE destination LIKE ? ORDER BY created_at DESC")
        .all(`%${destination}%`)
    : db.prepare("SELECT * FROM shipments ORDER BY created_at DESC").all();
  res.json(rows);
});

app.post("/api/shipments", (req, res) => {
  const payload = req.body ?? {};
  const record = {
    id: payload.id ?? randomUUID(),
    tracking_id: payload.tracking_id,
    origin: payload.origin,
    destination: payload.destination,
    resource: payload.resource,
    quantity: payload.quantity,
    urgency: payload.urgency ?? "MEDIUM",
    status: payload.status ?? "IN_TRANSIT",
    vehicle_id: payload.vehicle_id ?? null,
    weight: payload.weight ?? null,
    eta: payload.eta ?? null,
    created_at: payload.created_at ?? now(),
    updated_at: payload.updated_at ?? now(),
  };

  db.prepare(`
    INSERT INTO shipments (id, tracking_id, origin, destination, resource, quantity, urgency, status, vehicle_id, weight, eta, created_at, updated_at)
    VALUES (@id, @tracking_id, @origin, @destination, @resource, @quantity, @urgency, @status, @vehicle_id, @weight, @eta, @created_at, @updated_at)
  `).run(record);

  logChange("shipments", "upsert", record);
  res.status(201).json(record);
});

app.get("/api/inventory", (req, res) => {
  const campId = req.query.campId?.toString();
  let rows = [];
  if (campId === "null") {
    rows = db.prepare("SELECT * FROM inventory WHERE camp_id IS NULL ORDER BY created_at ASC").all();
  } else if (campId) {
    rows = db.prepare("SELECT * FROM inventory WHERE camp_id = ? ORDER BY created_at ASC").all(campId);
  } else {
    rows = db.prepare("SELECT * FROM inventory ORDER BY created_at ASC").all();
  }
  res.json(rows);
});

app.post("/api/inventory", (req, res) => {
  const payload = req.body ?? {};
  const record = {
    id: payload.id ?? randomUUID(),
    camp_id: payload.camp_id ?? null,
    item_name: payload.item_name,
    category: payload.category,
    quantity: Number(payload.quantity ?? 0),
    unit: payload.unit ?? "units",
    min_threshold: Number(payload.min_threshold ?? 0),
    is_critical: payload.is_critical ? 1 : 0,
    created_at: payload.created_at ?? now(),
    updated_at: payload.updated_at ?? now(),
  };

  db.prepare(`
    INSERT INTO inventory (id, camp_id, item_name, category, quantity, unit, min_threshold, is_critical, created_at, updated_at)
    VALUES (@id, @camp_id, @item_name, @category, @quantity, @unit, @min_threshold, @is_critical, @created_at, @updated_at)
  `).run(record);

  logChange("inventory", "upsert", record);
  res.status(201).json(record);
});

app.get("/api/audit-logs", (req, res) => {
  const limit = Number(req.query.limit ?? 10);
  const rows = db
    .prepare("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?")
    .all(limit);
  res.json(rows);
});

app.get("/api/sync/pending", (req, res) => {
  const rows = db
    .prepare("SELECT * FROM change_log WHERE synced_at IS NULL ORDER BY created_at ASC")
    .all();
  res.json(rows.map((row) => ({
    ...row,
    payload: JSON.parse(row.payload),
  })));
});

app.post("/api/sync/ack", (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
  const stmt = db.prepare("UPDATE change_log SET synced_at = ? WHERE id = ?");
  const tx = db.transaction((items) => {
    const stamp = now();
    for (const id of items) stmt.run(stamp, id);
  });
  tx(ids);
  res.json({ ok: true, count: ids.length });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server });
const clients = new Set();

function broadcastRaw(raw) {
  let delivered = 0;
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(raw);
      delivered += 1;
    }
  });
  return delivered;
}

function broadcastJson(payload) {
  return broadcastRaw(JSON.stringify(payload));
}

wss.on("connection", (ws) => {
  clients.add(ws);
  console.log("Client connected");
  ws.send(JSON.stringify({ type: "system", payload: "LAN connected", connectedCount: clients.size }));
  broadcastJson({ type: "system", payload: "connected_count", connectedCount: clients.size });

  ws.on("message", (message) => {
    const raw = message.toString();

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return;
    }

    if (parsed?.type === "chat") {
      const payload = {
        type: "chat",
        id: parsed.id ?? randomUUID(),
        sender: parsed.sender ?? "Unknown Device",
        role: parsed.role === "camp_manager" ? "camp_manager" : "volunteer",
        message: String(parsed.message ?? ""),
        timestamp: Number(parsed.timestamp ?? Date.now()),
        ...(parsed.channel ? { channel: parsed.channel } : {}),
      };

      console.log("Received message");
      const delivered = broadcastJson(payload);
      console.log(`Broadcasted to ${delivered} clients`);
      return;
    }

    if (parsed?.type === "message" && parsed?.payload) {
      const incoming = parsed.payload ?? {};
      const payload = {
        type: "message",
        payload: {
          id: incoming.id ?? randomUUID(),
          text: String(incoming.text ?? ""),
          sender: incoming.sender ?? "Unknown Device",
          senderRole: incoming.senderRole === "camp_manager" ? "camp_manager" : "volunteer",
          channel: String(incoming.channel ?? "all"),
          campId: String(incoming.campId ?? "camp-demo"),
          priority: incoming.priority === "critical" ? "critical" : "normal",
          createdAt: incoming.createdAt ?? now(),
        },
      };

      console.log("Received message");
      const delivered = broadcastJson(payload);
      console.log(`Broadcasted to ${delivered} clients`);
    }
  });

  ws.on("close", () => {
    clients.delete(ws);
    console.log(`Client disconnected (${clients.size} total)`);
    broadcastJson({ type: "system", payload: "connected_count", connectedCount: clients.size });
  });
});

const distPath = path.join(__dirname, "../dist");
app.use(express.static(distPath));
app.get("*", (req, res) => {
  if (req.path.startsWith("/api")) {
    return res.status(404).json({ error: "Not found" });
  }
  return res.sendFile(path.join(distPath, "index.html"));
});

server.listen(3000, "0.0.0.0", () => {
  console.log("LAN server running on http://0.0.0.0:3000");
});
