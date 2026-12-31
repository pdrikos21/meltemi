import jsQR from "jsqr";
import { Camera, CameraOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "../../components/Button";
import { t, type Words } from "../../language";

const LOOK_EVERY_MS = 150;
/** The same ticket counts again only after it has been out of the picture for so long */
const GONE_MS = 2_000;
/** Wide enough for a QR code on a phone, and small enough for six looks a second */
const WIDTH = 640;

function reasonOf(error: unknown): Words {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError") return "The browser may not use the camera. Allow it, or type the booking code.";
  return "This device has no camera that we can use. Type the booking code instead.";
}

/**
 * Reads the QR codes that somebody holds in front of the camera. The pictures never leave the browser.
 *
 * @param onRead returns false when it could not take the code right now
 */
export function Scanner({ onRead }: { onRead: (text: string) => boolean }) {
  const [on, setOn] = useState(false);
  const [problem, setProblem] = useState<Words>();
  const video = useRef<HTMLVideoElement>(null);
  // The latest function, without starting the camera again for each new one
  const read = useRef(onRead);
  useEffect(() => {
    read.current = onRead;
  }, [onRead]);

  useEffect(() => {
    if (!on) return;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    let left = false;
    const canvas = document.createElement("canvas");
    const picture = canvas.getContext("2d", { willReadFrequently: true });
    let last = { text: "", at: 0 };

    const look = () => {
      const screen = video.current;
      if (!screen?.videoWidth || !picture) return;
      canvas.width = WIDTH;
      canvas.height = Math.round((WIDTH * screen.videoHeight) / screen.videoWidth);
      picture.drawImage(screen, 0, 0, canvas.width, canvas.height);
      const { data, width, height } = picture.getImageData(0, 0, canvas.width, canvas.height);
      const text = jsQR(data, width, height, { inversionAttempts: "dontInvert" })?.data;
      if (!text) return;
      const isNew = text !== last.text || Date.now() - last.at > GONE_MS;
      // A gate that still waits for an answer gets the ticket again with the next look
      if (isNew && !read.current(text)) return;
      last = { text, at: Date.now() };
    };
    const start = async () => {
      try {
        // Browsers offer the camera only on https and on this computer
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        // Somebody may leave the page while the browser asks for permission
        if (left) return stop();
        video.current!.srcObject = stream;
        await video.current!.play();
        timer = setInterval(look, LOOK_EVERY_MS);
      } catch (error) {
        if (left) return;
        setProblem(reasonOf(error));
        setOn(false);
      }
    };
    const stop = () => {
      clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
    void start();
    return () => {
      left = true;
      stop();
    };
  }, [on]);

  return (
    <div className="grid gap-3">
      {on && (
        <div className="relative overflow-hidden rounded-2xl bg-deep">
          <video ref={video} muted playsInline aria-label={t("Picture of the camera")} className="aspect-[4/3] w-full object-cover" />
          <div aria-hidden="true" className="absolute inset-0 m-auto aspect-square h-3/5 rounded-3xl border-4 border-white/80" />
        </div>
      )}
      <Button
        secondary={on}
        onClick={() => {
          setProblem(undefined);
          setOn(!on);
        }}
      >
        {on ? <CameraOff className="size-5" aria-hidden="true" /> : <Camera className="size-5" aria-hidden="true" />}
        {on ? t("Close the camera") : t("Scan with the camera")}
      </Button>
      {problem && (
        <p role="alert" className="text-red-700">
          {t(problem)}
        </p>
      )}
    </div>
  );
}
