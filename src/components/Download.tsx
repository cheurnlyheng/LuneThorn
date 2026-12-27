import { Download as Arrow, CircleCheck, X } from "lucide-react";
import type { Sound } from "../lib/catalog";
import {
  download,
  cancelDownload,
  estimate,
  removeDownload,
  useDownloads,
} from "../offline/downloads";
export function Download({ s }: { s: Sound }) {
  const { saved, progress, errors } = useDownloads(),
    busy = progress[s.id] >= 0,
    done = !!saved[s.id];
  return (
    <button
      className="download"
      title={errors[s.id] || undefined}
      onClick={() => {
        if (busy) cancelDownload(s.id);
        else if (done) {
          if (confirm("Remove " + s.name + " from offline storage?"))
            void removeDownload(s);
        } else void download(s);
      }}
    >
      <span className="sr-only">
        {busy ? "Cancel download " : done ? "Remove download " : "Download "}
        {s.name}{" "}
      </span>
      {busy ? (
        <X size={15} />
      ) : done ? (
        <CircleCheck size={16} color="#97e9cf" />
      ) : (
        <Arrow size={16} />
      )}
      <small>
        {busy
          ? progress[s.id] + "%"
          : done
            ? "Offline"
            : errors[s.id]
              ? "Retry"
              : Math.ceil(estimate(s) / 1000) + " kB"}
      </small>
    </button>
  );
}
