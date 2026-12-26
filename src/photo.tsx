import { tr } from "./translations";
import { useEffect, useRef, useState } from "react";
export function Photo({
  value,
  change,
}: {
  value: string;
  change: (v: string) => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [stream, set] = useState<MediaStream>();
  useEffect(() => {
    if (ref.current && stream) ref.current.srcObject = stream;
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, [stream]);
  return (
    <article>
      {value && <img className="photo" alt="Visitor" src={value} />}
      {stream && <video ref={ref} autoPlay muted playsInline />}
      <div className="bar">
        {stream ? (
          <>
            <button
              type="button"
              onClick={() => {
                const video = ref.current;
                if (!video?.videoWidth) return;
                const canvas = document.createElement("canvas");
                canvas.width = 480;
                canvas.height = Math.round(
                  (480 * video.videoHeight) / video.videoWidth,
                );
                canvas
                  .getContext("2d")
                  ?.drawImage(video, 0, 0, canvas.width, canvas.height);
                change(canvas.toDataURL("image/jpeg", 0.85));
                set(undefined);
              }}
            >
              {tr("Capture")}{" "}
            </button>
            <button type="button" onClick={() => set(undefined)}>
              {tr("Stop camera")}{" "}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={async () => {
              try {
                const media = await navigator.mediaDevices.getUserMedia({
                  video: true,
                });
                if (ref.current || document.querySelector(".panel")) set(media);
                else media.getTracks().forEach((t) => t.stop());
              } catch {
                alert(
                  "Camera unavailable. Check device access and Windows camera permissions.",
                );
              }
            }}
          >
            {tr("Use webcam with consent")}{" "}
          </button>
        )}
        {value && (
          <button type="button" onClick={() => change("")}>
            {tr("Remove photo")}{" "}
          </button>
        )}
      </div>
    </article>
  );
}
