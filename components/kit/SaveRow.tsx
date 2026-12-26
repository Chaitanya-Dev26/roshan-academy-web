import { Button } from "./controls";
import { Icon } from "./icons";
import { Notice } from "./ui";

/** Save button with "Saved" or the problem beside it */
export function SaveRow({ state, pending, label = "Save changes", saved = "Saved" }: { state: { error?: string; saved?: boolean } | undefined; pending: boolean; label?: string; saved?: string }) {
  return (
    <div className="space-y-4">
      {state?.error && !pending && <Notice tone="error">{state.error}</Notice>}
      <div className="flex items-center gap-4">
        <Button type="submit" variant="primary" pending={pending}>
          {label}
        </Button>
        {state?.saved && !pending && (
          <p role="status" className="flex items-center gap-1.5 text-[14px] font-medium">
            <Icon name="check" stroke={1.9} /> {saved}
          </p>
        )}
      </div>
    </div>
  );
}
