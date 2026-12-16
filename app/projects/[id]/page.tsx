import { gate } from "@/lib/auth/gate";
import { allowed } from "@/lib/auth/access";
import { getCurrentSession } from "@/lib/auth/current";
import { getProjectSchedule } from "@/controllers/calendar";
import { getRecordNotes } from "@/controllers/notes";
import { listSubjectEntries } from "@/models/entries";
import { findProject, listEntryMaterials } from "@/models/projects";
import { ProjectProfile } from "@/views/projects/project-profile";

export const dynamic = "force-dynamic";

export default async function ProjectProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const denied = await gate("projects.read");
  if (denied) return denied;
  const { id } = await params;
  const [record, session, materials, showSchedule, notes, records] = await Promise.all([
    findProject(id),
    getCurrentSession(),
    listEntryMaterials(),
    allowed("calendar.read"),
    getRecordNotes("project", id),
    listSubjectEntries("project", id),
  ]);
  const schedule = showSchedule ? await getProjectSchedule(id) : [];
  const admin = session?.role === "OWNER" || session?.role === "SUPER_ADMIN";
  return <ProjectProfile project={record.project} clients={record.clients} entries={record.entries} invoices={record.invoices} materials={materials} admin={admin} schedule={schedule} showSchedule={showSchedule} notes={notes} records={records.entries} />;
}
