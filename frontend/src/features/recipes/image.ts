/** True when the recipe has an image address worth showing (sample data sometimes holds "string"). */
export function hasUsableImage(imageUrl: string | null | undefined): imageUrl is string {
  return !!imageUrl && imageUrl.trim().length > 0 && imageUrl !== "string" && URL.canParse(imageUrl);
}
