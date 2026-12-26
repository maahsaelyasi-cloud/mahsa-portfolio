import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SITE = "https://maahsaelyasi-cloud.github.io/mahsa-portfolio";
const LINKEDIN = "https://www.linkedin.com/in/mahsa-elyasi-mohammadi";

function getField(body, heading) {
  const marker = "### " + heading;
  const start = body.indexOf(marker);
  if (start < 0) return "";
  let value = body.slice(start + marker.length).replace(/^\s*\r?\n/, "");
  const next = value.search(/\r?\n###\s+/);
  if (next >= 0) value = value.slice(0, next);
  value = value.trim();
  return value === "_No response_" ? "" : value;
}
function esc(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function clean(value = "") { return String(value).replace(/\r/g, "").trim(); }
function metaDescription(value = "") {
  const text = clean(value).replace(/\s+/g, " ");
  if (text.length <= 160) return text;
  const shortened = text.slice(0, 157).replace(/\s+\S*$/, "").trim();
  return shortened + "…";
}
function paragraphs(value) {
  return clean(value).split(/\n\s*\n/).filter(Boolean)
    .map(p => "<p>" + esc(p).replace(/\n/g, "<br>") + "</p>").join("\n");
}
function safeImage(value) {
  if (!value) return SITE + "/mahsa-photo.png";
  try {
    const u = new URL(value);
    if (u.protocol !== "https:") return SITE + "/mahsa-photo.png";
    // LinkedIn CDN image URLs can be signed and expire; keep generated pages stable.
    if (u.hostname === "media.licdn.com" && (u.searchParams.has("e") || u.searchParams.has("t"))) return SITE + "/mahsa-photo.png";
    return u.href;
  } catch { return SITE + "/mahsa-photo.png"; }
}
function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("تاریخ باید با قالب YYYY-MM-DD باشد.");
  const d = new Date(value + "T00:00:00Z");
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0,10) !== value) throw new Error("تاریخ واردشده معتبر نیست.");
  return value;
}

const eventPath = process.env.GITHUB_EVENT_PATH;
if (!eventPath || !fs.existsSync(eventPath)) throw new Error("GitHub event payload not found.");
const event = JSON.parse(fs.readFileSync(eventPath, "utf8"));
const issue = event.issue;
if (!issue || !issue.body || !issue.number) throw new Error("Issue body or number is missing.");
const body = issue.body;
const title = clean(getField(body, "عنوان پست"));
const content = clean(getField(body, "متن کامل پست"));
const linkedinUrl = clean(getField(body, "لینک پست لینکدین"));
const publishedAt = validDate(clean(getField(body, "تاریخ انتشار")));
const description = clean(getField(body, "توضیح کوتاه برای گوگل"));
const category = clean(getField(body, "دسته‌بندی")) || "یادداشت‌ها و تجربه‌ها";
const keywords = clean(getField(body, "کلمات کلیدی")).split(",").map(x => x.trim()).filter(Boolean);
const image = safeImage(clean(getField(body, "لینک تصویر (اختیاری)")));
if (!title || !content || !description || !linkedinUrl) throw new Error("عنوان، متن کامل، لینک لینکدین و توضیح کوتاه الزامی هستند.");

let parsed;
try { parsed = new URL(linkedinUrl); } catch { throw new Error("لینک پست لینکدین معتبر نیست."); }
if (parsed.protocol !== "https:" || parsed.hostname !== "www.linkedin.com" ||
    !(parsed.pathname.startsWith("/posts/") || parsed.pathname.startsWith("/feed/update/"))) {
  throw new Error("لینک باید از www.linkedin.com/posts یا /feed/update باشد.");
}

const slug = "post-" + issue.number;
const canonical = SITE + "/insights/" + slug + ".html";
const json = {title, content, description, linkedinUrl, publishedAt, category, keywords, image, slug, issueNumber: issue.number};
const insightsDir = path.join(ROOT, "insights");
const postsDir = path.join(insightsDir, "posts");
fs.mkdirSync(postsDir, {recursive:true});
fs.writeFileSync(path.join(postsDir, slug + ".json"), JSON.stringify(json, null, 2) + "\n");

