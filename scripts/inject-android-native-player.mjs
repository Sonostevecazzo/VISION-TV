import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const androidRoot = path.join(root, "android");
const appGradle = path.join(androidRoot, "app", "build.gradle");
const source = path.join(root, "android-native", "NativePlayerPlugin.java");

if (!fs.existsSync(appGradle)) throw new Error("android/app/build.gradle non trovato dopo cap sync.");
if (!fs.existsSync(source)) throw new Error("Sorgente NativePlayerPlugin.java non trovata.");

const mainActivity = [];
function walk(dir) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) walk(full);
    else if (item.name === "MainActivity.java" || item.name === "MainActivity.kt") mainActivity.push(full);
  }
}
walk(path.join(androidRoot, "app", "src", "main"));
if (mainActivity.length !== 1) throw new Error("Attesa una sola MainActivity, trovate: " + mainActivity.length);
const activityPath = mainActivity[0];

const packageName = "it.visiontv.privacy";
const pluginPackagePath = path.join(androidRoot, "app", "src", "main", "java", "it", "visiontv", "privacy", "nativeplayer");
fs.mkdirSync(pluginPackagePath, { recursive: true });
fs.copyFileSync(source, path.join(pluginPackagePath, "NativePlayerPlugin.java"));

let activity = fs.readFileSync(activityPath, "utf8");
if (!activity.includes("NativePlayerPlugin")) {
  const importLine = "import it.visiontv.privacy.nativeplayer.NativePlayerPlugin;";
  const packageMatch = activity.match(/^package\s+[\w.]+\s*;/m);
  if (!packageMatch) throw new Error("Package Java non trovato in MainActivity.");
  activity = activity.replace(packageMatch[0], packageMatch[0] + "\n\n" + importLine);
  const classMatch = activity.match(/class\s+MainActivity\s+extends\s+BridgeActivity\s*\{/);
  if (!classMatch) throw new Error("MainActivity non estende BridgeActivity nel formato previsto.");
  const onCreate = `
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(NativePlayerPlugin.class);
        super.onCreate(savedInstanceState);
    }
`;
  activity = activity.replace(classMatch[0], classMatch[0] + onCreate);
  fs.writeFileSync(activityPath, activity);
}

let gradle = fs.readFileSync(appGradle, "utf8");
const deps = [
  'implementation "androidx.media3:media3-exoplayer:1.9.4"',
  'implementation "androidx.media3:media3-exoplayer-hls:1.9.4"',
  'implementation "androidx.media3:media3-ui:1.9.4"'
];
if (!gradle.includes("androidx.media3:media3-exoplayer:")) {
  const match = gradle.match(/dependencies\s*\{[\s\S]*?\n\}/);
  if (match) {
    const updated = match[0].replace(/\n\}/, "\n    " + deps.join("\n    ") + "\n}");
    gradle = gradle.replace(match[0], updated);
  } else {
    gradle += "\n\ndependencies {\n    " + deps.join("\n    ") + "\n}\n";
  }
  fs.writeFileSync(appGradle, gradle);
}
// Permit cleartext only in the Android app networking stack so legacy IPTV providers
// can be played. The native player still validates the URL scheme and accepts only HTTP(S).
const manifestPath = path.join(androidRoot, "app", "src", "main", "AndroidManifest.xml");
if (!fs.existsSync(manifestPath)) throw new Error("AndroidManifest.xml non trovato.");
let manifest = fs.readFileSync(manifestPath, "utf8");
const applicationTag = manifest.match(/<application\b[^>]*>/s);
if (!applicationTag) throw new Error("Tag application non trovato nel manifest.");

const cleartextAttribute = /\bandroid:usesCleartextTraffic\s*=\s*["']([^"']+)["']/;
const cleartextMatch = applicationTag[0].match(cleartextAttribute);
let updatedApplicationTag = applicationTag[0];

if (cleartextMatch) {
  if (cleartextMatch[1] !== "true") {
    updatedApplicationTag = updatedApplicationTag.replace(
      cleartextMatch[0],
      'android:usesCleartextTraffic="true"'
    );
  }
} else {
  updatedApplicationTag = updatedApplicationTag.replace(
    />$/,
    ' android:usesCleartextTraffic="true">'
  );
}

if (updatedApplicationTag !== applicationTag[0]) {
  manifest = manifest.replace(applicationTag[0], updatedApplicationTag);
  fs.writeFileSync(manifestPath, manifest);
}

console.log("Native Media3 player injected. Package: " + packageName);
