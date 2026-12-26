"use client";

import { useActionState, useRef, useState } from "react";
import { removeModuleCover, setModuleCover, updateModule } from "@/app/(admin)/admin/content/actions";
import type { Tier } from "@/lib/course-meta";
import { Button, Select, TextArea, TextField } from "@/components/kit/controls";
import { SaveRow } from "@/components/kit/SaveRow";
import { Icon } from "@/components/kit/icons";
import { ActionButton } from "@/components/kit/Modal";
import { Notice } from "@/components/kit/ui";
import { tierOptions } from "./ModuleDialogs";

export type ModuleValues = { id: string; title: string; slug: string; description: string; outcomes: string; minTier: Tier };

export function ModuleForm({ module: m }: { module: ModuleValues }) {
  const [state, action, pending] = useActionState(updateModule.bind(null, m.id), undefined);
  return (
    <form action={action} className="space-y-5">
      <TextField label="Title" name="title" required minLength={2} maxLength={120} defaultValue={m.title} />
      <TextArea label="Short description" name="description" rows={3} maxLength={2000} defaultValue={m.description} hint="Shown on the course page and at the top of the module." />
      <TextArea label="What students will learn" name="outcomes" rows={6} maxLength={2000} defaultValue={m.outcomes} hint="One point per line." />
      <Select label="Who can watch" name="minTier" defaultValue={m.minTier} options={tierOptions} />
      <PageAddress slug={m.slug} prefix="/learn/" />
      <SaveRow state={state} pending={pending} />
    </form>
  );
}

/** The last part of the page's address. Folded away: most people never need it. */
export function PageAddress({ slug, prefix }: { slug: string; prefix: string }) {
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded text-[13px] font-medium text-muted transition-colors hover:text-fg [&::-webkit-details-marker]:hidden">
        <Icon name="right" className="size-3 transition-transform group-open:rotate-90" stroke={1.6} /> Page address
      </summary>
      <div className="mt-3">
        <TextField
          label={`${prefix}…`}
          name="slug"
          defaultValue={slug}
          maxLength={80}
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          title="Lowercase letters, numbers and dashes"
          hint="Lowercase letters, numbers and dashes. Links people saved stop working if you change it."
        />
      </div>
    </details>
  );
}

const W = 1280;
const H = 720;

/** Crop to 16:9 around the middle and shrink, in the browser, so only a small file is sent and stored */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const scale = Math.max(W / img.width, H / img.height);
  const [w, h] = [img.width * scale, img.height * scale];
  const ctx = canvas.getContext("2d")!;
  // Pictures with a transparent background get white, not black
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  img.close();
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("Couldn't read the picture"))), "image/jpeg", 0.82));
}

/** A module's picture on the course page */
export function CoverPicker({ moduleId, coverUrl, children }: { moduleId: string; coverUrl: string | null; /** What students see while there's no picture */ children: React.ReactNode }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function choose(file: File) {
    setBusy(true);
    setError("");
    try {
      const data = new FormData();
      data.set("cover", await shrink(file), "cover.jpg");
      const result = await setModuleCover(moduleId, data);
      if (result.error) setError(result.error);
    } catch {
      setError("That picture couldn't be read. Use a JPG, PNG or WebP file.");
    }
    setBusy(false);
  }

  return (
    <div>
      <div className="relative aspect-video overflow-hidden rounded-lg border border-line bg-surface-2">
        {coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- small picture from our own database
          <img src={coverUrl} alt="Current picture" className="mono-img size-full object-cover" />
        ) : (
          children
        )}
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-muted">{coverUrl ? "Shown on the course page, in black and white." : "No picture yet, so students see this drawing or the first lesson's video image."} Wide pictures work best.</p>
      {error && (
        <div className="mt-3">
          <Notice tone="error">{error}</Notice>
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void choose(f);
        }}
      />
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" pending={busy} onClick={() => input.current?.click()}>
          {!busy && <Icon name="image" />} {coverUrl ? "Change picture" : "Choose picture"}
        </Button>
        {coverUrl && (
          <ActionButton variant="quiet" action={removeModuleCover.bind(null, moduleId)} confirm={{ title: "Remove this picture?", body: "Students will see the drawing instead.", label: "Remove picture", cancel: "Keep it" }}>
            Remove
          </ActionButton>
        )}
      </div>
    </div>
  );
}
