import React, { useRef, useState } from 'react';
import { PlaylistSource } from '../types/iptv';
import { parseM3UContent, SAMPLE_M3U_TEXT } from '../utils/m3uParser';

interface UploadM3UModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportPlaylist: (playlist: PlaylistSource) => void;
  onOpenFullSetup: () => void;
}

export const UploadM3UModal: React.FC<UploadM3UModalProps> = ({
  isOpen,
  onClose,
  onImportPlaylist,
  onOpenFullSetup,
}) => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const processText = (text: string, fileName: string) => {
    const parsed = parseM3UContent(text);
    if (parsed.channels.length === 0) {
      setErrorMsg(`No valid #EXTINF channels found in ${fileName}.`);
      return;
    }
    const newPlaylist: PlaylistSource = {
      id: `pl-${Date.now()}`,
      name: fileName.replace(/\.(m3u8?|txt)$/i, '') || 'Uploaded M3U',
      sourceLabel: fileName,
      importType: 'file',
      epgUrl: parsed.epgUrl,
      reportedChannelCount: parsed.channels.length,
      lastSyncedLabel: 'EPG synced just now',
      iconName: 'playlist_add_check',
      channels: parsed.channels,
    };
    setErrorMsg(null);
    onImportPlaylist(newPlaylist);
    onClose();
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      processText(text, file.name);
    } catch {
      setErrorMsg('Failed to read the selected file.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-scrim/50 flex items-end md:items-center justify-center p-4 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-m3u-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md lg:max-w-lg rounded-xl bg-surface-container-lowest border border-outline-variant p-6 flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 id="upload-m3u-title" className="font-headline text-headline-sm text-on-surface">
            Upload M3U Playlist
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full bg-surface-container text-on-surface flex items-center justify-center hover:bg-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <p className="font-body text-body-md text-on-surface-variant">
          Import a local .m3u or .m3u8 file from your computer or USB drive to populate Live TV &amp; EPG channels.
        </p>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFile(e.dataTransfer.files?.[0]);
          }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className="flex flex-col items-center justify-center gap-2 p-6 lg:p-8 rounded-lg border border-dashed border-primary bg-surface-container-low hover:bg-primary-soft/30 cursor-pointer text-center transition-colors"
        >
          <span className="material-symbols-outlined text-[32px] text-primary">upload_file</span>
          <span className="font-body text-label-lg text-primary">Browse .m3u / .m3u8 file</span>
          <span className="font-mono text-mono-sm text-on-surface-variant">
            Supports UTF-8 &amp; XMLTV EPG tags
          </span>
          <input
            ref={inputRef}
            type="file"
            accept=".m3u,.m3u8,.txt"
            onChange={(e) => handleFile(e.target.files?.[0])}
            className="hidden"
          />
        </div>

        {errorMsg && (
          <div className="px-3 py-2 rounded-md bg-error-container text-on-error-container font-body text-body-md">
            {errorMsg}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => processText(SAMPLE_M3U_TEXT, 'sample_living_room.m3u8')}
            className="font-body text-label-sm text-primary hover:underline cursor-pointer"
          >
            Try Sample M3U
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenFullSetup();
            }}
            className="font-body text-label-sm text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            URL &amp; Xtream Setup →
          </button>
        </div>
      </div>
    </div>
  );
};
