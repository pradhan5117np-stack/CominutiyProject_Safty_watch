export function validateFootage(file: File) {
  if (!["video/mp4", "video/webm"].includes(file.type))
    throw new Error("Choose an MP4 or WebM video.");
  if (!file.size || file.size > 25 * 1024 * 1024)
    throw new Error("Choose a video up to 25 MB.");
}
async function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("safety-watch-footage", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("clips");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("Video storage is unavailable."));
  });
}
export async function saveLocalFootage(path: string, file: Blob) {
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("clips", "readwrite");
      tx.objectStore("clips").put(file, path);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(
          new Error(
            "Could not store the video. Check available browser storage.",
          ),
        );
    });
  } finally {
    db.close();
  }
}
export async function readLocalFootage(path: string) {
  const db = await database();
  try {
    return await new Promise<Blob>((resolve, reject) => {
      const request = db.transaction("clips").objectStore("clips").get(path);
      request.onsuccess = () =>
        request.result
          ? resolve(request.result as Blob)
          : reject(new Error("Video unavailable."));
      request.onerror = () => reject(new Error("Video unavailable."));
    });
  } finally {
    db.close();
  }
}
