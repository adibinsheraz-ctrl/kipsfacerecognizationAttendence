"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Lock,
  RefreshCw,
  RotateCcw,
  SwitchCamera,
  Unlock,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Viewfinder } from "@/components/face/Viewfinder";
import { Button, Input, Label, StatusBadge } from "@/components/ui/primitives";
import { BrandMark } from "@/components/BrandMark";
import { DeveloperCredits } from "@/components/DeveloperCredits";
import {
  createLivenessTracker,
  descriptorToArray,
  useCamera,
  useFaceEngine,
} from "@/lib/face-client";
import {
  playConfirmedCue,
  playErrorCue,
  playLateCue,
  playMatchedCue,
} from "@/lib/sound";

type Status = "idle" | "scanning" | "confirm" | "success" | "error" | "already";

type ResultPerson = {
  personId: string;
  name: string;
  rollNumber: string;
  department: string;
  className: string;
  thumbnail: string | null;
  markedTime: string;
  attendanceStatus?: "present" | "late" | "absent";
};

type PendingConfirmation = {
  person: ResultPerson;
  descriptor: number[];
  livenessPassed: boolean;
  attendanceStatus: "present" | "late";
};

const CONFIRM_TIMEOUT_SECONDS = 15;

export default function KioskPage() {
  const router = useRouter();
  const [collegeName, setCollegeName] = useState("Kips College G-9");
  const [cameraFacing, setCameraFacing] = useState<"user" | "environment">("user");
  const [requireLiveness, setRequireLiveness] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [kioskLocked, setKioskLocked] = useState(false);

  // Unlock modal state
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);
  const [unlockCredential, setUnlockCredential] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const { videoRef, setVideoRef, active, error: camError, start, stop } =
    useCamera(cameraFacing);
  const { ready, error: modelError, detectKioskFrame } = useFaceEngine();
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("Looking for a face");
  const [person, setPerson] = useState<ResultPerson | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(CONFIRM_TIMEOUT_SECONDS);
  const [faceBox, setFaceBox] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [videoSize, setVideoSize] = useState<{ width: number; height: number } | null>(
    null
  );

  const busyRef = useRef(false);
  const cooldownRef = useRef(false);
  const livenessRef = useRef(createLivenessTracker(1));
  const loopRef = useRef<number | null>(null);
  const statusRef = useRef<Status>("idle");
  const missStreakRef = useRef(0);
  const requireLivenessRef = useRef(true);
  const soundEnabledRef = useRef(true);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    requireLivenessRef.current = requireLiveness;
  }, [requireLiveness]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const resetToIdle = useCallback(() => {
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    busyRef.current = false;
    cooldownRef.current = false;
    livenessRef.current.reset();
    missStreakRef.current = 0;
    setFaceBox(null);
    setPendingConfirm(null);
    setConfirming(false);
    setConfirmError(null);
    setPerson(null);
    setStatus("idle");
    setMessage("Looking for a face");
  }, []);

  const scheduleReset = useCallback(
    (delay = 2000) => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      resetTimerRef.current = window.setTimeout(() => {
        resetToIdle();
      }, delay);
    },
    [resetToIdle]
  );

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled) return;
        if (d?.admin?.scope === "kiosk") {
          setKioskLocked(true);
          if (window.location.search.includes("unlock=1")) {
            setUnlockModalOpen(true);
          }
        }
      })
      .catch(() => {});

    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d?.settings) return;
        const s = d.settings;
        if (s.collegeName) setCollegeName(s.collegeName);
        if (s.cameraFacing === "environment" || s.cameraFacing === "user") {
          setCameraFacing(s.cameraFacing);
        }
        if (typeof s.requireLiveness === "boolean") {
          setRequireLiveness(s.requireLiveness);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    void start();
    return () => stop();
  }, [start, stop]);

  useEffect(() => {
    if (!pendingConfirm) return;
    const interval = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          resetToIdle();
          return CONFIRM_TIMEOUT_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !confirming) {
        resetToIdle();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [pendingConfirm, confirming, resetToIdle]);

  useEffect(() => {
    if (!ready || !active) return;
    let cancelled = false;

    const tick = async () => {
      if (cancelled) return;
      const video = videoRef.current;

      if (cooldownRef.current || busyRef.current || !video || video.readyState < 2) {
        loopRef.current = window.setTimeout(tick, 100);
        return;
      }

      setVideoSize({ width: video.videoWidth, height: video.videoHeight });

      const frame = await detectKioskFrame(video);
      if (cancelled) return;

      if (frame.multipleFaces) {
        setFaceBox(null);
        livenessRef.current.reset();
        if (statusRef.current !== "confirm") {
          setStatus("idle");
          setMessage("One person at a time");
        }
        loopRef.current = window.setTimeout(tick, 120);
        return;
      }

      const detection = frame.result;

      if (!detection) {
        missStreakRef.current += 1;
        if (missStreakRef.current >= 4) {
          setFaceBox(null);
          livenessRef.current.reset();
          if (
            statusRef.current !== "confirm" &&
            statusRef.current !== "success" &&
            statusRef.current !== "already" &&
            statusRef.current !== "error"
          ) {
            setStatus("idle");
            setMessage("Looking for a face");
          }
        }
        loopRef.current = window.setTimeout(tick, 80);
        return;
      }

      missStreakRef.current = 0;
      setFaceBox(detection.box);

      const live = livenessRef.current.update(detection.landmarks);
      const livenessSatisfied = !requireLivenessRef.current || live.passed;

      if (
        statusRef.current !== "confirm" &&
        statusRef.current !== "success" &&
        statusRef.current !== "already" &&
        statusRef.current !== "error"
      ) {
        setStatus("scanning");
        setMessage(livenessSatisfied ? "Verifying" : live.prompt);
      }

      if (!livenessSatisfied) {
        loopRef.current = window.setTimeout(tick, 60);
        return;
      }

      cooldownRef.current = true;
      busyRef.current = true;
      setMessage("Verifying");

      const capturedDescriptor = descriptorToArray(detection.descriptor);
      const livenessOk = live.passed || !requireLivenessRef.current;

      try {
        const res = await fetch("/api/attendance/mark", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            descriptor: capturedDescriptor,
            livenessPassed: livenessOk,
            confirm: false,
          }),
        });
        const data = await res.json();

        if (data.matched) {
          const markedTime = new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          });
          const attStatus: "present" | "late" =
            data.status === "late" ? "late" : "present";
          const matchedPerson: ResultPerson = {
            ...data.person,
            markedTime,
            attendanceStatus: attStatus,
          };

          if (data.alreadyMarked) {
            if (soundEnabledRef.current) playLateCue();
            setPerson(matchedPerson);
            setStatus("already");
            setMessage("Already marked today");
            scheduleReset(2200);
          } else {
            if (soundEnabledRef.current) playMatchedCue();
            setPendingConfirm({
              person: matchedPerson,
              descriptor: capturedDescriptor,
              livenessPassed: livenessOk,
              attendanceStatus: attStatus,
            });
            setCountdown(CONFIRM_TIMEOUT_SECONDS);
            setConfirmError(null);
            setStatus("confirm");
            setMessage("Confirm your name below");
          }
        } else {
          if (soundEnabledRef.current) playErrorCue();
          setPerson(null);
          setStatus("error");
          setMessage("Face not recognized. Try again or ask your teacher.");
          scheduleReset(2000);
        }
      } catch {
        if (soundEnabledRef.current) playErrorCue();
        setStatus("error");
        setMessage("Unable to reach server. Try again.");
        scheduleReset(2000);
      }

      loopRef.current = window.setTimeout(tick, 250);
    };

    loopRef.current = window.setTimeout(tick, 150);
    return () => {
      cancelled = true;
      if (loopRef.current) clearTimeout(loopRef.current);
    };
  }, [ready, active, detectKioskFrame, videoRef, scheduleReset]);

  async function handleConfirmAttendance() {
    if (!pendingConfirm || confirming) return;
    setConfirming(true);
    setConfirmError(null);

    try {
      const res = await fetch("/api/attendance/mark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          descriptor: pendingConfirm.descriptor,
          livenessPassed: pendingConfirm.livenessPassed,
          confirm: true,
          expectedPersonId: pendingConfirm.person.personId,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.matched) {
        setConfirmError(data.message || data.error || "Could not confirm attendance.");
        setConfirming(false);
        return;
      }

      const markedTime = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      const attStatus: "present" | "late" =
        data.status === "late" ? "late" : "present";

      if (soundEnabled) {
        if (attStatus === "late") playLateCue();
        else playConfirmedCue();
      }

      setPendingConfirm(null);
      setConfirming(false);
      setPerson({ ...data.person, markedTime, attendanceStatus: attStatus });
      setStatus(data.alreadyMarked ? "already" : "success");
      setMessage(
        data.alreadyMarked
          ? "Already marked today"
          : attStatus === "late"
          ? "Marked late"
          : "Marked present"
      );
      scheduleReset(2000);
    } catch {
      setConfirmError("Unable to reach server. Try again.");
      setConfirming(false);
    }
  }

  async function lockToKioskMode() {
    try {
      const res = await fetch("/api/auth/kiosk-mode", { method: "POST" });
      if (res.ok) {
        setKioskLocked(true);
      }
    } catch {
      // ignore
    }
  }

  async function handleUnlockSubmit(e: FormEvent) {
    e.preventDefault();
    if (!unlockCredential.trim()) return;
    setUnlocking(true);
    setUnlockError(null);
    try {
      const res = await fetch("/api/auth/kiosk-unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: unlockCredential }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUnlockError(data.error || "Invalid PIN or password.");
        return;
      }
      setKioskLocked(false);
      setUnlockModalOpen(false);
      setUnlockCredential("");
      router.push("/admin");
      router.refresh();
    } catch {
      setUnlockError("Unable to reach server.");
    } finally {
      setUnlocking(false);
    }
  }

  const booting = !ready || !active;
  const viewfinderStatus = status === "confirm" ? "scanning" : status;

  return (
    <div className="min-h-screen bg-[var(--kiosk-bg)] text-white">
      <div className="mx-auto flex min-h-screen max-w-3xl flex-col px-5 py-6 sm:px-8">
        <header className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <BrandMark size={34} />
            <div>
              <p className="font-[family-name:var(--font-display)] text-[18px] font-semibold tracking-tight text-white">
                {collegeName}
              </p>
              <p className="text-[13px] text-white/65">
                Attendance Kiosk{kioskLocked ? " (Locked)" : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              title={soundEnabled ? "Mute kiosk tones" : "Enable kiosk tones"}
              aria-label={soundEnabled ? "Mute kiosk tones" : "Enable kiosk tones"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-white/15 bg-white/5 text-white/85 transition-colors duration-150 hover:border-white/30 hover:text-white cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 size={15} strokeWidth={1.75} />
              ) : (
                <VolumeX size={15} strokeWidth={1.75} />
              )}
            </button>

            {!kioskLocked ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setCameraFacing((prev) => (prev === "user" ? "environment" : "user"))
                  }
                  title={`Switch camera (${cameraFacing === "user" ? "Front" : "Rear"})`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-white/15 bg-white/5 px-3 text-[13px] font-medium text-white/85 transition-colors duration-150 hover:border-white/30 hover:text-white cursor-pointer"
                >
                  <SwitchCamera size={15} strokeWidth={1.75} />
                  <span className="hidden sm:inline">
                    {cameraFacing === "user" ? "Front" : "Rear"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void lockToKioskMode()}
                  title="Lock screen to kiosk-only mode"
                  className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-white/15 bg-white/5 px-3 text-[13px] font-medium text-white/85 transition-colors duration-150 hover:border-white/30 hover:text-white cursor-pointer"
                >
                  <Lock size={14} strokeWidth={1.75} />
                  <span className="hidden sm:inline">Lock Kiosk</span>
                </button>
                <Link
                  href="/admin"
                  className="inline-flex h-9 items-center rounded-[8px] border border-white/15 bg-white/5 px-3 text-[13px] font-medium text-white/85 transition-colors duration-150 hover:border-white/30 hover:text-white"
                >
                  Admin
                </Link>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setUnlockError(null);
                  setUnlockCredential("");
                  setUnlockModalOpen(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-white/15 bg-white/5 px-3 text-[13px] font-medium text-white/85 transition-colors duration-150 hover:border-white/30 hover:text-white cursor-pointer"
              >
                <Unlock size={14} strokeWidth={1.75} />
                Admin Unlock
              </button>
            )}
          </div>
        </header>

        <main className="flex flex-1 flex-col items-center justify-center py-8">
          <Viewfinder
            videoRef={setVideoRef}
            status={viewfinderStatus}
            message={camError || modelError || message}
            faceBox={faceBox}
            videoSize={videoSize}
            loading={booting}
            darkSurround
          />

          {person ? (
            <div className="mt-6 flex w-full max-w-[400px] items-center gap-3.5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 text-[var(--ink)] animate-result">
              {person.thumbnail ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={person.thumbnail}
                  alt={person.name}
                  className="h-12 w-12 shrink-0 rounded-full border border-[var(--border)] object-cover"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] text-[15px] font-semibold text-[var(--ink)]">
                  {person.name.slice(0, 1)}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[15px] font-semibold text-[var(--ink)]">
                    {person.name}
                  </p>
                  <StatusBadge
                    status={
                      status === "already" || person.attendanceStatus === "late"
                        ? "late"
                        : "present"
                    }
                  >
                    {status === "already"
                      ? "Already Marked"
                      : person.attendanceStatus === "late"
                      ? "Late"
                      : "Present"}
                  </StatusBadge>
                </div>
                <p className="mt-0.5 truncate text-[13px] text-[var(--muted)] tabular-nums">
                  {person.rollNumber} / {person.className} / {person.markedTime}
                </p>
              </div>
            </div>
          ) : null}

          {camError || modelError ? (
            <Button
              className="mt-5 bg-white text-[var(--ink)] hover:bg-white/90"
              onClick={() => void start()}
            >
              <RefreshCw size={15} strokeWidth={1.75} />
              Retry Camera
            </Button>
          ) : null}
        </main>

        <footer className="border-t border-white/10 pt-4">
          <p className="text-center text-[13px] text-white/65">
            {requireLiveness
              ? "Look straight at the camera and blink once to verify."
              : "Look straight at the camera."}
          </p>
          <div className="mt-3 flex justify-center">
            <DeveloperCredits compact darkSurface />
          </div>
        </footer>
      </div>

      {/* "Are you sure?" Student Identity Confirmation Popup */}
      {pendingConfirm ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="kiosk-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
        >
          <div
            className="absolute inset-0 bg-[#0b1424]/75"
            onClick={() => {
              if (!confirming) resetToIdle();
            }}
            aria-hidden="true"
          />

          <div className="relative w-full max-w-md rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--ink)] shadow-[var(--shadow-lg)] animate-result">
            <button
              type="button"
              onClick={resetToIdle}
              disabled={confirming}
              aria-label="Cancel confirmation"
              className="absolute right-4 top-4 rounded-[8px] p-1.5 text-[var(--muted)] transition-colors duration-150 hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X size={18} strokeWidth={1.75} />
            </button>

            <h2
              id="kiosk-confirm-title"
              className="font-[family-name:var(--font-display)] text-[24px] font-semibold leading-tight text-[var(--ink)]"
            >
              Are you sure?
            </h2>
            <p className="mt-1 text-[15px] text-[var(--muted)]">
              Confirm this is your profile to mark today&apos;s attendance.
            </p>

            <div className="mt-5 flex items-center gap-4 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4">
              {pendingConfirm.person.thumbnail ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={pendingConfirm.person.thumbnail}
                  alt={pendingConfirm.person.name}
                  className="h-14 w-14 shrink-0 rounded-full border border-[var(--border)] object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[18px] font-semibold text-[var(--ink)]">
                  {pendingConfirm.person.name.slice(0, 1).toUpperCase()}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-[family-name:var(--font-display)] text-[18px] font-semibold text-[var(--ink)]">
                    {pendingConfirm.person.name}
                  </p>
                  <StatusBadge
                    status={pendingConfirm.attendanceStatus === "late" ? "late" : "present"}
                  >
                    {pendingConfirm.attendanceStatus === "late" ? "Late" : "Present"}
                  </StatusBadge>
                </div>
                <p className="mt-0.5 text-[13px] text-[var(--muted)] tabular-nums">
                  Roll No:{" "}
                  <span className="font-medium text-[var(--ink)]">
                    {pendingConfirm.person.rollNumber}
                  </span>
                </p>
                <p className="text-[13px] text-[var(--muted)]">
                  {[pendingConfirm.person.department, pendingConfirm.person.className]
                    .filter(Boolean)
                    .join(" / ")}
                </p>
              </div>
            </div>

            {confirmError ? (
              <p className="mt-3 text-[13px] text-[var(--absent)]">{confirmError}</p>
            ) : null}

            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={resetToIdle}
                disabled={confirming}
                className="w-full sm:w-auto"
              >
                <RotateCcw size={15} strokeWidth={1.75} />
                No, Scan Again
              </Button>
              <Button
                type="button"
                size="lg"
                onClick={() => void handleConfirmAttendance()}
                loading={confirming}
                autoFocus
                className="w-full sm:w-auto"
              >
                <Check size={16} strokeWidth={2} />
                {pendingConfirm.attendanceStatus === "late"
                  ? "Yes, Mark Late"
                  : "Yes, Mark Present"}
              </Button>
            </div>

            <p className="mt-4 text-center text-[13px] text-[var(--muted)] tabular-nums">
              Resets automatically in {countdown}s
            </p>
          </div>
        </div>
      ) : null}

      {/* Admin Unlock Modal (when Kiosk Lock is active) */}
      {unlockModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="unlock-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
        >
          <div
            className="absolute inset-0 bg-[#0b1424]/75"
            onClick={() => {
              if (!unlocking) setUnlockModalOpen(false);
            }}
            aria-hidden="true"
          />

          <div className="relative w-full max-w-sm rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--ink)] shadow-[var(--shadow-lg)]">
            <button
              type="button"
              onClick={() => setUnlockModalOpen(false)}
              disabled={unlocking}
              aria-label="Close unlock dialog"
              className="absolute right-4 top-4 rounded-[8px] p-1.5 text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
            >
              <X size={18} strokeWidth={1.75} />
            </button>

            <h2
              id="unlock-title"
              className="font-[family-name:var(--font-display)] text-[18px] font-semibold text-[var(--ink)]"
            >
              Unlock Admin Console
            </h2>
            <p className="mt-1 text-[13px] text-[var(--muted)]">
              Enter your Kiosk PIN or admin password to exit kiosk-only mode.
            </p>

            <form onSubmit={handleUnlockSubmit} className="mt-4 space-y-4">
              <div>
                <Label htmlFor="unlockCred">Kiosk PIN or Password</Label>
                <Input
                  id="unlockCred"
                  type="password"
                  value={unlockCredential}
                  onChange={(e) => setUnlockCredential(e.target.value)}
                  autoFocus
                  required
                />
              </div>

              {unlockError ? (
                <p className="text-[13px] text-[var(--absent)]">{unlockError}</p>
              ) : null}

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setUnlockModalOpen(false)}
                  disabled={unlocking}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={unlocking}>
                  Unlock
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
