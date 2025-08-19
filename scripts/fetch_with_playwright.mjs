import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Normalize URL to a local file path under baseDir.
 * - Maps paths to files, using index.html for trailing slash URLs
 * - Preserves querystrings by hashing into filename suffix
 */
function urlToFilePath(targetUrl, baseDir) {
  const urlObj = new URL(targetUrl);
  const hostDir = baseDir; // caller decides host directory

  let filePath = urlObj.pathname;
  if (filePath.endsWith('/')) {
    filePath = filePath + 'index.html';
  }
  const basename = path.basename(filePath);
  const dirname = path.dirname(filePath);

  // include query as suffix to avoid clashes
  let filename = basename;
  if (urlObj.search) {
    const safeQuery = Buffer.from(urlObj.search).toString('base64').replace(/[/+=]/g, '_');
    const ext = path.extname(basename) || '.html';
    const nameOnly = basename.replace(new RegExp(`${ext}$`), '');
    filename = `${nameOnly}__q_${safeQuery}${ext}`;
  }

  const fullPath = path.join(hostDir, dirname, filename);
  return fullPath;
}

async function ensureDirForFile(filePath) {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
}

async function saveFileSafe(filePath, content) {
  await ensureDirForFile(filePath);
  await fs.writeFile(filePath, content);
}

function isSameOrigin(urlStr, origins) {
  try {
    const u = new URL(urlStr);
    return origins.has(`${u.protocol}//${u.host}`);
  } catch {
    return false;
  }
}

function filePathForAsset(urlStr, baseDir) {
  const u = new URL(urlStr);
  const hostFolder = path.join(baseDir, u.host);
  let filePath = u.pathname;
  if (filePath.endsWith('/')) {
    filePath = filePath + 'index.html';
  }
  const basename = path.basename(filePath);
  const dirname = path.dirname(filePath);
  let filename = basename;
  if (u.search) {
    const safeQuery = Buffer.from(u.search).toString('base64').replace(/[/+=]/g, '_');
    const ext = path.extname(basename) || '.bin';
    const nameOnly = basename.replace(new RegExp(`${ext}$`), '');
    filename = `${nameOnly}__q_${safeQuery}${ext}`;
  }
  return path.join(hostFolder, dirname, filename);
}

async function main() {
  const [, , startUrlArg, outDirArg] = process.argv;
  if (!startUrlArg || !outDirArg) {
    console.error('Usage: node scripts/fetch_with_playwright.mjs <startUrl> <outputDir>');
    process.exit(1);
  }

  const startUrl = new URL(startUrlArg).toString();
  const baseOutputDir = outDirArg;

  await fs.mkdir(baseOutputDir, { recursive: true });

  const start = new URL(startUrl);
  const allowedOrigins = new Set([`${start.protocol}//${start.host}`]);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome Safari',
  });
  const page = await context.newPage();

  const savedRequests = new Set();

  page.on('response', async (response) => {
    try {
      const request = response.request();
      const url = request.url();
      if (!url.startsWith('http')) return;
      if (!isSameOrigin(url, allowedOrigins)) return; // keep to same origin for now
      if (savedRequests.has(url)) return;

      const status = response.status();
      if (status >= 400) return;

      const ct = response.headers()['content-type'] || '';
      // Binary vs text decide
      const isText = /(text|json|xml|javascript|css|svg)/i.test(ct);
      const buffer = isText ? Buffer.from(await response.text()) : Buffer.from(await response.body());

      const assetPath = filePathForAsset(url, baseOutputDir);
      await saveFileSafe(assetPath, buffer);
      savedRequests.add(url);
    } catch (e) {
      // swallow per-resource errors to keep going
    }
  });

  await page.goto(startUrl, { waitUntil: 'networkidle', timeout: 120000 });
  // Save final HTML (post-render)
  const html = await page.content();
  const htmlPath = path.join(baseOutputDir, new URL(startUrl).host, 'index.html');
  await saveFileSafe(htmlPath, html);

  // Also save a full-page screenshot for quick visual verification
  const screenshotPath = path.join(baseOutputDir, new URL(startUrl).host, 'screenshot.png');
  await page.screenshot({ path: screenshotPath, fullPage: true });

  await browser.close();
  console.log(`Saved to: ${path.join(baseOutputDir)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