const structured = {
  "@context":"https://schema.org", "@type":"Article", headline:title, description,
  image:[image], datePublished:publishedAt, dateModified:new Date().toISOString().slice(0,10),
  author:{"@type":"Person",name:"Mahsa Elyasi",url:LINKEDIN,sameAs:[LINKEDIN]},
  publisher:{"@type":"Person",name:"Mahsa Elyasi",url:SITE+"/"},
  mainEntityOfPage:canonical, inLanguage:"fa"
};
const ld = JSON.stringify(structured).replace(/</g, "\\u003c");
const article = [
'<!DOCTYPE html>',
'<html lang="fa" dir="rtl"><head>',
'<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">',
'<link rel="icon" type="image/svg+xml" href="../favicon.svg"><meta name="theme-color" content="#10283B">',
'<title>' + esc(title) + ' | مهسا الیاسی</title>',
'<meta name="description" content="' + esc(metaDescription(description)) + '">',
'<link rel="canonical" href="' + canonical + '"><meta name="robots" content="index, follow, max-image-preview:large">',
'<meta name="author" content="Mahsa Elyasi">',
'<meta property="og:type" content="article"><meta property="og:locale" content="fa_IR">',
'<meta property="og:title" content="' + esc(title) + ' | مهسا الیاسی">',
'<meta property="og:description" content="' + esc(metaDescription(description)) + '">',
'<meta property="og:url" content="' + canonical + '"><meta property="og:image" content="' + esc(image) + '"><meta property="og:image:alt" content="تصویر مرتبط با یادداشت ' + esc(title) + '">',
'<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="' + esc(title) + ' | مهسا الیاسی">',
'<meta name="twitter:description" content="' + esc(metaDescription(description)) + '"><meta name="twitter:image" content="' + esc(image) + '"><meta name="twitter:image:alt" content="تصویر مرتبط با یادداشت ' + esc(title) + '">',
'<script type="application/ld+json">' + ld + '</script>',
'<link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;700;800&display=swap" rel="stylesheet">',
'<style>*{box-sizing:border-box}body{margin:0;background:#FAFAF8;color:#343B43;font:17px/2 Vazirmatn,Tahoma,sans-serif}header{background:#14283F;color:#fff;padding:22px 24px}header a{color:#fff;text-decoration:none}main{max-width:820px;margin:48px auto;padding:0 22px}.meta{color:#16856B;font-size:14px;font-weight:700;margin-bottom:16px}h1{color:#14283F;font-size:clamp(28px,5vw,42px);line-height:1.55;margin:0 0 24px}.hero-image{margin:0 0 28px}.hero-image img{display:block;width:100%;height:auto;max-height:560px;object-fit:contain;border-radius:18px;background:#F0F2F4}.content{background:#fff;border:1px solid #DCE3E9;border-radius:22px;padding:clamp(22px,5vw,48px);box-shadow:0 18px 48px rgba(20,40,63,.07)}.content p{margin:0 0 1.25em}.content p:last-child{margin-bottom:0}.source,.back{display:inline-block;margin-top:28px;color:#0F6B55;font-weight:700;text-decoration:none}footer{text-align:center;color:#6B7683;padding:30px 16px;font-size:14px}</style>',
'</head><body><header><a href="../">مهسا الیاسی | Mahsa Elyasi</a></header>',
'<main><a class="back" href="./">← بازگشت به یادداشت‌ها</a>',
'<div class="meta">' + esc(category) + ' · <time datetime="' + publishedAt + '">' + publishedAt + '</time></div>',
'<h1>' + esc(title) + '</h1><figure class="hero-image"><img src="' + esc(image) + '" alt="تصویر مرتبط با یادداشت ' + esc(title) + '" loading="eager" decoding="async"></figure><article class="content">' + paragraphs(content) + '</article>',
'<a class="source" href="' + esc(linkedinUrl) + '" target="_blank" rel="noopener noreferrer">مشاهده نسخه اصلی در لینکدین ↗</a></main>',
'<footer>© Mahsa Elyasi · <a href="../" style="color:inherit">وب‌سایت شخصی</a></footer></body></html>'
].join("\n");
fs.writeFileSync(path.join(insightsDir, slug + ".html"), article);

