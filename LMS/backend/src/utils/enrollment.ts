import { pool } from "../config/db.js";

export async function isUserEnrolledInSubject(userId: number, subjectId: number) {
  const [rows] = await pool.query(
    "SELECT 1 as ok FROM enrollments WHERE user_id = ? AND subject_id = ? LIMIT 1",
    [userId, subjectId]
  );
  return (rows as any[]).length > 0;
}
