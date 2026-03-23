import { Router } from "express";
import { z } from "zod";
import { pool } from "../../config/db.js";
import { authMiddleware } from "../../middleware/authMiddleware.js";
import { isVideoLocked } from "../../utils/ordering.js";
import { isUserEnrolledInSubject } from "../../utils/enrollment.js";

const router = Router();

const updateSchema = z.object({
  last_position_seconds: z.number().int().min(0),
  is_completed: z.boolean().optional()
});

router.get("/subjects/:subjectId", authMiddleware, async (req, res, next) => {
  try {
    const subjectId = Number(req.params.subjectId);
    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ success: false, error: { code: "INVALID_SUBJECT_ID", message: "Invalid subject id" } });
    }
    const userId = req.user!.id;
    if (!(await isUserEnrolledInSubject(userId, subjectId))) {
      return res.status(403).json({ success: false, error: { code: "NOT_ENROLLED", message: "User not enrolled in subject" } });
    }

    const [summaryRows] = await pool.query(
      `SELECT COUNT(v.id) as total_videos,
              SUM(CASE WHEN COALESCE(vp.is_completed, 0) = 1 THEN 1 ELSE 0 END) as completed_videos
       FROM sections s
       JOIN videos v ON v.section_id = s.id
       LEFT JOIN video_progress vp ON vp.video_id = v.id AND vp.user_id = ?
       WHERE s.subject_id = ?`,
      [userId, subjectId]
    );
    const summary = (summaryRows as any[])[0];
    const total = Number(summary.total_videos ?? 0);
    const completed = Number(summary.completed_videos ?? 0);
    const percent = total === 0 ? 0 : Number(((completed / total) * 100).toFixed(2));

    const [lastRows] = await pool.query(
      `SELECT vp.video_id as last_video_id, vp.last_position_seconds
       FROM video_progress vp
       JOIN videos v ON v.id = vp.video_id
       JOIN sections s ON s.id = v.section_id
       WHERE vp.user_id = ? AND s.subject_id = ?
       ORDER BY vp.updated_at DESC
       LIMIT 1`,
      [userId, subjectId]
    );
    const last = (lastRows as any[])[0];

    res.json({
      success: true,
      data: {
        total_videos: total,
        completed_videos: completed,
        percent_complete: percent,
        last_video_id: last?.last_video_id ?? null,
        last_position_seconds: last?.last_position_seconds ?? null
      }
    });
  } catch (error) {
    next(error);
  }
});

router.get("/videos/:videoId", authMiddleware, async (req, res, next) => {
  try {
    const videoId = Number(req.params.videoId);
    if (!Number.isInteger(videoId) || videoId <= 0) {
      return res.status(400).json({ success: false, error: { code: "INVALID_VIDEO_ID", message: "Invalid video id" } });
    }
    const userId = req.user!.id;
    const [subjectRows] = await pool.query(
      `SELECT s.subject_id
       FROM videos v
       JOIN sections s ON s.id = v.section_id
       WHERE v.id = ?`,
      [videoId]
    );
    const subjectId = (subjectRows as any[])[0]?.subject_id as number | undefined;
    if (subjectId && !(await isUserEnrolledInSubject(userId, Number(subjectId)))) {
      return res.status(403).json({ success: false, error: { code: "NOT_ENROLLED", message: "User not enrolled in subject" } });
    }
    const [rows] = await pool.query(
      "SELECT last_position_seconds, is_completed FROM video_progress WHERE user_id = ? AND video_id = ?",
      [userId, videoId]
    );
    const row = (rows as any[])[0];
    res.json({
      success: true,
      data: {
        last_position_seconds: row?.last_position_seconds ?? 0,
        is_completed: Boolean(row?.is_completed ?? false)
      }
    });
  } catch (error) {
    next(error);
  }
});

router.post("/videos/:videoId", authMiddleware, async (req, res, next) => {
  try {
    const videoId = Number(req.params.videoId);
    if (!Number.isInteger(videoId) || videoId <= 0) {
      return res.status(400).json({ success: false, error: { code: "INVALID_VIDEO_ID", message: "Invalid video id" } });
    }
    const userId = req.user!.id;
    const payload = updateSchema.parse(req.body);

    const [videoRows] = await pool.query("SELECT duration_seconds FROM videos WHERE id = ?", [videoId]);
    const video = (videoRows as any[])[0];
    if (!video) return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Video not found" } });
    const [subjectRows] = await pool.query(
      `SELECT s.subject_id
       FROM videos v
       JOIN sections s ON s.id = v.section_id
       WHERE v.id = ?`,
      [videoId]
    );
    const subjectId = (subjectRows as any[])[0]?.subject_id as number | undefined;
    if (subjectId && !(await isUserEnrolledInSubject(userId, Number(subjectId)))) {
      return res.status(403).json({ success: false, error: { code: "NOT_ENROLLED", message: "User not enrolled in subject" } });
    }

    const [orderRows] = await pool.query(
      `SELECT v.id, COALESCE(vp.is_completed, 0) as is_completed
       FROM videos current_video
       JOIN sections current_section ON current_section.id = current_video.section_id
       JOIN sections s ON s.subject_id = current_section.subject_id
       JOIN videos v ON v.section_id = s.id
       LEFT JOIN video_progress vp ON vp.video_id = v.id AND vp.user_id = ?
       WHERE current_video.id = ?
       ORDER BY s.order_index, s.id, v.order_index, v.id`,
      [userId, videoId]
    );
    const ordered = (orderRows as any[]).map((r) => ({ id: Number(r.id), is_completed: Boolean(r.is_completed) }));
    if (isVideoLocked(ordered, videoId)) {
      return res.status(403).json({ success: false, error: { code: "VIDEO_LOCKED", message: "Complete previous video" } });
    }

    let position = payload.last_position_seconds;
    if (video.duration_seconds != null) {
      position = Math.min(position, Number(video.duration_seconds));
    }

    const completed = payload.is_completed === true;
    await pool.query(
      `INSERT INTO video_progress (user_id, video_id, last_position_seconds, is_completed, completed_at)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         last_position_seconds = GREATEST(last_position_seconds, VALUES(last_position_seconds)),
         is_completed = GREATEST(is_completed, VALUES(is_completed)),
         completed_at = CASE
           WHEN VALUES(is_completed) = 1 AND completed_at IS NULL THEN VALUES(completed_at)
           ELSE completed_at
         END,
         updated_at = NOW()`,
      [userId, videoId, position, completed ? 1 : 0, completed ? new Date() : null]
    );

    res.json({ success: true, data: { video_id: videoId, last_position_seconds: position, is_completed: completed } });
  } catch (error) {
    next(error);
  }
});

export default router;
