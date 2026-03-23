"use client";

import Link from "next/link";

type TreeVideo = { id: number; title: string; order_index: number; is_completed: boolean; locked: boolean };
type TreeSection = { id: number; title: string; order_index: number; videos: TreeVideo[] };

export default function SubjectSidebar({ subjectId, sections }: { subjectId: string; sections: TreeSection[] }) {
  return (
    <aside style={{ width: 320, background: "#fff", borderRight: "1px solid #e5e7eb", padding: "1rem" }}>
      {sections.map((section) => (
        <div key={section.id} style={{ marginBottom: 16 }}>
          <h4>{section.title}</h4>
          <ul>
            {section.videos.map((video) => (
              <li key={video.id}>
                <Link href={`/subjects/${subjectId}/video/${video.id}`}>
                  {video.is_completed ? "✓ " : video.locked ? "🔒 " : "▶ "}
                  {video.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </aside>
  );
}
