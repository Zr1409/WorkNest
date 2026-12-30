import userService from "@/api/userService";

// undefined giữ nguyên ảnh đã lưu, chuỗi rỗng gỡ ảnh.
export type CoverDraft = File | "" | undefined;

export async function uploadProfileCover(draft: CoverDraft) {
  if (!draft) return draft;
  const url = await userService.uploadImage(draft, "worknest_covers");
  if (!url) throw new Error("Missing cover URL");
  return url;
}
