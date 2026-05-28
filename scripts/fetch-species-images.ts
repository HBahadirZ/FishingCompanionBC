/**
 * Download species photos from Wikimedia Commons → public/images/fish/*.webp
 * Run: npm run fetch:species-images
 */
import { access, mkdir, writeFile } from "fs/promises";
import path from "path";
import sharp from "sharp";

const OUT_DIR = path.join(process.cwd(), "public", "images", "fish");
const SIZE = 400;
const USER_AGENT = "FishingCompanion/1.0 (species image build)";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const SPECIES_FILES: Array<{
  slug: string;
  fileTitles: string[];
  wikipediaTitles?: string[];
  title: string;
  author: string;
  license: string;
}> = [
  { slug: "brown-bullhead-catfish", fileTitles: ["Ameiurus nebulosus.jpg"], wikipediaTitles: ["Brown bullhead"], title: "Brown bullhead", author: "Chris Light", license: "CC BY-SA 4.0" },
  { slug: "bull-trout", fileTitles: ["Salvelinus confluentus.jpg"], wikipediaTitles: ["Bull trout"], title: "Bull trout", author: "USFWS", license: "Public domain" },
  { slug: "chinook-salmon", fileTitles: ["Chinook salmon.jpg"], wikipediaTitles: ["Chinook salmon"], title: "Chinook salmon", author: "USFWS", license: "Public domain" },
  { slug: "chum-salmon", fileTitles: ["Chum salmon dead.jpg", "Oncorhynchus keta.jpg"], wikipediaTitles: ["Chum salmon"], title: "Chum salmon", author: "USFWS", license: "Public domain" },
  { slug: "coho-salmon", fileTitles: ["Coho salmon.jpg"], wikipediaTitles: ["Coho salmon"], title: "Coho salmon", author: "USFWS", license: "Public domain" },
  { slug: "common-carp", fileTitles: ["Cyprinus carpio.jpeg"], wikipediaTitles: ["Common carp"], title: "Common carp", author: "Karelj", license: "CC BY-SA 3.0" },
  { slug: "crappie-black", fileTitles: ["Pomoxis nigromaculatus.jpg"], wikipediaTitles: ["Black crappie"], title: "Black crappie", author: "USFWS", license: "Public domain" },
  { slug: "cutthroat-trout", fileTitles: ["Oncorhynchus clarkii.jpg"], wikipediaTitles: ["Cutthroat trout"], title: "Cutthroat trout", author: "USFWS", license: "Public domain" },
  { slug: "dolly-varden", fileTitles: ["Dolly Varden char.jpg"], wikipediaTitles: ["Dolly Varden trout"], title: "Dolly Varden", author: "USFWS", license: "Public domain" },
  { slug: "kokanee", fileTitles: ["Oncorhynchus nerka.jpg", "Sockeye salmon.jpg"], wikipediaTitles: ["Sockeye salmon"], title: "Kokanee", author: "USFWS", license: "Public domain" },
  { slug: "lake-trout", fileTitles: ["Salvelinus namaycush.jpg"], wikipediaTitles: ["Lake trout"], title: "Lake trout", author: "USFWS", license: "Public domain" },
  { slug: "largemouth-bass", fileTitles: ["Micropterus salmoides.jpg"], wikipediaTitles: ["Largemouth bass"], title: "Largemouth bass", author: "USFWS", license: "Public domain" },
  { slug: "mountain-whitefish", fileTitles: ["Prosopium williamsoni.jpg"], wikipediaTitles: ["Mountain whitefish"], title: "Mountain whitefish", author: "USFWS", license: "Public domain" },
  { slug: "northern-pikeminnow", fileTitles: ["Ptychocheilus oregonensis.jpg"], wikipediaTitles: ["Northern pikeminnow"], title: "Northern pikeminnow", author: "USFWS", license: "Public domain" },
  { slug: "peamouth-chub", fileTitles: ["Mylocheilus caurinus.jpg"], wikipediaTitles: ["Peamouth", "Mylocheilus caurinus"], title: "Peamouth chub", author: "USFWS", license: "Public domain" },
  { slug: "pink-salmon", fileTitles: ["Oncorhynchus gorbuscha.jpg"], wikipediaTitles: ["Pink salmon"], title: "Pink salmon", author: "USFWS", license: "Public domain" },
  { slug: "prickly-sculpin", fileTitles: ["Cottus asper.jpg"], wikipediaTitles: ["Prickly sculpin", "Cottus asper"], title: "Prickly sculpin", author: "USFWS", license: "Public domain" },
  { slug: "pumpkinseed-bluegill", fileTitles: ["Lepomis gibbosus 1.jpg"], wikipediaTitles: ["Pumpkinseed", "Lepomis gibbosus"], title: "Pumpkinseed", author: "USFWS", license: "Public domain" },
  { slug: "rainbow-trout", fileTitles: ["Oncorhynchus mykiss.jpg", "Rainbow trout.png"], wikipediaTitles: ["Rainbow trout"], title: "Rainbow trout", author: "USFWS", license: "Public domain" },
  { slug: "smallmouth-bass", fileTitles: ["Micropterus dolomieu.jpg"], wikipediaTitles: ["Smallmouth bass"], title: "Smallmouth bass", author: "USFWS", license: "Public domain" },
  { slug: "smelt", fileTitles: ["Hypomesus pretiosus.jpg"], wikipediaTitles: ["Surf smelt", "Hypomesus pretiosus", "Eulachon"], title: "Surf smelt", author: "WDFW", license: "CC BY 2.0" },
  { slug: "sockeye-salmon", fileTitles: ["Sockeye salmon.jpg"], wikipediaTitles: ["Sockeye salmon"], title: "Sockeye salmon", author: "USFWS", license: "Public domain" },
  { slug: "steelhead", fileTitles: ["Rainbow trout.png"], wikipediaTitles: ["Steelhead"], title: "Steelhead", author: "USFWS", license: "Public domain" },
  { slug: "sturgeon", fileTitles: ["White Sturgeon.jpg", "Acipenser transmontanus.jpg"], wikipediaTitles: ["White sturgeon", "Acipenser transmontanus"], title: "White sturgeon", author: "USFWS", license: "Public domain" },
];

