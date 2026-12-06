"use client";

import { ChangeEvent, DragEvent, useEffect, useId, useRef, useState } from "react";
import { AlertCircle, ImagePlus, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

interface SingleImageUploaderProps {
  onChange: (file: File | null) => void;
  value?: string | null;
  label?: string;
  resetKey?: string | number;
}

export default function SIngleImageUploader({
  onChange,
  value,
  label = "Profile image",
  resetKey,
}: SingleImageUploaderProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedFile) {
      setObjectUrl(null);
      return;
    }

    const url = URL.createObjectURL(selectedFile);
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const previewUrl = objectUrl || value || null;

  useEffect(() => {
    setPreviewFailed(false);
  }, [previewUrl]);

  useEffect(() => {
    setSelectedFile(null);
    setError(null);
  }, [resetKey]);

  const addFile = (file?: File) => {
    if (!file) return;
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setError("Choose a JPEG, PNG, WebP, or GIF image.");
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setError("Image must be 5 MB or smaller.");
      return;
    }

    setError(null);
    setSelectedFile(file);
    onChange(file);
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    addFile(event.currentTarget.files?.[0]);
    event.currentTarget.value = "";
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    addFile(event.dataTransfer.files?.[0]);
  };

  const discardSelection = () => {
    setSelectedFile(null);
    setError(null);
    onChange(null);
  };

  return (
    <div className="space-y-3">
      <div
        onDragEnter={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node)) {
            setIsDragging(false);
          }
        }}
        onDrop={handleDrop}
        className={`relative overflow-hidden rounded-2xl border border-dashed transition-colors ${
          isDragging
            ? "border-primary bg-primary/5"
            : "border-border/80 bg-muted/20 hover:border-primary/40"
        }`}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={ACCEPTED_IMAGE_TYPES.join(",")}
          onChange={handleInputChange}
          className="sr-only"
          aria-label={`Choose ${label.toLowerCase()}`}
        />

        <div className="flex flex-col items-center gap-3 p-4 sm:flex-row sm:items-center">
          <div className="relative grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm">
            {previewUrl && !previewFailed ? (
              <img
                src={previewUrl}
                alt={selectedFile?.name || label}
                className="h-full w-full object-cover"
                onError={() => setPreviewFailed(true)}
              />
            ) : (
              <ImagePlus className="h-7 w-7 text-primary/70" aria-hidden="true" />
            )}
          </div>

          <div className="min-w-0 flex-1 text-center sm:text-left">
            <p className="text-sm font-semibold">{selectedFile ? "Image ready" : label}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {selectedFile
                ? `${selectedFile.name} · ${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB`
                : "Drag and drop an image here, or browse your device."}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              JPEG, PNG, WebP or GIF · Up to 5 MB
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button asChild type="button" size="sm" variant="outline" className="cursor-pointer">
              <label htmlFor={inputId}>
                <ImagePlus className="h-3.5 w-3.5" />
                {previewUrl ? "Change" : "Browse"}
              </label>
            </Button>
            {selectedFile && (
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={discardSelection}
                aria-label="Discard selected image"
                title="Discard selected image"
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="flex items-center gap-1.5 text-xs text-destructive">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
