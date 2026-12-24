// Inside a Claude artifact files are saved through its downloads capability;
// anywhere else a normal browser download is used.
const hosted = !!window.claude?.use;
export const downloads = hosted ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null);
export const canSave = downloads.then((d) => !hosted || !!d);

export async function saveFile(filename, blob) {
  if (hosted) {
    const d = await downloads;
    if (!d) return 'Saving is not available in this view.';
    try {
      await d.save({ filename, data: blob });
    } catch (e) {
      if (e?.code === 'declined') return 'Not saved. Choose save again when you’re ready.';
      if (e?.code === 'host_unavailable') return 'This app can’t save files. Open the page in a browser to save.';
      return 'Saving didn’t work. Please try again.';
    }
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  return `Saved ${filename}.`;
}

export const letterName = (name, ext) =>
  `Letter for ${name.replace(/[\\/:*?"<>|.]/g, '').slice(0, 60).trim()}.${ext}`;
