"use client";

import { useEffect, useState } from "react";
import { ArrowRightLeft, X } from "lucide-react";
import { Button, Label, Select } from "@/components/ui/primitives";

type ClassOption = {
  id: string;
  name: string;
  courseId: string;
  courseName: string;
  deptId: string;
  deptName: string;
};

type PersonInfo = {
  id: string;
  name: string;
  className: string;
  department: string;
  classId?: string | null;
};

type Props = {
  open: boolean;
  person: PersonInfo | null;
  onSuccess: () => void;
  onCancel: () => void;
};

function TransferClassDialog({
  person,
  onSuccess,
  onCancel,
}: {
  person: PersonInfo;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const [allClasses, setAllClasses] = useState<ClassOption[]>([]);
  const [depts, setDepts] = useState<{ id: string; name: string }[]>([]);
  const [courses, setCourses] = useState<{ id: string; name: string; deptId: string }[]>([]);

  const [selectedDeptId, setSelectedDeptId] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");

  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [saving, onCancel]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/academics/hierarchy")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const deptList: { id: string; name: string }[] = [];
        const courseList: { id: string; name: string; deptId: string }[] = [];
        const classList: ClassOption[] = [];

        (data.departments || []).forEach(
          (dept: {
            id: string;
            name: string;
            courses?: Array<{
              id: string;
              name: string;
              classes?: Array<{ id: string; name: string }>;
            }>;
          }) => {
            deptList.push({ id: dept.id, name: dept.name });
            (dept.courses || []).forEach((course) => {
              courseList.push({ id: course.id, name: course.name, deptId: dept.id });
              (course.classes || []).forEach((cls) => {
                classList.push({
                  id: cls.id,
                  name: cls.name,
                  courseId: course.id,
                  courseName: course.name,
                  deptId: dept.id,
                  deptName: dept.name,
                });
              });
            });
          }
        );

        setDepts(deptList);
        setCourses(courseList);
        setAllClasses(classList);

        const current = classList.find((c) => c.id === person.classId);
        if (current) {
          setSelectedDeptId(current.deptId);
          setSelectedCourseId(current.courseId);
          setSelectedClassId(current.id);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Could not load departments and classes.");
      });

    return () => {
      cancelled = true;
    };
  }, [person.classId]);

  const filteredCourses = courses.filter((c) => c.deptId === selectedDeptId);
  const filteredClasses = allClasses.filter((c) => c.courseId === selectedCourseId);

  const selectedClass = allClasses.find((c) => c.id === selectedClassId);
  const isSameClass = selectedClassId === person.classId;
  const canTransfer = Boolean(selectedClassId && !isSameClass && !saving);

  async function handleTransfer() {
    if (!canTransfer) return;
    setSaving(true);
    setError(null);

    try {
      const res = await fetch(`/api/people/${person.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classId: selectedClassId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Transfer failed");
      setDone(true);
      setTimeout(() => {
        onSuccess();
      }, 750);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transfer failed");
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="transfer-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
    >
      <div
        className="absolute inset-0 bg-[#0f1b2d]/45"
        onClick={() => {
          if (!saving) onCancel();
        }}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-md rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-lg)]">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          aria-label="Close transfer modal"
          className="absolute right-4 top-4 rounded-[8px] p-1.5 text-[var(--muted)] transition-colors duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
        >
          <X size={18} strokeWidth={1.75} />
        </button>

        <h2
          id="transfer-modal-title"
          className="font-[family-name:var(--font-display)] text-[18px] font-semibold text-[var(--ink)]"
        >
          Transfer Student
        </h2>
        <p className="mt-1 text-[13px] text-[var(--muted)]">
          Move <span className="font-medium text-[var(--ink)]">{person.name}</span> from{" "}
          <span className="font-medium text-[var(--ink)]">
            {person.className || "Unassigned"}
          </span>{" "}
          to another class.
        </p>

        <div className="mt-5 space-y-3.5">
          <div>
            <Label htmlFor="transfer-dept">Department</Label>
            <Select
              id="transfer-dept"
              value={selectedDeptId}
              onChange={(e) => {
                setSelectedDeptId(e.target.value);
                setSelectedCourseId("");
                setSelectedClassId("");
              }}
            >
              <option value="">Select department</option>
              {depts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <Label htmlFor="transfer-course">Course</Label>
            <Select
              id="transfer-course"
              value={selectedCourseId}
              onChange={(e) => {
                setSelectedCourseId(e.target.value);
                setSelectedClassId("");
              }}
              disabled={!selectedDeptId || filteredCourses.length === 0}
            >
              <option value="">
                {!selectedDeptId
                  ? "Select department first"
                  : filteredCourses.length === 0
                  ? "No courses in department"
                  : "Select course"}
              </option>
              {filteredCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <Label htmlFor="transfer-class">Class</Label>
            <Select
              id="transfer-class"
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              disabled={!selectedCourseId || filteredClasses.length === 0}
            >
              <option value="">
                {!selectedCourseId
                  ? "Select course first"
                  : filteredClasses.length === 0
                  ? "No classes in course"
                  : "Select class"}
              </option>
              {filteredClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {selectedClass && !isSameClass ? (
          <div className="mt-4 rounded-[8px] border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-[13px] text-[var(--ink)]">
            New class:{" "}
            <span className="font-semibold">
              {selectedClass.deptName} / {selectedClass.courseName} / {selectedClass.name}
            </span>
          </div>
        ) : null}

        {isSameClass && selectedClassId ? (
          <p className="mt-3 text-[13px] text-[var(--muted)]">
            Select a different class to transfer.
          </p>
        ) : null}

        {error ? <p className="mt-3 text-[13px] text-[var(--absent)]">{error}</p> : null}

        {done ? (
          <p className="mt-3 text-[13px] font-medium text-[var(--present)]">
            Student transferred.
          </p>
        ) : null}

        <div className="mt-6 flex justify-end gap-2.5">
          <Button type="button" variant="secondary" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleTransfer}
            disabled={!canTransfer}
            loading={saving}
          >
            <ArrowRightLeft size={15} strokeWidth={1.75} />
            Transfer Student
          </Button>
        </div>
      </div>
    </div>
  );
}

export function TransferClassModal({ open, person, onSuccess, onCancel }: Props) {
  if (!open || !person) return null;
  return (
    <TransferClassDialog
      key={person.id}
      person={person}
      onSuccess={onSuccess}
      onCancel={onCancel}
    />
  );
}