function filePathUrl(fileTitle: string): string {
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(fileTitle)}`;
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function downloadFromWikipedia(title: string): Promise<Buffer | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    await sleep(1000 + attempt * 500);
    try {
      const res = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
        { headers: { "User-Agent": USER_AGENT } },
      );
      if (!res.ok) continue;
      const data = (await res.json()) as { thumbnail?: { source: string } };
      const thumb = data.thumbnail?.source;
      if (!thumb) continue;
      const img = await fetch(thumb, { headers: { "User-Agent": USER_AGENT } });
      if (!img.ok) continue;
      const buf = Buffer.from(await img.arrayBuffer());
      if (buf.length > 500) return buf;
    } catch {
      /* retry */
    }
  }
  return null;
}

async function downloadFile(fileTitle: string): Promise<Buffer | null> {
  await sleep(1200);
  const res = await fetch(filePathUrl(fileTitle), {
    headers: { "User-Agent": USER_AGENT },
    redirect: "follow",
  });
  if (!res.ok) return null;
  const type = res.headers.get("content-type") ?? "";
  if (!type.startsWith("image/")) return null;
  return Buffer.from(await res.arrayBuffer());
}

async function fetchAndConvert(entry: (typeof SPECIES_FILES)[0]) {
  const outPath = path.join(OUT_DIR, `${entry.slug}.webp`);
  const force = process.argv.includes("--force");
  if (!force && (await exists(outPath))) {
    console.log(`  skip ${entry.slug}.webp (exists)`);
    return entry.fileTitles[0]!;
  }

  let buf: Buffer | null = null;
  let usedFile = entry.fileTitles[0]!;
  for (const fileTitle of entry.fileTitles) {
    buf = await downloadFile(fileTitle);
    if (buf) {
      usedFile = fileTitle;
      break;
    }
  }
  const wiki = entry.wikipediaTitles ?? [];
  for (const wikiTitle of wiki) {
    if (buf) break;
    buf = await downloadFromWikipedia(wikiTitle);
    if (buf) usedFile = `Wikipedia:${wikiTitle}`;
  }
  if (!buf) throw new Error(`No image for ${entry.slug}: ${entry.fileTitles.join(", ")}`);

  await sharp(buf)
    .resize(SIZE, SIZE, {
      fit: "contain",
      position: "centre",
      background: { r: 30, g: 41, b: 59, alpha: 1 },
    })
    .webp({ quality: 82 })
    .toFile(outPath);
  console.log(`  ${entry.slug}.webp ← ${usedFile}`);
  return usedFile;
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  console.log("Fetching species images from Wikimedia Commons…");
  const lines: string[] = [
    "# Fish species images — Wikimedia Commons",
    "",
    "Images are used under the licenses listed below. Sources: https://commons.wikimedia.org",
    "",
  ];

  for (const entry of SPECIES_FILES) {
    const usedFile = await fetchAndConvert(entry);
    const page = `https://commons.wikimedia.org/wiki/File:${usedFile.replace(/ /g, "_")}`;
    lines.push(
      `## ${entry.slug}.webp`,
      `- **Subject:** ${entry.title}`,
      `- **File:** ${usedFile}`,
      `- **Author:** ${entry.author}`,
      `- **License:** ${entry.license}`,
      `- **Source:** ${page}`,
      "",
    );
  }

  await writeFile(path.join(OUT_DIR, "ATTRIBUTION.md"), lines.join("\n"));
  console.log(`Done: ${SPECIES_FILES.length} images → ${OUT_DIR}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
