import assert from "node:assert/strict";
import { parseMusicSource } from "../lib/music/parse-source.ts";

const videoId = "dQw4w9WgXcQ";
const playlistId = "PL1234_ab-CD";

for (const link of [
  `https://youtube.com/watch?v=${videoId}`,
  `https://www.youtube.com/watch?feature=share&v=${videoId}&t=42`,
  `https://youtu.be/${videoId}?t=42`,
  `https://music.youtube.com/watch?v=${videoId}`,
  `https://youtube.com/embed/${videoId}`,
  `https://youtube.com/shorts/${videoId}`,
  `m.youtube.com/watch?v=${videoId}`,
  `youtube.com/watch?v=${videoId}   `,
]) {
  assert.deepEqual(parseMusicSource(link), { type: "video", videoId }, link);
}

for (const link of [
  `https://youtube.com/playlist?list=${playlistId}`,
  `https://youtube.com/watch?list=${playlistId}&feature=shared`,
]) {
  assert.deepEqual(
    parseMusicSource(link),
    { type: "playlist", playlistId },
    link,
  );
}

for (const link of [
  "https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ",
  "javascript:alert(1)",
  "ftp://youtube.com/watch?v=dQw4w9WgXcQ",
  "https://youtube.com/watch?v=short",
  "https://youtu.be/",
  "https://youtube.com/embed/dQw4w9WgXcQ/extra",
  "https://youtube.com/playlist?list=bad%20id",
  "https://youtube.com/watch?v=javascript:alert(1)",
  `https://youtube.com/watch?v=${videoId}&x=${"a".repeat(2_100)}`,
]) {
  assert.equal(parseMusicSource(link), null, link);
}

console.log("Music link parsing checks passed.");
