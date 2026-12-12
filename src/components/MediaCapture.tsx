"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { deleteMedia, uploadMedia } from "@/lib/actions";

async function toJpeg(blob: Blob, max = 800): Promise<Blob> {
  const bmp = await createImageBitmap(blob);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/jpeg", 0.88));
}

export default function MediaCapture({
  voterId,
  kind,
  title,
  hint,
  src,
}: {
  voterId: number;
  kind: "face" | "thumb";
  title: string;
  hint: string;
  src: string | null;
}) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [cam, setCam] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const stopCam = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCam(false);
  };
  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  async function send(blob: Blob) {
    try {
      const jpeg = await toJpeg(blob);
      const fd = new FormData();
      fd.set("kind", kind);
      fd.set("file", new File([jpeg], `${kind}.jpg`, { type: "image/jpeg" }));
      const res = await uploadMedia(voterId, fd);
      setMsg({ ok: !!res.ok, text: res.message ?? "" });
    } catch {
      setMsg({ ok: false, text: "Could not process the image." });
    }
  }

  async function openCam() {
    setMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: kind === "face" ? "user" : "environment" }, audio: false });
      streamRef.current = stream;
      setCam(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      setMsg({ ok: false, text: "Camera unavailable or permission denied. Use “Upload file” instead." });
    }
  }

  function snap() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    canvas.toBlob((b) => {
      stopCam();
      if (b) start(() => send(b));
    }, "image/jpeg", 0.9);
  }

  return (
    <div>
      <div className="flex items-start gap-4">
        <div className="grid h-28 w-28 shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50">
          {cam ? (
            <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
          ) : src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt={title} className="h-full w-full object-cover" />
          ) : (
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              {kind === "face" ? (
                <>
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c1-4 4-6 8-6s7 2 8 6" />
                </>
              ) : (
                <>
                  <path d="M12 4a6 6 0 0 0-6 6v3M12 4a6 6 0 0 1 6 6v6M9 11v6a3 3 0 0 0 3 3M12 9a1 1 0 0 1 1 1v7M15 12v5" />
                </>
              )}
            </svg>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-slate-900">{title}</p>
          <p className="mt-0.5 text-xs text-slate-500">{hint}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {cam ? (
              <>
                <button type="button" onClick={snap} className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700">
                  Capture
                </button>
                <button type="button" onClick={stopCam} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  Cancel
                </button>
              </>
            ) : (
              <>
                <button type="button" disabled={pending} onClick={openCam} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60">
                  Use camera
                </button>
                <button type="button" disabled={pending} onClick={() => fileRef.current?.click()} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60">
                  {src ? "Replace file" : "Upload file"}
                </button>
                {src && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      if (window.confirm(`Remove the ${kind === "face" ? "photograph" : "thumb impression"}?`)) start(async () => { await deleteMedia(voterId, kind); });
                    }}
                    className="rounded-lg px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                  >
                    Remove
                  </button>
                )}
              </>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(ev) => {
              const f = ev.target.files?.[0];
              ev.target.value = "";
              if (f) start(() => send(f));
            }}
          />
          {pending && <p className="mt-2 text-xs text-slate-500">Saving…</p>}
          {msg && <p className={`mt-2 text-xs ${msg.ok ? "text-emerald-700" : "text-rose-600"}`}>{msg.text}</p>}
        </div>
      </div>
    </div>
  );
}
