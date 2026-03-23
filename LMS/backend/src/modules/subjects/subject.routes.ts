import { Router } from "express";
import { z } from "zod";
import { pool } from "../../config/db.js";
import { authMiddleware } from "../../middleware/authMiddleware.js";
import { getFirstUnlockedVideoId, isVideoLocked } from "../../utils/ordering.js";
import { isUserEnrolledInSubject } from "../../utils/enrollment.js";

const router = Router();
const createSubjectSchema = z.object({
  title: z.string().min(2).max(200),
  slug: z.string().min(2).max(220),
  description: z.string().max(5000).optional(),
  is_published: z.boolean().optional()
});
const createSectionSchema = z.object({
  title: z.string().min(2).max(200),
  order_index: z.number().int().min(0)
});
const createVideoSchema = z.object({
  title: z.string().min(2).max(220),
  description: z.string().max(5000).optional(),
  youtube_url: z.string().url(),
  order_index: z.number().int().min(0),
  duration_seconds: z.number().int().positive().optional()
});
const reorderSchema = z.object({
  order_index: z.number().int().min(0)
});

router.get("/", async (req, res, next) => {
  try {
    const page = Number(req.query.page ?? 1);
    const pageSize = Math.min(Number(req.query.pageSize ?? 12), 50);
    const q = String(req.query.q ?? "");
    const offset = (page - 1) * pageSize;

    const like = `%${q}%`;
    const [items] = await pool.query(
      "SELECT id, title, slug, description FROM subjects WHERE is_published = 1 AND (? = '%%' OR title LIKE ?) ORDER BY created_at DESC LIMIT ? OFFSET ?",
      [like, like, pageSize, offset]
    );
    const [countRows] = await pool.query(
      "SELECT COUNT(*) as total FROM subjects WHERE is_published = 1 AND (? = '%%' OR title LIKE ?)",
      [like, like]
    );
    const totalItems = Number((countRows as any[])[0].total ?? 0);
    const totalPages = Math.ceil(totalItems / pageSize);

    res.json({ success: true, data: { items, pagination: { page, pageSize, totalItems, totalPages } } });
  } catch (error) {
    next(error);
  }
});

router.post("/", authMiddleware, async (req, res, next) => {
  try {
    const payload = createSubjectSchema.parse(req.body);
    const [result] = await pool.query(
      `INSERT INTO subjects (title, slug, description, is_published)
       VALUES (?, ?, ?, ?)`,
      [payload.title, payload.slug, payload.description ?? null, payload.is_published ? 1 : 0]
    );
    const subjectId = (result as any).insertId as number;
    res.status(201).json({
      success: true,
      data: {
        id: subjectId,
        title: payload.title,
        slug: payload.slug,
        description: payload.description ?? null,
        is_published: payload.is_published ?? false
      }
    });
  } catch (error) {
    next(error);
  }
});

router.get("/:subjectId", async (req, res, next) => {
  try {
    const subjectId = Number(req.params.subjectId);
    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ success: false, error: { code: "INVALID_SUBJECT_ID", message: "Invalid subject id" } });
    }
    const [rows] = await pool.query("SELECT id, title, slug, description, is_published FROM subjects WHERE id = ?", [subjectId]);
    const subject = (rows as any[])[0];
    if (!subject) return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Subject not found" } });
    res.json({ success: true, data: subject });
  } catch (error) {
    next(error);
  }
});

router.get("/:subjectId/tree", authMiddleware, async (req, res, next) => {
  try {
    const subjectId = Number(req.params.subjectId);
    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ success: false, error: { code: "INVALID_SUBJECT_ID", message: "Invalid subject id" } });
    }
    const userId = req.user!.id;
    const [subjectRows] = await pool.query("SELECT id, title FROM subjects WHERE id = ?", [subjectId]);
    const subject = (subjectRows as any[])[0];
    if (!subject) return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Subject not found" } });
    if (!(await isUserEnrolledInSubject(userId, subjectId))) {
      return res.status(403).json({ success: false, error: { code: "NOT_ENROLLED", message: "User not enrolled in subject" } });
    }

    const [rows] = await pool.query(
      `SELECT s.id as section_id, s.title as section_title, s.order_index as section_order,
              v.id as video_id, v.title as video_title, v.order_index as video_order,
              COALESCE(vp.is_completed, 0) as is_completed
       FROM sections s
       JOIN videos v ON v.section_id = s.id
       LEFT JOIN video_progress vp ON vp.video_id = v.id AND vp.user_id = ?
       WHERE s.subject_id = ?
       ORDER BY s.order_index ASC, s.id ASC, v.order_index ASC, v.id ASC`,
      [userId, subjectId]
    );

    const sectionsMap = new Map<number, any>();
    const orderedVideos = rows as any[];
    const orderState = orderedVideos.map((x) => ({ id: x.video_id as number, is_completed: Boolean(x.is_completed) }));
    orderedVideos.forEach((r) => {
      const locked = isVideoLocked(orderState, r.video_id);
      const section = sectionsMap.get(r.section_id) ?? {
        id: r.section_id,
        title: r.section_title,
        order_index: r.section_order,
        videos: []
      };
      section.videos.push({
        id: r.video_id,
        title: r.video_title,
        order_index: r.video_order,
        is_completed: Boolean(r.is_completed),
        locked
      });
      sectionsMap.set(r.section_id, section);
    });

    res.json({ id: subject.id, title: subject.title, sections: Array.from(sectionsMap.values()) });
  } catch (error) {
    next(error);
  }
});

