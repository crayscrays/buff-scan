"""Download one licensed MM-Fit source video and optionally extract a short training clip.
Python 3 standard library; ffmpeg is only needed when extracting clips.
No dataset files are included in the repository.
"""
import argparse, hashlib, json, pathlib, subprocess, urllib.request

RECORD = "7607736"
API = "https://zenodo.org/api/records/" + RECORD

def checked_record(record):
    license_id = record.get("metadata", {}).get("license", {}).get("id", "").lower()
    if license_id != "cc-by-4.0":
        raise ValueError("Expected CC BY 4.0 on this exact release; stop and inspect its terms.")
    files = record.get("files", [])
    return [f for f in files if f["key"].endswith(".mp4") and "rgb" in f["key"].lower()]

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--list", action="store_true", help="List source videos and their sizes without downloading.")
    parser.add_argument("--file", help="Exact RGB video filename from --list.")
    parser.add_argument("--output", type=pathlib.Path, default=pathlib.Path("training/data"))
    parser.add_argument("--start", type=float, default=0)
    parser.add_argument("--seconds", type=float, help="Extract a 1–180 second MP4 clip.")
    parser.add_argument("--participant", help="Consistent MM-Fit participant ID, NOT a different ID for each video.")
    parser.add_argument("--label", help="Manually verified exercise label for the extracted interval.")
    args = parser.parse_args()
    if args.seconds is not None and not (1 <= args.seconds <= 180 and args.start >= 0 and args.participant and args.label):
        parser.error("Extraction requires --seconds 1–180, --start >= 0, --participant and --label.")
    with urllib.request.urlopen(API, timeout=60) as response:
        record = json.load(response)
    files = checked_record(record)
    if args.list or not args.file:
        print(json.dumps([{"file": f["key"], "bytes": f["size"]} for f in files], indent=2))
        return
    item = next((f for f in files if f["key"] == args.file), None)
    if item is None:
        parser.error("Choose an RGB file returned by --list.")
    args.output.mkdir(parents=True, exist_ok=True)
    path = args.output / pathlib.Path(item["key"]).name
    checksum = item["checksum"]
    if not checksum.startswith("md5:"):
        raise ValueError("Unexpected checksum format; inspect record before downloading.")
    if not path.exists():
        print("Downloading", item["key"], "bytes:", item["size"], flush=True)
        temp = path.with_suffix(".part")
        try:
            with urllib.request.urlopen(item["links"]["self"], timeout=120) as response, temp.open("wb") as target:
                while True:
                    chunk = response.read(1024 * 1024)
                    if not chunk:
                        break
                    target.write(chunk)
            temp.replace(path)
        except Exception:
            temp.unlink(missing_ok=True)
            raise
    digest = hashlib.md5()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    if digest.hexdigest() != checksum.split(":", 1)[1]:
        raise ValueError("Checksum mismatch. Remove the incomplete source file and retry.")
    provenance = {"source": "MM-Fit", "record": RECORD, "url": "https://zenodo.org/records/" + RECORD,
                  "license": "CC-BY-4.0", "original": item["key"], "checksum": checksum,
                  "attribution": "David Strömbäck, Sangxia Huang, Valentin Radu. MM-Fit (2020). DOI: 10.1145/3432701"}
    manifest_path = path.with_suffix(".provenance.json")
    if args.seconds is not None:
        clip = path.with_name(path.stem + "-clip-" + str(args.start) + "-" + str(args.seconds) + ".mp4")
        # No shell interpolation. ffmpeg refuses to overwrite an existing clip.
        subprocess.run(["ffmpeg", "-n", "-ss", str(args.start), "-i", str(path), "-t", str(args.seconds),
                        "-an", "-vf", "scale='min(960,iw)':-2", "-c:v", "libx264", "-crf", "26",
                        "-movflags", "+faststart", str(clip)], check=True)
        manifest_path = clip.with_suffix(".provenance.json")
        provenance.update({"clip": clip.name, "start": args.start, "seconds": args.seconds,
                           "participant": args.participant, "label": args.label})
        print("Upload this clip to Buff Scan:", clip)
    manifest_path.write_text(json.dumps(provenance, indent=2), encoding="utf-8")
    print("Source verified. Keep the attribution with any derived training examples.")

if __name__ == "__main__":
    main()
