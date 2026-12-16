"use client";

import { ChangeEvent, FormEvent, useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Upload, User, ArrowLeft, Trash2, Crop, RotateCcw } from "lucide-react";
import { Viewfinder } from "@/components/face/Viewfinder";
import { Button, Card, Input, Label, Select, Skeleton } from "@/components/ui/primitives";
import { ConfirmDeleteModal } from "@/components/ui/ConfirmDeleteModal";
import { PhotoCropModal } from "@/components/ui/PhotoCropModal";
import {
  captureThumbnail,
  descriptorToArray,
  useCamera,
  useFaceEngine,
} from "@/lib/face-client";

type HierarchyDept = {
  id: string;
  name: string;
  courses: Array<{
    id: string;
    name: string;
    classes: Array<{ id: string; name: string }>;
  }>;
};

export default function EditPersonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { videoRef, setVideoRef, active, start, stop } = useCamera();
  const { ready, detect } = useFaceEngine();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [recapture, setRecapture] = useState(false);
  const [descriptors, setDescriptors] = useState<number[][]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [faceBox, setFaceBox] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [videoSize, setVideoSize] = useState<{ width: number; height: number } | null>(
    null
  );

  const [isCropperOpen, setIsCropperOpen] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);

  const [hierarchy, setHierarchy] = useState<HierarchyDept[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");

  const [form, setForm] = useState({
    name: "",
    rollNumber: "",
    role: "student",
    active: true,
    thumbnail: null as string | null,
  });

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/academics/hierarchy").then((r) => r.json()),
      fetch(`/api/people/${id}`).then(async (r) => ({ ok: r.ok, data: await r.json() })),
    ])
      .then(([hierarchyData, personResp]) => {
        if (cancelled) return;
        const depts: HierarchyDept[] = hierarchyData.departments || [];
        setHierarchy(depts);

        if (!personResp.ok || !personResp.data?.person) {
          setLoadError(personResp.data?.error || "Profile not found.");
          return;
        }

        const p = personResp.data.person;
        setForm({
          name: p.name,
          rollNumber: p.rollNumber,
          role: p.role,
          active: p.active,
          thumbnail: p.thumbnail,
        });

        let matchedDeptId = "";
        let matchedCourseId = "";
        let matchedClassId = "";

        if (p.classId) {
          for (const d of depts) {
            for (const c of d.courses) {
              const found = c.classes.find((cl) => cl.id === p.classId);
              if (found) {
                matchedDeptId = d.id;
                matchedCourseId = c.id;
                matchedClassId = found.id;
                break;
              }
            }
            if (matchedClassId) break;
          }
        }

        if (!matchedClassId && p.className) {
          for (const d of depts) {
            for (const c of d.courses) {
              const found = c.classes.find((cl) => cl.name === p.className);
              if (found) {
                matchedDeptId = d.id;
                matchedCourseId = c.id;
                matchedClassId = found.id;
                break;
              }
            }
            if (matchedClassId) break;
          }
        }

        if (matchedClassId) {
          setSelectedDeptId(matchedDeptId);
          setSelectedCourseId(matchedCourseId);
          setSelectedClassId(matchedClassId);
        } else if (depts.length > 0) {
          setSelectedDeptId(depts[0].id);
          if (depts[0].courses.length > 0) {
            setSelectedCourseId(depts[0].courses[0].id);
            if (depts[0].courses[0].classes.length > 0) {
              setSelectedClassId(depts[0].courses[0].classes[0].id);
            }
          }
        }
      })
      .catch(() => {
        if (!cancelled) setLoadError("Failed to load profile details.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  function onDeptChange(deptId: string) {
    setSelectedDeptId(deptId);
    const dept = hierarchy.find((d) => d.id === deptId);
    if (dept && dept.courses.length > 0) {
      setSelectedCourseId(dept.courses[0].id);
      if (dept.courses[0].classes.length > 0) {
        setSelectedClassId(dept.courses[0].classes[0].id);
      } else {
        setSelectedClassId("");
      }
    } else {
      setSelectedCourseId("");
      setSelectedClassId("");
    }
  }

  function onCourseChange(courseId: string) {
    setSelectedCourseId(courseId);
    const dept = hierarchy.find((d) => d.id === selectedDeptId);
    const course = dept?.courses.find((c) => c.id === courseId);
    if (course && course.classes.length > 0) {
      setSelectedClassId(course.classes[0].id);
    } else {
      setSelectedClassId("");
    }
  }

  useEffect(() => {
    if (!recapture) return;
    void start();
    return () => stop();
  }, [recapture, start, stop]);

  useEffect(() => {
    if (!recapture || !ready || !active) return;
    let cancelled = false;
    let timer: number;
    const loop = async () => {
      const video = videoRef.current;
      if (cancelled || !video) {
        timer = window.setTimeout(loop, 200);
        return;
      }
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        setVideoSize({ width: video.videoWidth, height: video.videoHeight });
      }
      const d = await detect(video);
      if (!cancelled) setFaceBox(d?.box ?? null);
      timer = window.setTimeout(loop, 180);
    };
    timer = window.setTimeout(loop, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [recapture, ready, active, detect, videoRef]);

  async function captureAngle() {
    if (!videoRef.current || !ready) return;
    setError(null);
    let detection = null;
    for (let i = 0; i < 5; i++) {
      detection = await detect(videoRef.current);
      if (detection) break;
      await new Promise((r) => setTimeout(r, 120));
    }
    if (!detection) {
      setError("No face detected. Center the face and try again.");
      return;
    }
    setDescriptors((d) => [...d, descriptorToArray(detection.descriptor)].slice(0, 5));
    setForm((f) => ({
      ...f,
      thumbnail: captureThumbnail(videoRef.current!),
    }));
  }

  function handlePhotoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCropImageSrc(reader.result as string);
      setIsCropperOpen(true);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  function openCropForCurrentPhoto() {
    if (form.thumbnail) {
      setCropImageSrc(form.thumbnail);
      setIsCropperOpen(true);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (recapture && descriptors.length > 0 && descriptors.length < 3) {
      setError("Capture at least 3 angles to replace face scan data, or reset.");
      return;
    }

    setSaving(true);
    setError(null);

    const currentDept = hierarchy.find((d) => d.id === selectedDeptId);
    const currentCourse = currentDept?.courses.find((c) => c.id === selectedCourseId);
    const currentClass = currentCourse?.classes.find((cl) => cl.id === selectedClassId);

    try {
      const res = await fetch(`/api/people/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          classId: selectedClassId || null,
          className: currentClass?.name || undefined,
          department: currentDept?.name || undefined,
          role: form.role,
          active: form.active,
          thumbnail: form.thumbnail,
          ...(descriptors.length >= 3 ? { descriptors } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Update failed");
        return;
      }
      router.push("/admin/people");
      router.refresh();
    } catch {
      setError("Could not save changes.");
    } finally {
      setSaving(false);
    }
  }

  const currentDeptObj = hierarchy.find((d) => d.id === selectedDeptId);
  const currentCourseList = currentDeptObj?.courses || [];
  const currentCourseObj = currentCourseList.find((c) => c.id === selectedCourseId);
  const currentClassList = currentCourseObj?.classes || [];

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-80" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link
          href="/admin/people"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--muted)] hover:text-[var(--ink)]"
        >
          <ArrowLeft size={15} strokeWidth={1.75} /> Back to People
        </Link>
        <Card className="p-8 text-center text-[15px] text-[var(--absent)]">
          {loadError}
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="border-b border-[var(--border)] pb-5">
        <Link
          href="/admin/people"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--muted)] hover:text-[var(--ink)]"
        >
          <ArrowLeft size={15} strokeWidth={1.75} /> Back to People
        </Link>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-[24px] font-semibold leading-tight text-[var(--ink)] sm:text-[36px]">
          Edit Profile
        </h1>
        <p className="mt-1 text-[15px] text-[var(--muted)]">
          Update details, class assignment, reference photo, or face angles.
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <Label htmlFor="edit-name">Full Name</Label>
            <Input
              id="edit-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>

          <div>
            <Label htmlFor="edit-roll">Roll Number</Label>
            <Input id="edit-roll" value={form.rollNumber} disabled />
          </div>

          <div className="space-y-3 border-y border-[var(--border)] py-4">
            <p className="text-[13px] font-semibold text-[var(--ink)]">Academic Class</p>

            <div>
              <Label htmlFor="dept">Department</Label>
              <Select
                id="dept"
                value={selectedDeptId}
                onChange={(e) => onDeptChange(e.target.value)}
                required
              >
                {hierarchy.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="course">Course</Label>
                <Select
                  id="course"
                  value={selectedCourseId}
                  onChange={(e) => onCourseChange(e.target.value)}
                  required
                >
                  {currentCourseList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <Label htmlFor="class">Class</Label>
                <Select
                  id="class"
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  required
                >
                  {currentClassList.length === 0 ? (
                    <option value="">No classes in this course</option>
                  ) : (
                    currentClassList.map((cl) => (
                      <option key={cl.id} value={cl.id}>
                        {cl.name}
                      </option>
                    ))
                  )}
                </Select>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="edit-role">Role</Label>
              <Select
                id="edit-role"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="student">Student</option>
                <option value="staff">Staff</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="edit-status">Status</Label>
              <Select
                id="edit-status"
                value={form.active ? "active" : "inactive"}
                onChange={(e) => setForm({ ...form, active: e.target.value === "active" })}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </div>
          </div>

          <div className="border-t border-[var(--border)] pt-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[15px] font-medium text-[var(--ink)]">Reference Photo</p>
                <p className="text-[13px] text-[var(--muted)]">
                  Displayed on attendance rosters and kiosk scan results.
                </p>
              </div>
              <label className="cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
                <span className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)]">
                  <Upload size={14} strokeWidth={1.75} />
                  Upload Photo
                </span>
              </label>
            </div>

            <div className="mt-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {form.thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={form.thumbnail}
                    alt=""
                    className="h-12 w-12 rounded-full border border-[var(--border)] object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)]">
                    <User size={20} strokeWidth={1.75} />
                  </div>
                )}
                <p className="text-[13px] text-[var(--muted)]">
                  {form.thumbnail ? "Photo attached" : "No reference photo on file"}
                </p>
              </div>

              {form.thumbnail ? (
                <Button type="button" size="sm" variant="secondary" onClick={openCropForCurrentPhoto}>
                  <Crop size={14} strokeWidth={1.75} />
                  Crop Photo
                </Button>
              ) : null}
            </div>
          </div>

          <div className="border-t border-[var(--border)] pt-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[15px] font-medium text-[var(--ink)]">Face Scan Data</p>
                <p className="text-[13px] text-[var(--muted)]">
                  Re-capture 3 to 5 angles if kiosk recognition misses this person.
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setRecapture((v) => !v)}
              >
                {recapture ? "Hide Camera" : "Re-capture Scan"}
              </Button>
            </div>

            {recapture ? (
              <div className="mt-4 space-y-3">
                <Viewfinder
                  videoRef={setVideoRef}
                  status={faceBox ? "scanning" : "idle"}
                  message={`Captured ${descriptors.length} / 5 angles`}
                  faceBox={faceBox}
                  videoSize={videoSize}
                  loading={!active || !ready}
                />
                <div className="flex items-center justify-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={captureAngle}
                    disabled={!ready || descriptors.length >= 5}
                  >
                    Capture Angle
                  </Button>
                  {descriptors.length > 0 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setDescriptors([])}
                    >
                      <RotateCcw size={13} strokeWidth={1.75} />
                      Reset
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          {error ? <p className="text-[13px] text-[var(--absent)]">{error}</p> : null}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
            <Button type="submit" loading={saving}>
              Save Changes
            </Button>

            <Button
              type="button"
              variant="ghost"
              className="text-[var(--absent)] hover:bg-[var(--absent-soft)] hover:text-[var(--absent)]"
              onClick={() => setShowDeleteModal(true)}
            >
              <Trash2 size={15} strokeWidth={1.75} />
              Delete Permanently
            </Button>
          </div>
        </form>
      </Card>

      <ConfirmDeleteModal
        open={showDeleteModal}
        title="Delete Student"
        itemName={form.name}
        consequence="All face scan data, attendance records, and profile details for this person will be permanently erased."
        onConfirm={async () => {
          const res = await fetch(`/api/people/${id}`, { method: "DELETE" });
          if (!res.ok) {
            const d = await res.json();
            throw new Error(d.error || "Delete failed");
          }
          setShowDeleteModal(false);
          router.push("/admin/people");
          router.refresh();
        }}
        onCancel={() => setShowDeleteModal(false)}
      />

      <PhotoCropModal
        open={isCropperOpen}
        imageSrc={cropImageSrc}
        onSave={(cropped) => {
          setForm((f) => ({ ...f, thumbnail: cropped }));
          setIsCropperOpen(false);
        }}
        onCancel={() => setIsCropperOpen(false)}
      />
    </div>
  );
}
