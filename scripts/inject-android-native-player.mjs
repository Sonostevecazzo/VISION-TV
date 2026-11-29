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
  // Enable Android system Picture-in-Picture for the native video player.
const mainActivityTag = [...manifest.matchAll(/<activity\\b[^>]*>/gs)].find(match =>
  /android:name\\s*=\\s*["'][^"']*MainActivity["']/.test(match[0])
);
if (!mainActivityTag) throw new Error("Activity MainActivity non trovata per Picture-in-Picture.");
let updatedActivityTag = mainActivityTag[0];
if (!/android:supportsPictureInPicture\\s*=/.test(updatedActivityTag)) {
  updatedActivityTag = updatedActivityTag.replace(/\\s*\\/?>(?![\\s\\S]*)$/, ' android:supportsPictureInPicture="true">');
}
if (!/android:resizeableActivity\\s*=/.test(updatedActivityTag)) {
  updatedActivityTag = updatedActivityTag.replace(/>$/, ' android:resizeableActivity="true">');
}
const configMatch = updatedActivityTag.match(/android:configChanges\\s*=\\s*["']([^"']*)["']/);
const pipConfig = ["screenSize", "smallestScreenSize", "screenLayout", "orientation"];
if (configMatch) {
  const values = new Set(configMatch[1].split("|"));
  pipConfig.forEach(value => values.add(value));
  updatedActivityTag = updatedActivityTag.replace(configMatch[0], 'android:configChanges="' + [...values].join("|") + '"');
} else {
  updatedActivityTag = updatedActivityTag.replace(/>$/, ' android:configChanges="screenSize|smallestScreenSize|screenLayout|orientation">');
}
manifest = manifest.replace(mainActivityTag[0], updatedActivityTag);

fs.writeFileSync(manifestPath, manifest);
}

// Declare optional TV support so the same APK remains installable on phones and TVs.
function ensureOptionalFeature(name) {
  const tags = [...manifest.matchAll(/<uses-feature\b[^>]*>/gs)];
  const existing = tags.find(tag => {
    const attribute = tag[0].match(/android:name\s*=\s*["']([^"']+)["']/);
    return attribute?.[1] === name;
  });

  if (existing) {
    const required = existing[0].match(/android:required\s*=\s*["']([^"']+)["']/);
    let updated = existing[0];
    if (required && required[1] !== "false") {
      updated = updated.replace(required[0], 'android:required="false"');
    } else if (!required) {
      updated = updated.replace(/\/?>$/, ' android:required="false" />');
    }
    if (updated !== existing[0]) manifest = manifest.replace(existing[0], updated);
    return;
  }

  const rootTag = manifest.match(/<manifest\b[^>]*>/s);
  if (!rootTag) throw new Error("Tag manifest non trovato durante la configurazione TV.");
  manifest = manifest.replace(
    rootTag[0],
    rootTag[0] + '\n    <uses-feature android:name="' + name + '" android:required="false" />'
  );
}

ensureOptionalFeature("android.software.leanback");
ensureOptionalFeature("android.hardware.touchscreen");

// TV launchers only show the app when the activity declares LEANBACK_LAUNCHER.
if (!manifest.includes("android.intent.category.LEANBACK_LAUNCHER")) {
  const intentFilters = [...manifest.matchAll(/<intent-filter\b[^>]*>[\s\S]*?<\/intent-filter>/g)];
  const mainLauncher = intentFilters.find(match =>
    match[0].includes("android.intent.action.MAIN") &&
    match[0].includes("android.intent.category.LAUNCHER")
  );
  if (!mainLauncher) throw new Error("Intent filter MAIN/LAUNCHER non trovato per Android TV.");

  const updatedFilter = mainLauncher[0].replace(
    /<\/intent-filter>\s*$/,
    '    <category android:name="android.intent.category.LEANBACK_LAUNCHER" />\n</intent-filter>'
  );
  manifest = manifest.replace(mainLauncher[0], updatedFilter);
}

fs.writeFileSync(manifestPath, manifest);

console.log("Native Media3 player injected. Package: " + packageName);