const posts = fs.readdirSync(postsDir).filter(n => n.endsWith(".json"))
  .map(n => JSON.parse(fs.readFileSync(path.join(postsDir,n),"utf8")))
  .sort((a,b) => b.publishedAt.localeCompare(a.publishedAt));
const cards = posts.map(p => [
'<article class="card"><div class="meta">' + esc(p.category) + ' · ' + esc(p.publishedAt) + '</div>',
'<h2><a href="./' + esc(p.slug) + '.html">' + esc(p.title) + '</a></h2>',
'<p>' + esc(p.description) + '</p><a class="read" href="./' + esc(p.slug) + '.html">خواندن یادداشت ←</a></article>'
].join("\n")).join("\n");
const listing = [
'<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">',
'<title>یادداشت‌ها و دیدگاه‌ها | مهسا الیاسی</title>',
'<meta name="description" content="یادداشت‌ها و تجربه‌های مهسا الیاسی درباره مدیریت پروژه چابک، OKR، اجرای استراتژی و بهبود عملکرد سازمانی.">',
'<link rel="canonical" href="' + SITE + '/insights/"><meta name="robots" content="index, follow">',
'<link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;700;800&display=swap" rel="stylesheet">',
'<style>*{box-sizing:border-box}body{margin:0;background:#FAFAF8;color:#343B43;font:16px/1.9 Vazirmatn,Tahoma,sans-serif}header{background:#14283F;color:#fff;padding:22px 24px}header a{color:#fff;text-decoration:none}main{max-width:1000px;margin:54px auto;padding:0 22px}h1{color:#14283F;font-size:clamp(30px,5vw,44px)}.intro{color:#6B7683;margin-bottom:34px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:22px}.card{background:#fff;border:1px solid #DCE3E9;border-radius:20px;padding:26px;box-shadow:0 12px 32px rgba(20,40,63,.06)}.meta{font-size:13px;color:#16856B;font-weight:700}.card h2{font-size:21px;line-height:1.6;color:#14283F}.card h2 a{color:inherit;text-decoration:none}.card p{color:#6B7683;font-size:15px}.read{color:#0F6B55;font-weight:700;text-decoration:none}.empty{background:#fff;border:1px dashed #DCE3E9;border-radius:18px;padding:24px;color:#6B7683}footer{text-align:center;color:#6B7683;padding:36px 16px}</style>',
'</head><body><header><a href="../">مهسا الیاسی | Mahsa Elyasi</a></header><main><h1>یادداشت‌ها و دیدگاه‌ها</h1>',
'<p class="intro">نوشته‌ها و تجربه‌هایی درباره مدیریت پروژه چابک، OKR، اجرای استراتژی و بهبود عملکرد.</p>',
'<div class="grid">' + (cards || '<p class="empty">اولین یادداشت به‌زودی اینجا منتشر می‌شود.</p>') + '</div></main>',
'<footer>© Mahsa Elyasi · <a href="../" style="color:inherit">بازگشت به صفحه اصلی</a></footer></body></html>'
].join("\n");
fs.writeFileSync(path.join(insightsDir,"index.html"), listing);

const sitemapPath = path.join(ROOT,"sitemap.xml");
let sitemap = fs.readFileSync(sitemapPath,"utf8");
const existing = new Set(Array.from(sitemap.matchAll(new RegExp("<loc>(.*?)</loc>","g")), m => m[1]));
const newUrls = [SITE + "/insights/", ...posts.map(p => SITE + "/insights/" + p.slug + ".html")]
  .filter(url => !existing.has(url));
if (newUrls.length) {
  const additions = newUrls.map(url => "  <url>\n    <loc>" + url + "</loc>\n    <lastmod>" +
    new Date().toISOString().slice(0,10) + "</lastmod>\n  </url>").join("\n");
  sitemap = sitemap.replace("</urlset>", additions + "\n</urlset>");
  fs.writeFileSync(sitemapPath, sitemap);
}
console.log("Published " + canonical + "; total articles: " + posts.length);
