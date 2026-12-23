import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { inflateRawSync, crc32 } from "node:zlib";
import { writeFileSync } from "node:fs";
async function range(bytes) {
  return (
    await promisify(execFile)(
      "curl.exe",
      [
        "--retry",
        "3",
        "-fsS",
        "-r",
        bytes,
        "https://fastdl.mongodb.org/windows/mongodb-windows-x86_64-7.0.14.zip",
      ],
      { encoding: "buffer", maxBuffer: 64000000 },
    )
  ).stdout;
}
const tail = await range("-8192");
let i = tail.indexOf(Buffer.from("PK\x01\x02"));
while (i >= 0) {
  const name = tail.toString(
    "utf8",
    i + 46,
    i + 46 + tail.readUInt16LE(i + 28),
  );
  if (name.endsWith("/mongod.exe")) {
    const start = tail.readUInt32LE(i + 42),
      size = tail.readUInt32LE(i + 20);
    console.log(name, start, size);
    const step = Math.ceil((size + 1024) / 5);
    const buf = Buffer.concat(
      await Promise.all(
        Array.from({ length: 5 }, (_, j) =>
          range(start + j * step + "-" + (start + (j + 1) * step - 1)),
        ),
      ),
    );
    const header = 30 + buf.readUInt16LE(26) + buf.readUInt16LE(28);
    const exe = inflateRawSync(buf.subarray(header, header + size));
    if (crc32(exe) !== tail.readUInt32LE(i + 16)) throw Error("CRC mismatch");
    writeFileSync("mongod7.exe", exe, { flag: "wx" });
    break;
  }
  i = tail.indexOf(Buffer.from("PK\x01\x02"), i + 4);
}
if (i < 0) throw Error("Server missing");
