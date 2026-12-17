"use client";

import { FormEvent, useEffect, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { Button, Card, Input, Label, Select, Skeleton } from "@/components/ui/primitives";

type Settings = {
  collegeName: string;
  matchThreshold: number;
  cameraFacing: string;
  requireLiveness: boolean;
  darkModeDefault: boolean;
  enableLateCutoff: boolean;
  lateCutoffTime: string;
  timezone: string;
  hasKioskPin: boolean;
};

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [newKioskPin, setNewKioskPin] = useState("");
  const [backupLoading, setBackupLoading] = useState(false);
  const [backupError, setBackupError] = useState<string | null>(null);

  // Admin password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSaved, setPwSaved] = useState(false);

  async function loadSettings() {
    setError(null);
    try {
      const res = await fetch("/api/settings");
      if (!res.ok) throw new Error("Failed to load settings");
      const data = await res.json();
      setSettings(data.settings);
    } catch {
      setError("Could not load settings.");
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings")
      .then((r) => {
        if (!r.ok) throw new Error("Failed");
        return r.json();
      })
      .then((d) => {
        if (!cancelled) setSettings(d.settings);
      })
      .catch(() => {
        if (!cancelled) setError("Could not load settings.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setSaved(false);
    setError(null);

    try {
      const payload: Record<string, unknown> = {
        collegeName: settings.collegeName,
        matchThreshold: settings.matchThreshold,
        cameraFacing: settings.cameraFacing,
        requireLiveness: settings.requireLiveness,
        darkModeDefault: settings.darkModeDefault,
        enableLateCutoff: settings.enableLateCutoff,
        lateCutoffTime: settings.lateCutoffTime,
        timezone: settings.timezone,
      };
      if (newKioskPin.trim()) {
        payload.kioskPin = newKioskPin.trim();
      }

      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save settings");
        return;
      }
      setSettings(data.settings);
      setNewKioskPin("");
      setSaved(true);
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  }

  async function clearPin() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clearKioskPin: true }),
      });
      const data = await res.json();
      if (res.ok) {
        setSettings(data.settings);
        setSaved(true);
      }
    } finally {
      setSaving(false);
    }
  }

  async function downloadBackup() {
    setBackupError(null);
    setBackupLoading(true);
    try {
      const res = await fetch("/api/backup");
      if (!res.ok) throw new Error("Backup failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `kips-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setBackupError("Could not download backup.");
    } finally {
      setBackupLoading(false);
    }
  }

  async function onPasswordSubmit(e: FormEvent) {
    e.preventDefault();
    setPwError(null);
    setPwSaved(false);

    if (newPassword !== confirmPassword) {
      setPwError("New passwords do not match.");
      return;
    }

    setPwSaving(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwError(data.error || "Could not update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwSaved(true);
    } catch {
      setPwError("Network error while changing password.");
    } finally {
      setPwSaving(false);
    }
  }

  if (error && !settings) {
    return (
      <Card className="mx-auto max-w-xl p-8 text-center">
        <p className="text-[15px] font-medium text-[var(--absent)]">{error}</p>
        <Button className="mt-4" size="sm" onClick={() => void loadSettings()}>
          <RefreshCw size={14} strokeWidth={1.75} />
          Try Again
        </Button>
      </Card>
    );
  }

  if (!settings) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-8">
      <div className="border-b border-[var(--border)] pb-5">
        <h1 className="text-[22px] font-semibold leading-snug text-[var(--ink)]">
          Settings
        </h1>
        <p className="mt-1 text-[15px] text-[var(--muted)]">
          Campus rules, recognition threshold, kiosk lock PIN, and admin account
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={onSubmit} className="space-y-5">
          <div>
            <Label htmlFor="collegeName">College Name</Label>
            <Input
              id="collegeName"
              value={settings.collegeName}
              onChange={(e) => setSettings({ ...settings, collegeName: e.target.value })}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="lateCutoff">Late Cutoff Time</Label>
              <Input
                id="lateCutoff"
                type="time"
                value={settings.lateCutoffTime}
                onChange={(e) =>
                  setSettings({ ...settings, lateCutoffTime: e.target.value })
                }
                disabled={!settings.enableLateCutoff}
              />
            </div>
            <div>
              <Label htmlFor="timezone">Campus Timezone</Label>
              <Select
                id="timezone"
                value={settings.timezone}
                onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
              >
                <option value="Asia/Karachi">Asia/Karachi (PKT)</option>
                <option value="Asia/Dubai">Asia/Dubai (GST)</option>
                <option value="Europe/London">Europe/London</option>
                <option value="UTC">UTC</option>
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="matchThreshold">
              Match Threshold (
              <span className="tabular-nums">{settings.matchThreshold.toFixed(2)}</span>)
            </Label>
            <input
              id="matchThreshold"
              type="range"
              min={0.35}
              max={0.7}
              step={0.01}
              value={settings.matchThreshold}
              onChange={(e) =>
                setSettings({ ...settings, matchThreshold: Number(e.target.value) })
              }
              className="mt-2 w-full cursor-pointer accent-[var(--brand)]"
            />
            <p className="mt-1 text-[13px] text-[var(--muted)]">
              Lower values require a stricter match. 0.50 to 0.55 works well in normal lighting.
            </p>
          </div>

          <div>
            <Label htmlFor="cameraFacing">Default Camera</Label>
            <Select
              id="cameraFacing"
              value={settings.cameraFacing}
              onChange={(e) => setSettings({ ...settings, cameraFacing: e.target.value })}
            >
              <option value="user">Front camera</option>
              <option value="environment">Rear camera</option>
            </Select>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <Label htmlFor="kioskPin">
                Kiosk Unlock PIN {settings.hasKioskPin ? "(Configured)" : "(Optional)"}
              </Label>
              {settings.hasKioskPin ? (
                <button
                  type="button"
                  onClick={() => void clearPin()}
                  className="text-[13px] font-medium text-[var(--absent)] hover:underline cursor-pointer"
                >
                  Remove PIN
                </button>
              ) : null}
            </div>
            <Input
              id="kioskPin"
              type="password"
              inputMode="numeric"
              pattern="\d{4,8}"
              placeholder={
                settings.hasKioskPin
                  ? "Enter new 4-8 digit PIN to replace"
                  : "Set a 4-8 digit PIN for Kiosk Lock mode"
              }
              value={newKioskPin}
              onChange={(e) => setNewKioskPin(e.target.value)}
            />
          </div>

          <div className="space-y-3 border-t border-[var(--border)] pt-4">
            <label className="flex cursor-pointer items-center gap-3 text-[15px] text-[var(--ink)]">
              <input
                type="checkbox"
                checked={settings.requireLiveness}
                onChange={(e) =>
                  setSettings({ ...settings, requireLiveness: e.target.checked })
                }
                className="h-4 w-4 rounded accent-[var(--brand)]"
              />
              <span>Require strict blink liveness check</span>
            </label>

            <label className="flex cursor-pointer items-center gap-3 text-[15px] text-[var(--ink)]">
              <input
                type="checkbox"
                checked={settings.enableLateCutoff}
                onChange={(e) =>
                  setSettings({ ...settings, enableLateCutoff: e.target.checked })
                }
                className="h-4 w-4 rounded accent-[var(--brand)]"
              />
              <span>Mark scans after cutoff time as Late</span>
            </label>
          </div>

          {error ? <p className="text-[13px] text-[var(--absent)]">{error}</p> : null}

          <div className="flex items-center gap-3 pt-1">
            <Button type="submit" loading={saving}>
              Save Changes
            </Button>
            {saved ? (
              <span className="text-[13px] font-medium text-[var(--present)]">
                Settings saved.
              </span>
            ) : null}
          </div>
        </form>
      </Card>

      {/* Change Admin Password */}
      <Card className="p-6">
        <h2 className="text-[16px] font-semibold text-[var(--ink)]">
          Change Admin Password
        </h2>
        <p className="mt-1 text-[13px] text-[var(--muted)]">
          Update the administrator sign-in password for this portal.
        </p>

        <form onSubmit={onPasswordSubmit} className="mt-4 space-y-4">
          <div>
            <Label htmlFor="curPw">Current Password</Label>
            <Input
              id="curPw"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="newPw">New Password</Label>
              <Input
                id="newPw"
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="confPw">Confirm New Password</Label>
              <Input
                id="confPw"
                type="password"
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
          </div>

          {pwError ? <p className="text-[13px] text-[var(--absent)]">{pwError}</p> : null}
          {pwSaved ? (
            <p className="text-[13px] font-medium text-[var(--present)]">
              Password updated.
            </p>
          ) : null}

          <Button type="submit" variant="secondary" loading={pwSaving}>
            Update Password
          </Button>
        </form>
      </Card>

      {/* Full Data Backup */}
      <Card className="p-6">
        <h2 className="text-[16px] font-semibold text-[var(--ink)]">
          Data Backup
        </h2>
        <p className="mt-1 text-[13px] text-[var(--muted)]">
          Download all data as a JSON file: people, encrypted face data, classes, attendance, and settings. Keep the file private.
        </p>
        <Button
          variant="secondary"
          className="mt-4"
          loading={backupLoading}
          onClick={() => void downloadBackup()}
        >
          <Download size={15} strokeWidth={1.75} />
          Download Backup
        </Button>
        {backupError ? (
          <p className="mt-2 text-[13px] text-[var(--absent)]">{backupError}</p>
        ) : null}
      </Card>

    </div>
  );
}
