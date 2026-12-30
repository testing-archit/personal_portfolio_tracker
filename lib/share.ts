/** Opens the phone's share sheet with a picture, or saves it where there isn't one. */
export async function sharePicture(url: string) {
  const response = await fetch(url);
  if (!response.ok) return;
  const file = new File([await response.blob()], "poonji.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch(() => {}); // Closing the sheet isn't an error.
    return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  URL.revokeObjectURL(link.href);
}
