import { Router } from "express";
import { pool } from "../../config/db.js";
import { authMiddleware } from "../../middleware/authMiddleware.js";

const router = Router();

router.get("/me", authMiddleware, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const [rows] = await pool.query("SELECT id, email, name, created_at, updated_at FROM users WHERE id = ?", [userId]);
    const user = (rows as any[])[0];
    if (!user) {
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "User not found" } });
    }
    res.json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
});

export default router;
