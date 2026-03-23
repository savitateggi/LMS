import { Router } from "express";
import { pool } from "../../config/db.js";
import { authMiddleware } from "../../middleware/authMiddleware.js";
import { getAdjacentVideoIds, isVideoLocked } from "../../utils/ordering.js";
import { isUserEnrolledInSubject } from "../../utils/enrollment.js";

const router = Router();

router.get("/:videoId", authMiddleware, async (req, res, next) => {
  try {
    const videoId = Number(req.params.videoId);
    if (!Number.isInteger(videoId) || videoId <= 0) {
      return res.status(400).json({ success: false, error: { code: "INVALID_VIDEO_ID", message: "Invalid video id" } });
    }
    const userId = req.user!.id;

    const [metaRows] = await pool.query(
      `SELECT v.id, v.title, v.description, v.youtube_url, v.order_index, v.duration_seconds,
              s.id as section_id, s.title as section_title,
              sb.id as subject_id, sb.title as subject_title
       FROM videos v
       JOIN sections s ON s.id = v.section_id
       JOIN subjects sb ON sb.id = s.subject_id
       WHERE v.id = ?`,
      [videoId]
    );
    const meta = (metaRows as any[])[0];
    if (!meta) return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Video not found" } });
    if (!(await isUserEnrolledInSubject(userId, Number(meta.subject_id)))) {
      return res.status(403).json({ success: false, error: { code: "NOT_ENROLLED", message: "User not enrolled in subject" } });
    }

    const [rows] = await pool.query(
      `SELECT v.id, COALESCE(vp.is_completed, 0) as is_completed
       FROM sections s
       JOIN videos v ON v.section_id = s.id
       LEFT JOIN video_progress vp ON vp.video_id = v.id AND vp.user_id = ?
       WHERE s.subject_id = ?
       ORDER BY s.order_index, s.id, v.order_index, v.id`,
      [userId, meta.subject_id]
    );
    const ordered = (rows as any[]).map((r) => ({ id: Number(r.id), is_completed: Boolean(r.is_completed) }));
    const adjacent = getAdjacentVideoIds(ordered, videoId);
    const locked = isVideoLocked(ordered, videoId);

    res.json({
      success: true,
      data: {
        ...meta,
        previous_video_id: adjacent.previous_video_id,
        next_video_id: adjacent.next_video_id,
        locked,
        unlock_reason: locked ? "Complete previous video" : null
      }
    });
  } catch (error) {
    next(error);
  }
});

export default router;
