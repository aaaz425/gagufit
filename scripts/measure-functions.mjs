// Next 빌드 결과(.next)의 함수별 nft 파일 크기를 markdown 표로 출력
// 사용: node scripts/measure-functions.mjs [.next 경로] [--no-base] [--expand-dirs] [--exclude=정규식]
// --exclude는 해당 경로 파일을 뺀 크기를 계산 - 제외 설정을 넣기 전 효과 추정용
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const args = process.argv.slice(2);
const withBase = !args.includes("--no-base");
// nft 목록의 디렉터리 항목은 기본으로 펼치지 않음 - standalone 복사 결과와 맞춤
const expandDirs = args.includes("--expand-dirs");
const excludes = args
  .filter((a) => a.startsWith("--exclude="))
  .map((a) => new RegExp(a.slice(10)));
const distDir = path.resolve(
  args.find((a) => !a.startsWith("--")) ?? "apps/web/.next",
);
const serverDir = path.join(distDir, "server");
if (!fs.existsSync(serverDir)) {
  console.error(
    `빌드 결과 없음: ${distDir} - 먼저 pnpm --filter @gagufit/web build`,
  );
  process.exit(1);
}
const repoRoot = fs.realpathSync(path.resolve(distDir, "../../.."));

const fmt = (n) =>
  n >= 1024 * 1024
    ? `${(n / 1024 / 1024).toFixed(1)} MB`
    : `${(n / 1024).toFixed(0)} KB`;

function findNft(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) findNft(p, out);
    else if (e.name.endsWith(".nft.json")) out.push(p);
  }
  return out;
}

// 파일 실경로 → {raw, gz}, gz는 파일별 gzip 크기 합으로 zip 크기를 근사
const fileCache = new Map();
function fileSize(real) {
  let v = fileCache.get(real);
  if (!v) {
    const buf = fs.readFileSync(real);
    v = { raw: buf.length, gz: zlib.gzipSync(buf, { level: 6 }).length };
    fileCache.set(real, v);
  }
  return v;
}

function collect(real, out) {
  if (out.has(real)) return;
  let st;
  try {
    st = fs.statSync(real);
  } catch {
    return;
  }
  if (st.isDirectory()) {
    if (expandDirs)
      for (const n of fs.readdirSync(real)) {
        try {
          collect(fs.realpathSync(path.join(real, n)), out);
        } catch {}
      }
  } else if (!excludes.some((re) => re.test(real))) {
    out.add(real);
  }
}

function traceFiles(nftPath) {
  const dir = path.dirname(nftPath);
  const out = new Set();
  for (const f of JSON.parse(fs.readFileSync(nftPath, "utf8")).files) {
    try {
      collect(fs.realpathSync(path.resolve(dir, f)), out);
    } catch {}
  }
  return out;
}

const pnpmRe =
  /node_modules\/\.pnpm\/([^/]+)\/node_modules\/((?:@[^/]+\/)?[^/]+)/;
function pkgOf(real, isChunkOwner = true) {
  const m = real.match(pnpmRe);
  if (m)
    return `${m[2]}@${m[1].match(/^(?:@[^+]+\+)?[^@]+@([^_]+)/)?.[1] ?? "?"}`;
  const rel = path.relative(repoRoot, real);
  const ws = rel.match(/^packages\/([^/]+)/);
  if (ws) return `workspace:@gagufit/${ws[1]}`;
  if (rel.startsWith(path.relative(repoRoot, distDir) + path.sep))
    return isChunkOwner ? ".next" : "app 소스";
  if (rel.startsWith("apps/")) return "app 소스";
  return `기타:${rel.split(path.sep).slice(0, 2).join("/")}`;
}

// 번들 chunk는 소스맵 sourcesContent 비율로 패키지별 크기를 추정
const shareCache = new Map();
function mapShares(chunk) {
  if (shareCache.has(chunk)) return shareCache.get(chunk);
  let res = null;
  try {
    const m = JSON.parse(fs.readFileSync(`${chunk}.map`, "utf8"));
    const w = new Map();
    let total = 0;
    m.sources.forEach((s, i) => {
      const len = (m.sourcesContent?.[i] ?? "").length;
      const key = pkgOf(
        path.resolve(path.dirname(chunk), decodeURIComponent(s)),
        false,
      );
      w.set(key, (w.get(key) ?? 0) + len);
      total += len;
    });
    if (total > 0) res = { w, total };
  } catch {}
  shareCache.set(chunk, res);
  return res;
}

