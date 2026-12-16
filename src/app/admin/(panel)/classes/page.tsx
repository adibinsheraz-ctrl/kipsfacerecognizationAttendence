"use client";

import { useEffect, useState, FormEvent } from "react";
import Link from "next/link";
import {
  FolderPlus,
  Edit2,
  Trash2,
  Plus,
  ArrowRight,
  ArrowRightLeft,
  X,
} from "lucide-react";
import { Button, Card, EmptyState, Input, Label, Skeleton } from "@/components/ui/primitives";
import { ConfirmDeleteModal } from "@/components/ui/ConfirmDeleteModal";
import { TransferIntoClassModal } from "@/components/ui/TransferIntoClassModal";

type ClassItem = {
  id: string;
  name: string;
  _count?: { people: number };
};

type CourseItem = {
  id: string;
  name: string;
  classes: ClassItem[];
};

type DepartmentItem = {
  id: string;
  name: string;
  courses: CourseItem[];
};

export default function ClassesManagementPage() {
  const [departments, setDepartments] = useState<DepartmentItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeModal, setActiveModal] = useState<{
    type: "addDept" | "editDept" | "addCourse" | "editCourse" | "addClass" | "editClass";
    id?: string;
    parentId?: string;
    currentName?: string;
  } | null>(null);

  const [inputName, setInputName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<{
    type: "dept" | "course" | "class";
    id: string;
    name: string;
    consequence: string;
  } | null>(null);

  const [transferTargetClass, setTransferTargetClass] = useState<{
    id: string;
    name: string;
    courseName?: string;
    deptName?: string;
  } | null>(null);

  async function reloadHierarchy() {
    try {
      setLoading(true);
      const res = await fetch("/api/academics/hierarchy");
      const data = await res.json();
      if (res.ok) {
        setDepartments(data.departments || []);
        setError(null);
      } else {
        setError(data.error || "Failed to load departments and classes.");
      }
    } catch {
      setError("Network error while loading academic structure.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/academics/hierarchy")
      .then(async (res) => {
        const data = await res.json();
        if (cancelled) return;
        if (res.ok) {
          setDepartments(data.departments || []);
        } else {
          setError(data.error || "Failed to load departments and classes.");
        }
      })
      .catch(() => {
        if (!cancelled) setError("Network error while loading academic structure.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!activeModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) {
        setActiveModal(null);
        setInputName("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeModal, submitting]);

  function openModal(
    type: "addDept" | "editDept" | "addCourse" | "editCourse" | "addClass" | "editClass",
    id?: string,
    parentId?: string,
    currentName?: string
  ) {
    setActiveModal({ type, id, parentId, currentName });
    setInputName(currentName || "");
    setError(null);
  }

  function closeModal() {
    setActiveModal(null);
    setInputName("");
    setError(null);
  }

  async function handleModalSubmit(e: FormEvent) {
    e.preventDefault();
    if (!activeModal || !inputName.trim()) return;

    setSubmitting(true);
    setError(null);

    try {
      let res: Response | null = null;

      if (activeModal.type === "addDept") {
        res = await fetch("/api/academics/departments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: inputName.trim() }),
        });
      } else if (activeModal.type === "editDept") {
        res = await fetch(`/api/academics/departments/${activeModal.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: inputName.trim() }),
        });
      } else if (activeModal.type === "addCourse") {
        res = await fetch("/api/academics/courses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            departmentId: activeModal.parentId,
            name: inputName.trim(),
          }),
        });
      } else if (activeModal.type === "editCourse") {
        res = await fetch(`/api/academics/courses/${activeModal.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: inputName.trim() }),
        });
      } else if (activeModal.type === "addClass") {
        res = await fetch("/api/academics/classes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            courseId: activeModal.parentId,
            name: inputName.trim(),
          }),
        });
      } else if (activeModal.type === "editClass") {
        res = await fetch(`/api/academics/classes/${activeModal.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: inputName.trim() }),
        });
      }

      if (res && !res.ok) {
        const d = await res.json();
        setError(d.error || "Operation failed");
        return;
      }

      closeModal();
      void reloadHierarchy();
    } catch {
      setError("Server request failed");
    } finally {
      setSubmitting(false);
    }
  }

  function handleDelete(type: "dept" | "course" | "class", id: string, name: string) {
    const consequence =
      type === "dept"
        ? `All courses and classes under "${name}" will also be permanently deleted.`
        : type === "course"
        ? `All classes under "${name}" will also be permanently deleted.`
        : `Students in "${name}" will be unassigned from the class (their profiles remain).`;

    setDeleteTarget({ type, id, name, consequence });
  }

  async function executeDelete() {
    if (!deleteTarget) return;
    const { type, id } = deleteTarget;
    let endpoint = "";
    if (type === "dept") endpoint = `/api/academics/departments/${id}`;
    if (type === "course") endpoint = `/api/academics/courses/${id}`;
    if (type === "class") endpoint = `/api/academics/classes/${id}`;

    const res = await fetch(endpoint, { method: "DELETE" });
    if (!res.ok) {
      const d = await res.json();
      throw new Error(d.error || "Failed to delete item");
    }
    setDeleteTarget(null);
    void reloadHierarchy();
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-[24px] font-semibold leading-tight text-[var(--ink)] sm:text-[36px]">
            Departments &amp; Classes
          </h1>
          <p className="mt-1 text-[15px] text-[var(--muted)]">
            Department / Course / Class structure for campus enrollment
          </p>
        </div>
        <Button onClick={() => openModal("addDept")}>
          <FolderPlus size={16} strokeWidth={1.75} />
          Add Department
        </Button>
      </div>

      {error && !activeModal ? (
        <div className="rounded-[8px] border border-[var(--absent)]/25 bg-[var(--absent-soft)] p-4 text-[13px] text-[var(--absent)]">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : !departments || departments.length === 0 ? (
        <Card>
          <EmptyState
            title="No departments yet"
            description="Create the first department to begin adding courses and classes."
            action={
              <Button onClick={() => openModal("addDept")}>
                <Plus size={15} strokeWidth={1.75} />
                Add Department
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="divide-y divide-[var(--border)]">
          {departments.map((dept, deptIdx) => (
            <section key={dept.id} className={deptIdx === 0 ? "pb-8" : "py-8"}>
              {/* Department Header */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-[family-name:var(--font-display)] text-[24px] font-semibold text-[var(--ink)]">
                    {dept.name}
                  </h2>
                  <p className="text-[13px] text-[var(--muted)] tabular-nums">
                    {dept.courses.length} course{dept.courses.length === 1 ? "" : "s"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => openModal("addCourse", undefined, dept.id)}
                  >
                    <Plus size={14} strokeWidth={1.75} />
                    Add Course
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => openModal("editDept", dept.id, undefined, dept.name)}
                  >
                    <Edit2 size={14} strokeWidth={1.75} />
                    Rename
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-[var(--absent)] hover:bg-[var(--absent-soft)] hover:text-[var(--absent)]"
                    onClick={() => handleDelete("dept", dept.id, dept.name)}
                    aria-label={`Delete ${dept.name}`}
                  >
                    <Trash2 size={14} strokeWidth={1.75} />
                  </Button>
                </div>
              </div>

              {/* Courses */}
              <div className="mt-5 space-y-6">
                {dept.courses.length === 0 ? (
                  <div className="rounded-[12px] border border-dashed border-[var(--border)] bg-[var(--surface)] p-6 text-center text-[15px] text-[var(--muted)]">
                    <p>No courses in {dept.name} yet.</p>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="mt-3"
                      onClick={() => openModal("addCourse", undefined, dept.id)}
                    >
                      <Plus size={14} strokeWidth={1.75} />
                      Add Course
                    </Button>
                  </div>
                ) : (
                  dept.courses.map((course) => (
                    <div
                      key={course.id}
                      className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3.5">
                        <div>
                          <p className="text-[13px] text-[var(--muted)]">
                            {dept.name} / {course.name}
                          </p>
                          <h3 className="font-[family-name:var(--font-display)] text-[18px] font-semibold text-[var(--ink)]">
                            {course.name}
                          </h3>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => openModal("addClass", undefined, course.id)}
                          >
                            <Plus size={14} strokeWidth={1.75} />
                            Add Class
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              openModal("editCourse", course.id, dept.id, course.name)
                            }
                            aria-label={`Rename ${course.name}`}
                          >
                            <Edit2 size={14} strokeWidth={1.75} />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-[var(--absent)] hover:bg-[var(--absent-soft)] hover:text-[var(--absent)]"
                            onClick={() => handleDelete("course", course.id, course.name)}
                            aria-label={`Delete ${course.name}`}
                          >
                            <Trash2 size={14} strokeWidth={1.75} />
                          </Button>
                        </div>
                      </div>

                      <div className="mt-4">
                        {course.classes.length === 0 ? (
                          <p className="text-[13px] text-[var(--muted)]">
                            No classes in {course.name} yet. Click Add Class to create one.
                          </p>
                        ) : (
                          <div className="divide-y divide-[var(--border)]">
                            {course.classes.map((cls) => (
                              <div
                                key={cls.id}
                                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                              >
                                <div className="min-w-0">
                                  <Link
                                    href={`/admin/classes/${cls.id}`}
                                    className="font-[family-name:var(--font-display)] text-[15px] font-semibold text-[var(--ink)] hover:text-[var(--brand)] hover:underline"
                                  >
                                    {cls.name}
                                  </Link>
                                  <p className="text-[13px] text-[var(--muted)] tabular-nums">
                                    {cls._count?.people || 0} student
                                    {(cls._count?.people || 0) === 1 ? "" : "s"}
                                  </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                      setTransferTargetClass({
                                        id: cls.id,
                                        name: cls.name,
                                        courseName: course.name,
                                        deptName: dept.name,
                                      })
                                    }
                                  >
                                    <ArrowRightLeft size={14} strokeWidth={1.75} />
                                    Transfer In
                                  </Button>
                                  <Link href={`/admin/classes/${cls.id}`}>
                                    <Button size="sm" variant="secondary">
                                      Open Class
                                      <ArrowRight size={14} strokeWidth={1.75} />
                                    </Button>
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openModal("editClass", cls.id, course.id, cls.name)
                                    }
                                    className="rounded-[8px] p-1.5 text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
                                    title="Rename class"
                                    aria-label={`Rename ${cls.name}`}
                                  >
                                    <Edit2 size={14} strokeWidth={1.75} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete("class", cls.id, cls.name)}
                                    className="rounded-[8px] p-1.5 text-[var(--muted)] hover:bg-[var(--absent-soft)] hover:text-[var(--absent)]"
                                    title="Delete class"
                                    aria-label={`Delete ${cls.name}`}
                                  >
                                    <Trash2 size={14} strokeWidth={1.75} />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {activeModal ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
        >
          <div
            className="absolute inset-0 bg-[#0f1b2d]/45"
            onClick={() => {
              if (!submitting) closeModal();
            }}
            aria-hidden="true"
          />
          <div className="relative w-full max-w-md rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-lg)]">
            <button
              type="button"
              onClick={closeModal}
              disabled={submitting}
              aria-label="Close modal"
              className="absolute right-4 top-4 rounded-[8px] p-1.5 text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
            >
              <X size={18} strokeWidth={1.75} />
            </button>

            <h3 className="font-[family-name:var(--font-display)] text-[18px] font-semibold text-[var(--ink)]">
              {activeModal.type === "addDept" && "Add Department"}
              {activeModal.type === "editDept" && "Rename Department"}
              {activeModal.type === "addCourse" && "Add Course"}
              {activeModal.type === "editCourse" && "Rename Course"}
              {activeModal.type === "addClass" && "Add Class"}
              {activeModal.type === "editClass" && "Rename Class"}
            </h3>
            <p className="mt-1 text-[13px] text-[var(--muted)]">
              {activeModal.type.includes("Dept") && "Example: Computer Science, Science, Commerce"}
              {activeModal.type.includes("Course") && "Example: ICS, BSc, FSc Pre-Medical"}
              {activeModal.type.includes("Class") && "Example: RCSB1, RCSB2, BSCS-1"}
            </p>

            <form onSubmit={handleModalSubmit} className="mt-4 space-y-4">
              <div>
                <Label htmlFor="itemName">Name</Label>
                <Input
                  id="itemName"
                  value={inputName}
                  onChange={(e) => setInputName(e.target.value)}
                  placeholder="Enter name"
                  autoFocus
                  required
                />
              </div>

              {error ? <p className="text-[13px] text-[var(--absent)]">{error}</p> : null}

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={closeModal}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={submitting}>
                  Save Changes
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmDeleteModal
        open={deleteTarget !== null}
        title={
          deleteTarget?.type === "dept"
            ? "Delete Department"
            : deleteTarget?.type === "course"
            ? "Delete Course"
            : "Delete Class"
        }
        itemName={deleteTarget?.name ?? ""}
        consequence={deleteTarget?.consequence}
        onConfirm={executeDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <TransferIntoClassModal
        open={transferTargetClass !== null}
        targetClass={transferTargetClass}
        onSuccess={() => {
          setTransferTargetClass(null);
          void reloadHierarchy();
        }}
        onCancel={() => setTransferTargetClass(null)}
      />
    </div>
  );
}
