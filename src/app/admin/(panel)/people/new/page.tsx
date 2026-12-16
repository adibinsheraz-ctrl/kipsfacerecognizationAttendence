"use client";

import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Upload, User, Crop } from "lucide-react";
import { Viewfinder } from "@/components/face/Viewfinder";
import { Button, Card, Input, Label, Select } from "@/components/ui/primitives";
import { PhotoCropModal } from "@/components/ui/PhotoCropModal";
import {
  captureThumbnail,
  descriptorToArray,
  useCamera,
  useFaceEngine,
} from "@/lib/face-client";

const ANGLES = [
  "Look straight at the camera",
  "Turn slightly left",
  "Turn slightly right",
  "Tilt chin up slightly",
  "Neutral expression",
];

type HierarchyDept = {
  id: string;
  name: string;
  courses: Array<{
    id: string;
    name: string;
    classes: Array<{ id: string; name: string }>;
  }>;
};

export default function EnrollPersonPage() {
  const router = useRouter();
  const { videoRef, setVideoRef, active, error: camError, start, stop } = useCamera();
  const { ready, error: modelError, detect } = useFaceEngine();
  const [step, setStep] = useState(0);
  const [descriptors, setDescriptors] = useState<number[][]>([]);
  const [thumbnail, setThumbnail] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isCropperOpen, setIsCropperOpen] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [faceBox, setFaceBox] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [videoSize, setVideoSize] = useState<{ width: number; height: number } | null>(
    null
  );

  const [hierarchy, setHierarchy] = useState<HierarchyDept[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");

  const [form, setForm] = useState({
    name: "",
    rollNumber: "",
    role: "student",
  });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/academics/hierarchy")
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        if (d.departments && d.departments.length > 0) {
          setHierarchy(d.departments);
          const firstDept = d.departments[0];
          setSelectedDeptId(firstDept.id);
          if (firstDept.courses.length > 0) {
            const firstCourse = firstDept.courses[0];
            setSelectedCourseId(firstCourse.id);
            if (firstCourse.classes.length > 0) {
              setSelectedClassId(firstCourse.classes[0].id);
            }
          }
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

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
    void start();
    return () => stop();
  }, [start, stop]);

  useEffect(() => {
    if (!ready || !active) return;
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
  }, [ready, active, detect, videoRef]);

  async function captureAngle() {
    if (!videoRef.current || !ready) return;
    setCapturing(true);
    setError(null);
    try {
      let detection = null;
      for (let i = 0; i < 5; i++) {
        detection = await detect(videoRef.current);
        if (detection) break;
        await new Promise((r) => setTimeout(r, 120));
      }
      if (!detection) {
        setError("No face detected. Center the face in steady light and try again.");
        return;
      }
      const next = [...descriptors, descriptorToArray(detection.descriptor)];
      setDescriptors(next);
      if (!thumbnail) setThumbnail(captureThumbnail(videoRef.current));
      setStep((s) => Math.min(s + 1, ANGLES.length - 1));
    } finally {
      setCapturing(false);
    }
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
    if (thumbnail) {
      setCropImageSrc(thumbnail);
      setIsCropperOpen(true);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (descriptors.length < 3) {
      setError("Capture at least 3 face angles before saving.");
      return;
    }
    if (!selectedClassId) {
      setError("Select a class for this student or staff member.");
      return;
    }

    setSaving(true);
    setError(null);

    const currentDept = hierarchy.find((d) => d.id === selectedDeptId);
    const currentCourse = currentDept?.courses.find((c) => c.id === selectedCourseId);
    const currentClass = currentCourse?.classes.find((cl) => cl.id === selectedClassId);

    try {
      const res = await fetch("/api/people", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          rollNumber: form.rollNumber,
          role: form.role,
          classId: selectedClassId,
          className: currentClass?.name || "",
          department: currentDept?.name || "",
          thumbnail,
          descriptors,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Enrollment failed");
        return;
      }
      router.push("/admin/people");
      router.refresh();
    } catch {
      setError("Could not save student record.");
    } finally {
      setSaving(false);
    }
  }

  const enough = descriptors.length >= 3;
  const currentDeptObj = hierarchy.find((d) => d.id === selectedDeptId);
  const currentCourseList = currentDeptObj?.courses || [];
  const currentCourseObj = currentCourseList.find((c) => c.id === selectedCourseId);
  const currentClassList = currentCourseObj?.classes || [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="border-b border-[var(--border)] pb-5">
        <Link
          href="/admin/people"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--muted)] hover:text-[var(--ink)]"
        >
          <ArrowLeft size={15} strokeWidth={1.75} />
          Back to People
        </Link>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-[24px] font-semibold leading-tight text-[var(--ink)] sm:text-[36px]">
          Add Student
        </h1>
        <p className="mt-1 text-[15px] text-[var(--muted)]">
          Capture 3 to 5 face angles and assign the academic class.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <Viewfinder
            videoRef={setVideoRef}
            status={capturing ? "scanning" : faceBox ? "scanning" : "idle"}
            message={
              camError ||
              modelError ||
              (faceBox
                ? ANGLES[Math.min(step, ANGLES.length - 1)]
                : "Looking for a face")
            }
            faceBox={faceBox}
            videoSize={videoSize}
            loading={!ready || !active}
          />

          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-[15px] text-[var(--muted)] tabular-nums">
              Captured <span className="font-semibold text-[var(--ink)]">{descriptors.length}</span> / 5
            </p>
            <Button
              onClick={captureAngle}
              loading={capturing}
              disabled={!ready || descriptors.length >= 5}
            >
              Capture Angle
            </Button>
          </div>

          <div className="mt-3 flex gap-1.5">
            {ANGLES.map((_, i) => (
              <div
                key={i}
                className={`h-1.5 flex-1 rounded-[4px] ${
                  i < descriptors.length ? "bg-[var(--brand)]" : "bg-[var(--border)]"
                }`}
              />
            ))}
          </div>

          <Card className="mt-6 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[15px] font-medium text-[var(--ink)]">
                  Reference Photo
                </p>
                <p className="text-[13px] text-[var(--muted)]">
                  Shown on rosters and scan results.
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
                  Upload
                </span>
              </label>
            </div>

            <div className="mt-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={thumbnail}
                    alt="Reference thumbnail"
                    className="h-12 w-12 rounded-full border border-[var(--border)] object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)]">
                    <User size={20} strokeWidth={1.75} />
                  </div>
                )}
                <p className="text-[13px] text-[var(--muted)]">
                  {thumbnail ? "Photo ready" : "Captured automatically on first angle"}
                </p>
              </div>

              {thumbnail ? (
                <Button type="button" size="sm" variant="secondary" onClick={openCropForCurrentPhoto}>
                  <Crop size={14} strokeWidth={1.75} />
                  Crop Photo
                </Button>
              ) : null}
            </div>
          </Card>
        </div>

        <Card className="p-6">
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Muhammad Ali"
                required
              />
            </div>

            <div>
              <Label htmlFor="roll">Roll / ID Number</Label>
              <Input
                id="roll"
                value={form.rollNumber}
                onChange={(e) => setForm({ ...form, rollNumber: e.target.value })}
                placeholder="e.g. 2026-CS-042"
                required
              />
            </div>

            <div className="space-y-3 border-y border-[var(--border)] py-4">
              <p className="text-[13px] font-semibold text-[var(--ink)]">
                Academic Class
              </p>

              <div>
                <Label htmlFor="dept">Department</Label>
                <Select
                  id="dept"
                  value={selectedDeptId}
                  onChange={(e) => onDeptChange(e.target.value)}
                  required
                >
                  {hierarchy.length === 0 ? (
                    <option value="">No departments found</option>
                  ) : (
                    hierarchy.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))
                  )}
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
                    {currentCourseList.length === 0 ? (
                      <option value="">No courses</option>
                    ) : (
                      currentCourseList.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))
                    )}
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
                      <option value="">No classes</option>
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

              {currentClassList.length === 0 ? (
                <p className="text-[13px] text-[var(--late)]">
                  Add a class under{" "}
                  <Link href="/admin/classes" className="underline">
                    Classes &amp; Depts
                  </Link>{" "}
                  before saving.
                </p>
              ) : null}
            </div>

            <div>
              <Label htmlFor="role">Role</Label>
              <Select
                id="role"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="student">Student</option>
                <option value="staff">Staff</option>
              </Select>
            </div>

            {error ? <p className="text-[13px] text-[var(--absent)]">{error}</p> : null}

            <Button
              type="submit"
              className="w-full"
              size="lg"
              loading={saving}
              disabled={!enough || !selectedClassId}
            >
              Add Student
            </Button>
            {!enough ? (
              <p className="text-center text-[13px] text-[var(--muted)]">
                Capture at least 3 face angles to save.
              </p>
            ) : null}
          </form>
        </Card>
      </div>

      <PhotoCropModal
        open={isCropperOpen}
        imageSrc={cropImageSrc}
        onSave={(cropped) => {
          setThumbnail(cropped);
          setIsCropperOpen(false);
        }}
        onCancel={() => setIsCropperOpen(false)}
      />
    </div>
  );
}