router.get("/:subjectId/first-video", authMiddleware, async (req, res, next) => {
  try {
    const subjectId = Number(req.params.subjectId);
    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ success: false, error: { code: "INVALID_SUBJECT_ID", message: "Invalid subject id" } });
    }
    const userId = req.user!.id;
    if (!(await isUserEnrolledInSubject(userId, subjectId))) {
      return res.status(403).json({ success: false, error: { code: "NOT_ENROLLED", message: "User not enrolled in subject" } });
    }
    const [rows] = await pool.query(
      `SELECT v.id, COALESCE(vp.is_completed, 0) as is_completed
       FROM sections s
       JOIN videos v ON v.section_id = s.id
       LEFT JOIN video_progress vp ON vp.user_id = ? AND vp.video_id = v.id
       WHERE s.subject_id = ?
       ORDER BY s.order_index, s.id, v.order_index, v.id`,
      [userId, subjectId]
    );
    const videos = (rows as any[]).map((r) => ({ id: Number(r.id), is_completed: Boolean(r.is_completed) }));
    const firstUnlocked = getFirstUnlockedVideoId(videos);
    res.json({ success: true, data: { video_id: firstUnlocked } });
  } catch (error) {
    next(error);
  }
});

router.post("/:subjectId/enroll", authMiddleware, async (req, res, next) => {
  try {
    const subjectId = Number(req.params.subjectId);
    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ success: false, error: { code: "INVALID_SUBJECT_ID", message: "Invalid subject id" } });
    }
    const userId = req.user!.id;
    await pool.query(
      `INSERT INTO enrollments (user_id, subject_id)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE user_id = user_id`,
      [userId, subjectId]
    );
    res.status(201).json({ success: true, data: { enrolled: true, subject_id: subjectId } });
  } catch (error) {
    next(error);
  }
});

router.post("/:subjectId/sections", authMiddleware, async (req, res, next) => {
  try {
    const subjectId = Number(req.params.subjectId);
    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ success: false, error: { code: "INVALID_SUBJECT_ID", message: "Invalid subject id" } });
    }
    const payload = createSectionSchema.parse(req.body);
    const [exists] = await pool.query("SELECT id FROM subjects WHERE id = ?", [subjectId]);
    if ((exists as any[]).length === 0) {
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Subject not found" } });
    }
    const [result] = await pool.query(
      "INSERT INTO sections (subject_id, title, order_index) VALUES (?, ?, ?)",
      [subjectId, payload.title, payload.order_index]
    );
    res.status(201).json({
      success: true,
      data: { id: (result as any).insertId, subject_id: subjectId, title: payload.title, order_index: payload.order_index }
    });
  } catch (error) {
    next(error);
  }
});

router.patch("/sections/:sectionId/order", authMiddleware, async (req, res, next) => {
  try {
    const sectionId = Number(req.params.sectionId);
    if (!Number.isInteger(sectionId) || sectionId <= 0) {
      return res.status(400).json({ success: false, error: { code: "INVALID_SECTION_ID", message: "Invalid section id" } });
    }
    const payload = reorderSchema.parse(req.body);
    const [result] = await pool.query("UPDATE sections SET order_index = ? WHERE id = ?", [payload.order_index, sectionId]);
    if ((result as any).affectedRows === 0) {
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Section not found" } });
    }
    res.json({ success: true, data: { id: sectionId, order_index: payload.order_index } });
  } catch (error) {
    next(error);
  }
});

router.post("/sections/:sectionId/videos", authMiddleware, async (req, res, next) => {
  try {
    const sectionId = Number(req.params.sectionId);
    if (!Number.isInteger(sectionId) || sectionId <= 0) {
      return res.status(400).json({ success: false, error: { code: "INVALID_SECTION_ID", message: "Invalid section id" } });
    }
    const payload = createVideoSchema.parse(req.body);
    const [exists] = await pool.query("SELECT id FROM sections WHERE id = ?", [sectionId]);
    if ((exists as any[]).length === 0) {
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Section not found" } });
    }
    const [result] = await pool.query(
      `INSERT INTO videos (section_id, title, description, youtube_url, order_index, duration_seconds)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        sectionId,
        payload.title,
        payload.description ?? null,
        payload.youtube_url,
        payload.order_index,
        payload.duration_seconds ?? null
      ]
    );
    res.status(201).json({
      success: true,
      data: {
        id: (result as any).insertId,
        section_id: sectionId,
        title: payload.title,
        order_index: payload.order_index
      }
    });
  } catch (error) {
    next(error);
  }
});

router.patch("/videos/:videoId/order", authMiddleware, async (req, res, next) => {
  try {
    const videoId = Number(req.params.videoId);
    if (!Number.isInteger(videoId) || videoId <= 0) {
      return res.status(400).json({ success: false, error: { code: "INVALID_VIDEO_ID", message: "Invalid video id" } });
    }
    const payload = reorderSchema.parse(req.body);
    const [result] = await pool.query("UPDATE videos SET order_index = ? WHERE id = ?", [payload.order_index, videoId]);
    if ((result as any).affectedRows === 0) {
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Video not found" } });
    }
    res.json({ success: true, data: { id: videoId, order_index: payload.order_index } });
  } catch (error) {
    next(error);
  }
});

export default router;