function sum(files) {
  let raw = 0;
  let gz = 0;
  for (const f of files) {
    const s = fileSize(f);
    raw += s.raw;
    gz += s.gz;
  }
  return { raw, gz };
}

// {패키지 → {raw, gz}}
function breakdown(files) {
  const by = new Map();
  const add = (k, raw, gz) => {
    const e = by.get(k) ?? { raw: 0, gz: 0 };
    e.raw += raw;
    e.gz += gz;
    by.set(k, e);
  };
  for (const f of files) {
    const { raw, gz } = fileSize(f);
    const pkg = pkgOf(f);
    const s = pkg === ".next" && f.endsWith(".js") ? mapShares(f) : null;
    if (s)
      for (const [k, w] of s.w)
        add(`(번들) ${k}`, (raw * w) / s.total, (gz * w) / s.total);
    else add(pkg, raw, gz);
  }
  return by;
}

const prerender = (() => {
  try {
    return JSON.parse(
      fs.readFileSync(path.join(distDir, "prerender-manifest.json"), "utf8"),
    ).routes;
  } catch {
    return {};
  }
})();
const routeOf = (rel) =>
  "/" +
  rel
    .replace(/\.nft\.json$/, "")
    .replace(/\/(page|route)\.js$/, "")
    .replace(/^app\//, "")
    .split("/")
    .filter((s) => !/^\(.*\)$/.test(s))
    .join("/");

const baseNft = path.join(distDir, "next-server.js.nft.json");
const base =
  withBase && fs.existsSync(baseNft) ? traceFiles(baseNft) : new Set();

const fns = findNft(serverDir)
  .sort()
  .map((p) => {
    const files = traceFiles(p);
    for (const f of base) files.add(f);
    const route = routeOf(path.relative(serverDir, p));
    return {
      route,
      files,
      ...sum(files),
      // prerender된 라우트는 Vercel에서 정적 파일이라 함수가 안 될 수 있음
      prerendered:
        route in prerender || route.replace(/\.[a-z]+$/, "") in prerender,
      by: breakdown(files),
    };
  })
  .sort((a, b) => b.raw - a.raw);

const union = new Set(fns.flatMap((f) => [...f.files]));
const total = sum(union);

console.log(`# 함수 번들 크기 측정\n`);
console.log(
  `- 입력 \`${path.relative(process.cwd(), distDir) || "."}\`, 함수 후보 ${fns.length}개`,
);
console.log(
  `- next-server 공통 파일 ${withBase ? `포함 (${fmt(sum(base).raw)})` : "제외"}, 디렉터리 항목 ${expandDirs ? "펼침" : "펼치지 않음"}`,
);
console.log(`- 압축 = 파일별 gzip 합, 실제 zip 크기의 근사`);
console.log(
  `- 함수별 합계의 총합 ${fmt(fns.reduce((a, f) => a + f.raw, 0))} (압축 ${fmt(fns.reduce((a, f) => a + f.gz, 0))}), 중복 제거한 전체 ${fmt(total.raw)} (압축 ${fmt(total.gz)})`,
);
console.log(`- 정적 = prerender 라우트, Vercel에서 함수가 안 될 수 있음\n`);

console.log(`## 함수별\n`);
console.log(
  `| 라우트 | 크기 | 압축 | 파일 수 | 정적 |\n|---|---:|---:|---:|---|`,
);
for (const f of fns)
  console.log(
    `| \`${f.route}\` | ${fmt(f.raw)} | ${fmt(f.gz)} | ${f.files.size} | ${f.prerendered ? "O" : ""} |`,
  );

const pkgs = new Map();
for (const f of fns) {
  for (const [k, n] of f.by) {
    const e = pkgs.get(k) ?? { max: 0, gz: 0, fns: 0 };
    e.max = Math.max(e.max, n.raw);
    e.gz = Math.max(e.gz, n.gz);
    e.fns++;
    pkgs.set(k, e);
  }
}
console.log(`\n## 패키지별 (함수 하나 기준 최대 크기 순)\n`);
console.log(`- (번들) = chunk 안에 번들된 소스, 소스맵 비율로 추정\n`);
console.log(
  `| 패키지 | 크기 | 압축 | 함수 수 | 구분 |\n|---|---:|---:|---:|---|`,
);
for (const [k, e] of [...pkgs]
  .sort((a, b) => b[1].max - a[1].max)
  .slice(0, 30)) {
  console.log(
    `| ${k} | ${fmt(e.max)} | ${fmt(e.gz)} | ${e.fns}/${fns.length} | ${e.fns === fns.length ? "공통" : "일부"} |`,
  );
}
