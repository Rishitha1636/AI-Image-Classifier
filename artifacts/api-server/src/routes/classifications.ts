import { Router } from "express";
import { db, classificationsTable } from "@workspace/db";
import { desc, count, avg, max, sql } from "drizzle-orm";
import {
  SaveClassificationBody,
  ListClassificationsQueryParams,
  ListClassificationFrequencyQueryParams,
} from "@workspace/api-zod";

const router = Router();

const mockDb: any[] = [];
let mockId = 1;

router.post("/save", async (req, res) => {
  const parsed = SaveClassificationBody.safeParse(req.body);
  if (!parsed.success) {
    req.log.warn({ errors: parsed.error.issues }, "Invalid request body for /save");
    res.status(400).json({
      error: "validation_error",
      message: "Invalid request body",
    });
    return;
  }

  const { image, prediction, confidence } = parsed.data;

  try {
    let insertedId;
    if (db) {
      const [inserted] = await db
        .insert(classificationsTable)
        .values({ image, prediction, confidence })
        .returning({ id: classificationsTable.id });
      insertedId = inserted.id;
    } else {
      insertedId = mockId++;
      mockDb.push({ id: insertedId, image, prediction, confidence, createdAt: new Date() });
    }

    req.log.info({ id: insertedId, prediction }, "Classification saved");

    res.status(201).json({
      success: true,
      id: insertedId,
      message: "Classification saved successfully",
    });
  } catch (err) {
    req.log.error({ err }, "Failed to save classification");
    res.status(500).json({
      error: "internal_error",
      message: "Failed to save classification",
    });
  }
});

router.get("/classifications", async (req, res) => {
  const query = ListClassificationsQueryParams.safeParse(req.query);
  const limit = query.success ? (query.data.limit ?? 10) : 10;
  const offset = query.success ? (query.data.offset ?? 0) : 0;

  try {
    if (db) {
      const [rows, totalRow] = await Promise.all([
        db
          .select({
            id: classificationsTable.id,
            image: classificationsTable.image,
            prediction: classificationsTable.prediction,
            confidence: classificationsTable.confidence,
            createdAt: classificationsTable.createdAt,
          })
          .from(classificationsTable)
          .orderBy(desc(classificationsTable.createdAt))
          .limit(limit)
          .offset(offset),
        db.select({ value: count() }).from(classificationsTable),
      ]);

      const total = totalRow[0]?.value ?? 0;

      res.json({
        classifications: rows.map((r) => ({
          ...r,
          createdAt: r.createdAt.toISOString(),
        })),
        total,
      });
    } else {
      const rows = mockDb.slice().reverse().slice(offset, offset + limit);
      res.json({
        classifications: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
        total: mockDb.length,
      });
    }
  } catch (err) {
    req.log.error({ err }, "Failed to list classifications");
    res.status(500).json({
      error: "internal_error",
      message: "Failed to fetch classifications",
    });
  }
});

router.get("/classifications/frequency", async (req, res) => {
  const query = ListClassificationFrequencyQueryParams.safeParse(req.query);
  const limit = query.success ? (query.data.limit ?? 50) : 50;

  try {
    if (db) {
      const countCol = count().as("count");
      const avgCol = avg(classificationsTable.confidence).as("avg_conf");
      const lastSeenCol = max(classificationsTable.createdAt).as("last_seen");

      const [rows, distinctRow, totalRow] = await Promise.all([
        db
          .select({
            prediction: classificationsTable.prediction,
            count: countCol,
            averageConfidence: avgCol,
            lastSeen: lastSeenCol,
          })
          .from(classificationsTable)
          .groupBy(classificationsTable.prediction)
          .orderBy(desc(countCol), desc(lastSeenCol))
          .limit(limit),
        db
          .select({
            value: sql<number>`count(distinct ${classificationsTable.prediction})`,
          })
          .from(classificationsTable),
        db.select({ value: count() }).from(classificationsTable),
      ]);

      res.json({
        items: rows.map((r) => ({
          prediction: r.prediction,
          count: Number(r.count),
          averageConfidence:
            r.averageConfidence == null ? 0 : Number(r.averageConfidence),
          lastSeen:
            r.lastSeen instanceof Date
              ? r.lastSeen.toISOString()
              : new Date(r.lastSeen as unknown as string).toISOString(),
        })),
        totalDistinct: Number(distinctRow[0]?.value ?? 0),
        totalClassifications: Number(totalRow[0]?.value ?? 0),
      });
    } else {
      const tally = new Map();
      for (const row of mockDb) {
        if (!tally.has(row.prediction)) {
           tally.set(row.prediction, { count: 0, sum: 0, lastSeen: row.createdAt });
        }
        const t = tally.get(row.prediction);
        t.count++;
        t.sum += row.confidence;
        if (row.createdAt > t.lastSeen) t.lastSeen = row.createdAt;
      }
      const items = Array.from(tally.entries()).map(([prediction, info]) => ({
        prediction,
        count: info.count,
        averageConfidence: info.sum / info.count,
        lastSeen: info.lastSeen.toISOString()
      })).sort((a, b) => b.count - a.count || new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime()).slice(0, limit);
      
      res.json({
        items,
        totalDistinct: tally.size,
        totalClassifications: mockDb.length
      });
    }
  } catch (err) {
    req.log.error({ err }, "Failed to compute frequency");
    res.status(500).json({
      error: "internal_error",
      message: "Failed to compute frequency",
    });
  }
});

export default router;
