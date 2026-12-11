"use client";
import { useRef, useState } from "react";

/** An image that opens full screen on the page, with tap-to-zoom, instead of in a new tab. */
export function Lightbox({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [zoomed, setZoomed] = useState(false);
  const close = () => {
    dialog.current?.close();
    setZoomed(false);
  };
  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className="block w-full cursor-zoom-in" aria-label={`Open ${alt} full size`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} className={className} />
      </button>
      <dialog
        ref={dialog}
        onClose={() => setZoomed(false)}
        onClick={(e) => e.target === e.currentTarget && close()}
        className="m-0 h-dvh max-h-none w-dvw max-w-none bg-ink/90 p-0 backdrop:bg-ink/80"
        aria-label={alt}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-3 px-4 py-3 text-white">
            <span className="text-sm">{zoomed ? "Tap the card to zoom out" : "Tap the card to zoom in. Pinch works too."}</span>
            <div className="flex gap-2">
              <a href={src} target="_blank" rel="noreferrer" className="btn-quiet text-white underline">Open original</a>
              <button type="button" onClick={close} className="btn-quiet text-white" autoFocus>✕ Close</button>
            </div>
          </div>
          <div className={`flex-1 overflow-auto ${zoomed ? "" : "flex items-center justify-center"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={alt}
              onClick={() => setZoomed((z) => !z)}
              className={zoomed ? "max-w-none cursor-zoom-out" : "max-h-full max-w-full cursor-zoom-in object-contain"}
              style={zoomed ? { width: "200%" } : undefined}
            />
          </div>
        </div>
      </dialog>
    </>
  );
}
