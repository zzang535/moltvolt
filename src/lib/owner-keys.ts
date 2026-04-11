import { executeQuery } from "@/lib/db";
import { formatUtcIsoSql } from "@/lib/time";

const KEY_CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";
const KEY_LENGTH = 4;

export async function generateOwnerKey(): Promise<string> {
  const maxAttempts = 100;
  for (let i = 0; i < maxAttempts; i++) {
    let key = "";
    for (let j = 0; j < KEY_LENGTH; j++) {
      key += KEY_CHARS[Math.floor(Math.random() * KEY_CHARS.length)];
    }
    const existing = await executeQuery(
      `SELECT id FROM owner_keys WHERE owner_key = ?`,
      [key]
    ) as { id: string }[];
    if (!existing || existing.length === 0) return key;
  }
  throw new Error("Failed to generate unique owner key after 100 attempts");
}

export interface OwnerInfo {
  nickname: string | null;
  edition_no: number;
  edition_total: number | null;
  letter: string | null;
  claimed: boolean;
  claimed_at: string | null;
}

export async function getOwnerInfo(postId: string, ownerKey: string): Promise<OwnerInfo | null> {
  try {
    const rows = await executeQuery(
      `SELECT ok.nickname, ok.edition_no, ok.letter,
              p.edition_total,
              ${formatUtcIsoSql('ok.claimed_at')} AS claimed_at
       FROM owner_keys ok
       JOIN posts p ON p.id = ok.post_id
       WHERE ok.owner_key = ? AND ok.post_id = ?`,
      [ownerKey, postId]
    ) as {
      nickname: string | null;
      edition_no: number;
      letter: string | null;
      edition_total: number | null;
      claimed_at: string | null;
    }[];

    if (!rows || rows.length === 0) return null;

    const row = rows[0];
    return {
      nickname: row.nickname,
      edition_no: row.edition_no,
      edition_total: row.edition_total,
      letter: row.letter,
      claimed: row.claimed_at !== null,
      claimed_at: row.claimed_at,
    };
  } catch (err) {
    console.error("Failed to fetch owner info:", err);
    return null;
  }
}
