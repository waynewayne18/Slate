import { cp, mkdir, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { drawStoreIcons } from "./icon.ts";
import { packagedApp, storePackage, version, work } from "./paths.ts";
import { manifest } from "./store-manifest.ts";
import { windowsKit } from "./windows-kit.ts";

/**
 * Makes release/Snow Study-<version>-microsoft-store.msix from the app that `npm run package` made, on Windows.
 * It isn't signed, because the Store does that.
 */
const folder = join(work, "store"), list = join(work, "store-resources.xml");
await rm(folder, { recursive: true, force: true });
await cp(packagedApp, folder, { recursive: true });
// It says how to unzip and open a download.
await rm(join(folder, "README.txt"));
await drawStoreIcons(join(folder, "images"));
await writeFile(join(folder, "AppxManifest.xml"), manifest(version));

// The list of pictures, so that Windows takes the one that fits each place.
windowsKit("makepri.exe", "createconfig", "/cf", list, "/dq", "en-GB", "/pv", "10.0.0", "/o");
windowsKit("makepri.exe", "new", "/pr", folder, "/cf", list, "/of", join(folder, "resources.pri"), "/mn", join(folder, "AppxManifest.xml"), "/o");
await mkdir(dirname(storePackage), { recursive: true });
windowsKit("makeappx.exe", "pack", "/d", folder, "/p", storePackage, "/o", "/h", "SHA256");
console.log(`${storePackage}  ${((await stat(storePackage)).size / 1e6).toFixed(0)} MB`);
