import Link from "next/link";

export default function HomePage() {
  return (
    <section>
      <h1>Subjects</h1>
      <p>Open a subject to start learning.</p>
      <ul>
        <li><Link href="/subjects/1">Sample Subject (id: 1)</Link></li>
      </ul>
    </section>
  );
}
