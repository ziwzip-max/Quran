// Expo config plugin: an Android Quick Settings tile ("السبحة") that opens the
// tasbih screen from the notification shade.
const fs = require("fs");
const path = require("path");
const { withAndroidManifest, withDangerousMod, AndroidConfig } = require("expo/config-plugins");

const SERVICE = ".TasbihTileService";

function kotlin(pkg, scheme) {
  return `package ${pkg}

import android.app.PendingIntent
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

/** Quick Settings tile: opens the tasbih screen. */
class TasbihTileService : TileService() {
  override fun onStartListening() {
    super.onStartListening()
    qsTile?.let {
      it.state = Tile.STATE_INACTIVE
      it.updateTile()
    }
  }

  override fun onClick() {
    super.onClick()
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("${scheme}://tasbih")).apply {
      setPackage(packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }
    if (Build.VERSION.SDK_INT >= 34) {
      val pending = PendingIntent.getActivity(this, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
      startActivityAndCollapse(pending)
    } else {
      @Suppress("DEPRECATION", "StartActivityAndCollapseDeprecated")
      startActivityAndCollapse(intent)
    }
  }
}
`;
}

const ICON = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
  <path android:fillColor="#FFFFFFFF" android:pathData="M12,3m-2,0a2,2 0,1 1,4 0a2,2 0,1 1,-4 0"/>
  <path android:fillColor="#FFFFFFFF" android:pathData="M6.5,6.5m-2,0a2,2 0,1 1,4 0a2,2 0,1 1,-4 0"/>
  <path android:fillColor="#FFFFFFFF" android:pathData="M17.5,6.5m-2,0a2,2 0,1 1,4 0a2,2 0,1 1,-4 0"/>
  <path android:fillColor="#FFFFFFFF" android:pathData="M4.5,12m-2,0a2,2 0,1 1,4 0a2,2 0,1 1,-4 0"/>
  <path android:fillColor="#FFFFFFFF" android:pathData="M19.5,12m-2,0a2,2 0,1 1,4 0a2,2 0,1 1,-4 0"/>
  <path android:fillColor="#FFFFFFFF" android:pathData="M7,17.5m-2,0a2,2 0,1 1,4 0a2,2 0,1 1,-4 0"/>
  <path android:fillColor="#FFFFFFFF" android:pathData="M17,17.5m-2,0a2,2 0,1 1,4 0a2,2 0,1 1,-4 0"/>
  <path android:fillColor="#FFFFFFFF" android:pathData="M11,19h2v3h-2z"/>
</vector>
`;

function withTasbihTile(config) {
  config = withAndroidManifest(config, (cfg) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    app.service = app.service ?? [];
    if (!app.service.some((s) => s.$["android:name"] === SERVICE)) {
      app.service.push({
        $: {
          "android:name": SERVICE,
          "android:exported": "true",
          "android:label": "السبحة",
          "android:icon": "@drawable/ic_tile_tasbih",
          "android:permission": "android.permission.BIND_QUICK_SETTINGS_TILE",
        },
        "intent-filter": [{ action: [{ $: { "android:name": "android.service.quicksettings.action.QS_TILE" } }] }],
      });
    }
    return cfg;
  });
  return withDangerousMod(config, ["android", async (cfg) => {
    const pkg = cfg.android?.package;
    const scheme = Array.isArray(cfg.scheme) ? cfg.scheme[0] : cfg.scheme;
    if (!pkg || !scheme) throw new Error("plugins/with-tasbih-tile.cjs: android.package and scheme are required");
    const root = cfg.modRequest.platformProjectRoot;
    const javaDir = path.join(root, "app", "src", "main", "java", ...pkg.split("."));
    fs.mkdirSync(javaDir, { recursive: true });
    fs.writeFileSync(path.join(javaDir, "TasbihTileService.kt"), kotlin(pkg, scheme));
    const drawable = path.join(root, "app", "src", "main", "res", "drawable");
    fs.mkdirSync(drawable, { recursive: true });
    fs.writeFileSync(path.join(drawable, "ic_tile_tasbih.xml"), ICON);
    return cfg;
  }]);
}

module.exports = withTasbihTile;
module.exports.kotlin = kotlin;
