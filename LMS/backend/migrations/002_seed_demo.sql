INSERT INTO subjects (title, slug, description, is_published)
VALUES
  ("Math Foundations", "math-foundations", "Core math basics and progression demo.", 1);

SET @subject_id = LAST_INSERT_ID();

INSERT INTO sections (subject_id, title, order_index)
VALUES
  (@subject_id, "Introduction", 1),
  (@subject_id, "Core Concepts", 2);

SET @section_1 = (SELECT id FROM sections WHERE subject_id = @subject_id AND order_index = 1 LIMIT 1);
SET @section_2 = (SELECT id FROM sections WHERE subject_id = @subject_id AND order_index = 2 LIMIT 1);

INSERT INTO videos (section_id, title, description, youtube_url, order_index, duration_seconds)
VALUES
  (@section_1, "Welcome", "Course intro", "https://www.youtube.com/watch?v=dQw4w9WgXcQ", 1, 210),
  (@section_1, "Numbers", "Understanding number systems", "https://www.youtube.com/watch?v=aqz-KE-bpKQ", 2, 320),
  (@section_2, "Equations", "Simple equations", "https://www.youtube.com/watch?v=ysz5S6PUM-U", 1, 410),
  (@section_2, "Word Problems", "Applied practice", "https://www.youtube.com/watch?v=jNQXAC9IVRw", 2, 500);
