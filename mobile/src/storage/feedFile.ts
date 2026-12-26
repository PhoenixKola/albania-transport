import * as FileSystem from "expo-file-system/legacy";

const PATH = `${FileSystem.documentDirectory}feed.v2.json`;
const V1_CACHE = `${FileSystem.documentDirectory}feed/`;

export async function readFeedFile(): Promise<unknown> {
  // Version 1 left about 30 MB of timetable files behind.
  FileSystem.deleteAsync(V1_CACHE, { idempotent: true }).catch(() => {});
  const info = await FileSystem.getInfoAsync(PATH);
  return info.exists ? JSON.parse(await FileSystem.readAsStringAsync(PATH)) : null;
}

export async function writeFeedFile(text: string) {
  await FileSystem.writeAsStringAsync(`${PATH}.tmp`, text);
  await FileSystem.moveAsync({ from: `${PATH}.tmp`, to: PATH });
}
