import { useRef, useState } from 'react';
import { ImagePlus, Star, Trash2, Upload } from 'lucide-react';
import type { EventImageInput } from '../../api/events';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

interface EventImagesBuilderProps {
  images: EventImageInput[];
  onChange: (images: EventImageInput[]) => void;
  onError?: (message: string) => void;
}

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxWidth = 900;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function EventImagesBuilder({ images, onChange, onError }: EventImagesBuilderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [urlDraft, setUrlDraft] = useState('');

  function normalizeCover(list: EventImageInput[]): EventImageInput[] {
    if (list.length === 0) return [];
    const hasCover = list.some((img) => img.isCover);
    if (hasCover) return list;
    return list.map((img, idx) => ({ ...img, isCover: idx === 0 }));
  }

  async function handleFilesChange(e: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const validFiles = files.filter((file) => file.type.startsWith('image/'));
    if (validFiles.length === 0) {
      onError?.('Please select valid image files (PNG, JPG, WebP).');
      return;
    }

    try {
      const dataUrls = await Promise.all(validFiles.map((f) => compressImageFile(f)));
      const next = [
        ...images,
        ...dataUrls.map((url, idx) => ({
          url,
          isCover: images.length === 0 && idx === 0,
        })),
      ];
      onChange(normalizeCover(next));
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Unable to process images');
    }
  }

  function handleAddUrl(): void {
    const trimmed = urlDraft.trim();
    if (!trimmed) return;
    const next = [...images, { url: trimmed, isCover: images.length === 0 }];
    onChange(normalizeCover(next));
    setUrlDraft('');
  }

  function handleSetCover(index: number): void {
    onChange(
      images.map((img, idx) => ({
        ...img,
        isCover: idx === index,
      })),
    );
  }

  function handleRemove(index: number): void {
    const remaining = images.filter((_, idx) => idx !== index);
    onChange(normalizeCover(remaining));
  }

  return (
    <div className="space-y-3 sm:col-span-2">
      <label className="block text-xs font-medium text-foreground">
        Event Images (upload multiple &amp; pick one Cover image)
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFilesChange}
          className="hidden"
          id="event-images-upload"
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
          className="gap-2"
        >
          <Upload className="h-4 w-4" />
          Upload Images
        </Button>

        <Input
          type="text"
          placeholder="Or paste /images/events/... or https://..."
          value={urlDraft}
          onChange={(e) => setUrlDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAddUrl();
            }
          }}
          className="min-w-[220px] flex-1"
        />
        <Button type="button" variant="secondary" onClick={handleAddUrl}>
          Add URL
        </Button>
      </div>

      {images.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {images.map((img, idx) => (
            <div
              key={`${img.url.slice(0, 32)}-${idx}`}
              className={`relative overflow-hidden rounded-xl border bg-muted/30 p-2 ${
                img.isCover ? 'border-primary ring-1 ring-primary/40' : 'border-border'
              }`}
            >
              <img
                src={img.url}
                alt={`Event upload ${idx + 1}`}
                className="h-28 w-full rounded-lg object-cover"
              />
              <div className="mt-2 flex items-center justify-between gap-1">
                <Button
                  type="button"
                  size="xs"
                  variant={img.isCover ? 'default' : 'outline'}
                  onClick={() => handleSetCover(idx)}
                  className="gap-1"
                >
                  <Star className="h-3 w-3" />
                  {img.isCover ? 'Cover' : 'Set Cover'}
                </Button>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label={`Remove image ${idx + 1}`}
                  onClick={() => handleRemove(idx)}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ImagePlus className="h-3.5 w-3.5" />
          Optional — upload one or more images and mark one as Cover (`isCover=true`).
        </p>
      )}
    </div>
  );
}
