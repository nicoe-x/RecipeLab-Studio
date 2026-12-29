import os
import shutil
import struct
import zlib
import zipfile
import subprocess

SCRATCH = r'C:\Users\Nicoe\.gemini\antigravity\brain\d8a17603-ad97-489e-9025-ebecf41e883c\scratch'
TOOLS = os.path.join(SCRATCH, 'tools')
APP_SRC = os.path.join(SCRATCH, 'android_studio_app')
HTML_SRC = r'h:\索尼A6000\RecipeLab-Studio.html'
OUT_APK = r'h:\索尼A6000\RecipeLab-Studio.apk'

JDK_BIN = r'C:\Program Files\Microsoft\jdk-21.0.10.7-hotspot\bin'
JAVA = os.path.join(JDK_BIN, 'java.exe')
JAVAC = os.path.join(JDK_BIN, 'javac.exe')
KEYTOOL = os.path.join(JDK_BIN, 'keytool.exe')

AAPT2 = os.path.join(TOOLS, 'aapt2.exe')
ANDROID_JAR = os.path.join(TOOLS, 'android.jar')
R8_JAR = os.path.join(TOOLS, 'r8.jar')
APKSIG_JAR = os.path.join(TOOLS, 'apksig.jar')


def make_png_icon(size):
    """Generate a sleek dark-gold Recipe Lab Studio launcher icon PNG (pure Python RGBA)."""
    raw_rows = []
    cx = cy = (size - 1) / 2.0
    r_bg = size * 0.46
    r_corner = size * 0.22
    r_ring_out = size * 0.31
    r_ring_in = size * 0.23
    r_dot = size * 0.085

    for y in range(size):
        row = bytearray([0])  # filter type 0
        for x in range(size):
            # Rounded square SDF
            dx = abs(x - cx) - (r_bg - r_corner)
            dy = abs(y - cy) - (r_bg - r_corner)
            sd = (max(dx, 0.0) ** 2 + max(dy, 0.0) ** 2) ** 0.5 + min(max(dx, dy), 0.0) - r_corner
            if sd > 1.0:
                row.extend((0, 0, 0, 0))
                continue
            alpha = 255 if sd < -0.5 else int(255 * (1.0 - (sd + 0.5) / 1.5))

            # Subtle dark obsidian gradient background
            gy = y / float(size)
            br = int(20 + 10 * (1 - gy))
            bg = int(23 + 11 * (1 - gy))
            bb = int(31 + 14 * (1 - gy))

            dist = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
            # Golden film aperture ring
            if r_ring_in <= dist <= r_ring_out:
                # Warm amber-gold gradient
                t = (x - cx + r_ring_out) / (2 * r_ring_out)
                rr = int(240 - 15 * t)
                rg = int(182 - 32 * t)
                rb = int(87 - 20 * t)
                row.extend((rr, rg, rb, alpha))
            elif dist <= r_dot:
                # Teal-mint inner lens reflection dot
                row.extend((111, 209, 178, alpha))
            elif abs(x - (cx + r_ring_out * 0.72)) < size * 0.045 and abs(y - (cy - r_ring_out * 0.72)) < size * 0.045:
                # CineStill red-amber viewfinder indicator
                row.extend((232, 107, 90, alpha))
            else:
                row.extend((br, bg, bb, alpha))
        raw_rows.append(bytes(row))

    raw_data = b''.join(raw_rows)

    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)

    ihdr = struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0)
    idat = zlib.compress(raw_data, 9)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', idat) + chunk(b'IEND', b'')


MANIFEST_XML = """<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="io.recipelab.studio.companion"
    android:versionCode="100"
    android:versionName="1.0.0">

    <uses-sdk android:minSdkVersion="24" android:targetSdkVersion="33" />

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="28" />

    <uses-feature android:name="android.hardware.camera" android:required="false" />

    <application
        android:label="@string/app_name"
        android:icon="@mipmap/ic_launcher"
        android:usesCleartextTraffic="true"
        android:hardwareAccelerated="true"
        android:allowBackup="true"
        android:theme="@android:style/Theme.DeviceDefault.NoActionBar">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:configChanges="orientation|screenSize|keyboardHidden|smallestScreenSize|screenLayout"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
"""

STRINGS_XML = """<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">Recipe Lab Studio</string>
</resources>
"""

MAIN_ACTIVITY_JAVA = r"""package io.recipelab.studio.companion;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.media.MediaScannerConnection;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    private static final int REQ_FILE_CHOOSER = 1001;
    private static final int REQ_CAMERA_PERM = 1002;

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    private PermissionRequest pendingWebPermRequest;
    private long lastBackAt = 0;
    private final ExecutorService ioPool = Executors.newFixedThreadPool(3);

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window win = getWindow();
        win.setStatusBarColor(Color.parseColor("#14171E"));
        win.setNavigationBarColor(Color.parseColor("#14171E"));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#0D0F13"));
        setContentView(webView);

        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setAllowFileAccess(true);
        ws.setAllowContentAccess(true);
        ws.setAllowFileAccessFromFileURLs(true);
        ws.setAllowUniversalAccessFromFileURLs(true);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);

        webView.addJavascriptInterface(new StudioBridge(), "StudioBridge");
        webView.setWebViewClient(new WebViewClient());
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView wv, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                if (params != null && params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                    intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                }
                String[] accepts = params != null ? params.getAcceptTypes() : null;
                if (accepts != null && accepts.length == 1 && accepts[0] != null && !accepts[0].isEmpty() && !accepts[0].contains(".arw")) {
                    if (accepts[0].startsWith("image/") || accepts[0].startsWith("video/")) {
                        intent.setType(accepts[0]);
                    }
                }
                try {
                    startActivityForResult(Intent.createChooser(intent, "选择照片 / RAW (.ARW) / 配方"), REQ_FILE_CHOOSER);
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
            }

            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                for (String res : request.getResources()) {
                    if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)) {
                        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                            request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
                        } else {
                            pendingWebPermRequest = request;
                            requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_CAMERA_PERM);
                        }
                        return;
                    }
                }
                request.deny();
            }
        });

        webView.loadUrl("file:///android_asset/index.html");
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        if (requestCode == REQ_CAMERA_PERM && pendingWebPermRequest != null) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                pendingWebPermRequest.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
            } else {
                pendingWebPermRequest.deny();
            }
            pendingWebPermRequest = null;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE_CHOOSER) {
            if (filePathCallback == null) return;
            Uri[] results = null;
            if (resultCode == Activity.RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    ClipData clip = data.getClipData();
                    results = new Uri[clip.getItemCount()];
                    for (int i = 0; i < clip.getItemCount(); i++) {
                        results[i] = clip.getItemAt(i).getUri();
                    }
                } else if (data.getData() != null) {
                    results = new Uri[]{data.getData()};
                }
            }
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
        }
    }

    @Override
    public void onBackPressed() {
        long now = System.currentTimeMillis();
        if (now - lastBackAt < 1800) {
            super.onBackPressed();
        } else {
            lastBackAt = now;
            Toast.makeText(this, "再按一次返回退出 Recipe Lab Studio", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    protected void onDestroy() {
        ioPool.shutdownNow();
        if (webView != null) {
            webView.destroy();
        }
        super.onDestroy();
    }

    /**
     * Finds the active Wi-Fi Network so HTTP calls to Sony camera hotspot (192.168.122.1:8080)
     * succeed even when the phone's 4G/5G Mobile Data remains turned on!
     */
    private Network findWifiNetwork() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return null;
            for (Network net : cm.getAllNetworks()) {
                NetworkCapabilities caps = cm.getNetworkCapabilities(net);
                if (caps != null && caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) {
                    return net;
                }
            }
        } catch (Exception ignored) {}
        return null;
    }

    private HttpURLConnection openCameraConnection(URL url) throws Exception {
        Network wifi = findWifiNetwork();
        HttpURLConnection conn = (wifi != null)
                ? (HttpURLConnection) wifi.openConnection(url)
                : (HttpURLConnection) url.openConnection();
        conn.setConnectTimeout(6000);
        conn.setReadTimeout(25000);
        conn.setUseCaches(false);
        return conn;
    }

    private static String jsonEscape(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n").replace("\r", "");
    }

    private String writeBytesToStorage(String fileName, String mimeType, byte[] bytes) throws Exception {
        String lower = fileName.toLowerCase();
        boolean isImg = lower.endsWith(".jpg") || lower.endsWith(".jpeg") || lower.endsWith(".png");
        boolean isVid = lower.endsWith(".mp4");

        if (Build.VERSION.SDK_INT >= 29) {
            ContentResolver cr = getContentResolver();
            ContentValues cv = new ContentValues();
            cv.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
            cv.put(MediaStore.MediaColumns.MIME_TYPE, mimeType != null && !mimeType.isEmpty() ? mimeType : "application/octet-stream");

            Uri collection;
            String folderLabel;
            if (isImg) {
                cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/RecipeLab");
                collection = MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
                folderLabel = "相册 Pictures/RecipeLab/" + fileName;
            } else if (isVid) {
                cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/RecipeLab");
                collection = MediaStore.Video.Media.EXTERNAL_CONTENT_URI;
                folderLabel = "相册 Movies/RecipeLab/" + fileName;
            } else {
                cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/RecipeLab");
                collection = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
                folderLabel = "Download/RecipeLab/" + fileName;
            }
            cv.put(MediaStore.MediaColumns.IS_PENDING, 1);
            Uri itemUri = cr.insert(collection, cv);
            if (itemUri == null) throw new Exception("无法创建存储文件");
            try (OutputStream os = cr.openOutputStream(itemUri)) {
                os.write(bytes);
            }
            ContentValues doneCv = new ContentValues();
            doneCv.put(MediaStore.MediaColumns.IS_PENDING, 0);
            cr.update(itemUri, doneCv, null, null);
            return folderLabel;
        } else {
            File baseDir = isImg
                    ? Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES)
                    : Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
            File dir = new File(baseDir, "RecipeLab");
            if (!dir.exists()) dir.mkdirs();
            File out = new File(dir, fileName);
            try (FileOutputStream fos = new FileOutputStream(out)) {
                fos.write(bytes);
            }
            MediaScannerConnection.scanFile(this, new String[]{out.getAbsolutePath()}, null, null);
            return out.getAbsolutePath();
        }
    }

    public class StudioBridge {
        @JavascriptInterface
        public boolean isAndroid() {
            return true;
        }

        @JavascriptInterface
        public String httpRequest(String method, String urlStr, String bodyBase64) {
            HttpURLConnection conn = null;
            try {
                conn = openCameraConnection(new URL(urlStr));
                conn.setRequestMethod(method);
                if (bodyBase64 != null && !bodyBase64.isEmpty()) {
                    byte[] body = Base64.decode(bodyBase64, Base64.DEFAULT);
                    conn.setDoOutput(true);
                    conn.setFixedLengthStreamingMode(body.length);
                    conn.setRequestProperty("Content-Type", "text/yaml; charset=utf-8");
                    try (OutputStream os = conn.getOutputStream()) {
                        os.write(body);
                    }
                }
                int code = conn.getResponseCode();
                InputStream is = (code >= 200 && code < 400) ? conn.getInputStream() : conn.getErrorStream();
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                if (is != null) {
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = is.read(buf)) != -1) {
                        bos.write(buf, 0, n);
                    }
                    is.close();
                }
                String b64 = Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP);
                String xOri = conn.getHeaderField("X-Orientation");
                return "{\"status\":" + code + ",\"xOrientation\":\"" + jsonEscape(xOri) + "\",\"bodyBase64\":\"" + b64 + "\"}";
            } catch (Exception e) {
                return "{\"status\":0,\"error\":\"" + jsonEscape(e.getMessage()) + "\"}";
            } finally {
                if (conn != null) conn.disconnect();
            }
        }

        @JavascriptInterface
        public String saveBase64File(String fileName, String mimeType, String base64Data) {
            try {
                byte[] data = Base64.decode(base64Data, Base64.DEFAULT);
                return writeBytesToStorage(fileName, mimeType, data);
            } catch (Exception e) {
                return "保存失败: " + e.getMessage();
            }
        }

        @JavascriptInterface
        public void downloadCameraFile(final String urlStr, final String fileName, final String cbId) {
            ioPool.execute(new Runnable() {
                @Override
                public void run() {
                    HttpURLConnection conn = null;
                    OutputStream os = null;
                    try {
                        conn = openCameraConnection(new URL(urlStr));
                        conn.setRequestMethod("GET");
                        int code = conn.getResponseCode();
                        if (code < 200 || code >= 300) {
                            throw new Exception("HTTP " + code);
                        }
                        final long total = conn.getContentLengthLong();
                        String lower = fileName.toLowerCase();
                        boolean isImg = lower.endsWith(".jpg") || lower.endsWith(".jpeg");
                        boolean isVid = lower.endsWith(".mp4");
                        String mime = isImg ? "image/jpeg" : isVid ? "video/mp4" : "application/octet-stream";

                        String savedLabel;
                        Uri pendingUri = null;
                        ContentResolver cr = getContentResolver();

                        if (Build.VERSION.SDK_INT >= 29) {
                            ContentValues cv = new ContentValues();
                            cv.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
                            cv.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                            Uri col;
                            if (isImg) {
                                cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/RecipeLab");
                                col = MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
                                savedLabel = "相册 Pictures/RecipeLab/" + fileName;
                            } else if (isVid) {
                                cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/RecipeLab");
                                col = MediaStore.Video.Media.EXTERNAL_CONTENT_URI;
                                savedLabel = "相册 Movies/RecipeLab/" + fileName;
                            } else {
                                cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/RecipeLab");
                                col = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
                                savedLabel = "Download/RecipeLab/" + fileName;
                            }
                            cv.put(MediaStore.MediaColumns.IS_PENDING, 1);
                            pendingUri = cr.insert(col, cv);
                            if (pendingUri == null) throw new Exception("无法创建目标文件");
                            os = cr.openOutputStream(pendingUri);
                        } else {
                            File base = isImg
                                    ? Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES)
                                    : Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                            File dir = new File(base, "RecipeLab");
                            if (!dir.exists()) dir.mkdirs();
                            File outFile = new File(dir, fileName);
                            os = new FileOutputStream(outFile);
                            savedLabel = outFile.getAbsolutePath();
                        }

                        InputStream is = conn.getInputStream();
                        byte[] buf = new byte[32768];
                        long loaded = 0;
                        long lastNotify = 0;
                        int n;
                        while ((n = is.read(buf)) != -1) {
                            os.write(buf, 0, n);
                            loaded += n;
                            long now = System.currentTimeMillis();
                            if (now - lastNotify > 180) {
                                lastNotify = now;
                                notifyProgress(cbId, loaded, total, false, "", "");
                            }
                        }
                        is.close();
                        os.flush();
                        os.close();
                        os = null;

                        if (Build.VERSION.SDK_INT >= 29 && pendingUri != null) {
                            ContentValues doneCv = new ContentValues();
                            doneCv.put(MediaStore.MediaColumns.IS_PENDING, 0);
                            cr.update(pendingUri, doneCv, null, null);
                        } else {
                            MediaScannerConnection.scanFile(MainActivity.this, new String[]{savedLabel}, null, null);
                        }
                        notifyProgress(cbId, loaded, total, true, savedLabel, "");
                    } catch (Exception e) {
                        try { if (os != null) os.close(); } catch (Exception ignored) {}
                        notifyProgress(cbId, 0, 0, true, "", e.getMessage());
                    } finally {
                        if (conn != null) conn.disconnect();
                    }
                }
            });
        }

        private void notifyProgress(final String cbId, final long loaded, final long total,
                                    final boolean done, final String savedPath, final String err) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (webView == null) return;
                    String js = "window.__onBridgeProgress && window.__onBridgeProgress('"
                            + jsonEscape(cbId) + "'," + loaded + "," + total + "," + done + ",'"
                            + jsonEscape(savedPath) + "','" + jsonEscape(err) + "');";
                    webView.evaluateJavascript(js, null);
                }
            });
        }
    }
}
"""


def write_zipaligned_apk(in_zip, out_zip):
    """Rewrite APK with 4-byte alignment on all STORED entries (required for Android 11+ targetSdk >= 30)."""
    entries = []
    with zipfile.ZipFile(in_zip, 'r') as zin:
        for info in zin.infolist():
            entries.append((info.filename, zin.read(info.filename), info.compress_type))

    dos_time = 0
    dos_date = ((2024 - 1980) << 9) | (1 << 5) | 1
    cd = bytearray()
    with open(out_zip, 'wb') as f:
        for name, raw, ctype in entries:
            nb = name.encode('utf-8')
            crc = zlib.crc32(raw) & 0xffffffff
            usz = len(raw)
            if ctype == 0:
                cdata = raw
            else:
                co = zlib.compressobj(9, zlib.DEFLATED, -zlib.MAX_WBITS)
                cdata = co.compress(raw) + co.flush()
            csz = len(cdata)
            lfh_off = f.tell()
            if ctype == 0:
                pad = (4 - ((lfh_off + 30 + len(nb)) % 4)) % 4
                extra = b'\x00' * pad
            else:
                extra = b''
            ver = 10 if ctype == 0 else 20
            lfh = struct.pack('<IHHHHHIIIHH', 0x04034b50, ver, 0, ctype, dos_time, dos_date, crc, csz, usz, len(nb), len(extra))
            f.write(lfh)
            f.write(nb)
            f.write(extra)
            if ctype == 0:
                assert f.tell() % 4 == 0
            f.write(cdata)

            cdh = struct.pack('<IHHHHHHIIIHHHHHII', 0x02014b50, 20, ver, 0, ctype, dos_time, dos_date, crc, csz, usz, len(nb), 0, 0, 0, 0, 0, lfh_off)
            cd.extend(cdh)
            cd.extend(nb)

        cd_off = f.tell()
        f.write(cd)
        f.write(struct.pack('<IHHHHIIH', 0x06054b50, 0, 0, len(entries), len(entries), len(cd), cd_off, 0))


def main():
    if os.path.exists(APP_SRC):
        shutil.rmtree(APP_SRC)
    res_dir = os.path.join(APP_SRC, 'res')
    assets_dir = os.path.join(APP_SRC, 'assets')
    java_dir = os.path.join(APP_SRC, 'java', 'io', 'recipelab', 'studio', 'companion')
    classes_dir = os.path.join(APP_SRC, 'classes')
    dex_dir = os.path.join(APP_SRC, 'dex')
    build_dir = os.path.join(APP_SRC, 'build')

    for d in [res_dir, assets_dir, java_dir, classes_dir, dex_dir, build_dir]:
        os.makedirs(d, exist_ok=True)

    # 1. Resources & Icons
    os.makedirs(os.path.join(res_dir, 'values'), exist_ok=True)
    open(os.path.join(res_dir, 'values', 'strings.xml'), 'w', encoding='utf-8').write(STRINGS_XML)

    densities = [('mipmap-mdpi', 48), ('mipmap-hdpi', 72), ('mipmap-xhdpi', 96), ('mipmap-xxhdpi', 144), ('mipmap-xxxhdpi', 192)]
    for folder, px in densities:
        dd = os.path.join(res_dir, folder)
        os.makedirs(dd, exist_ok=True)
        open(os.path.join(dd, 'ic_launcher.png'), 'wb').write(make_png_icon(px))

    manifest_path = os.path.join(APP_SRC, 'AndroidManifest.xml')
    open(manifest_path, 'w', encoding='utf-8').write(MANIFEST_XML)

    # 2. Copy bundled single-file Studio HTML into assets/index.html
    shutil.copyfile(HTML_SRC, os.path.join(assets_dir, 'index.html'))

    # 3. aapt2 compile & link
    compiled_zip = os.path.join(build_dir, 'res_compiled.zip')
    unsigned_res_apk = os.path.join(build_dir, 'res_linked.apk')
    r_java_dir = os.path.join(APP_SRC, 'java')

    subprocess.run([AAPT2, 'compile', '--dir', res_dir, '-o', compiled_zip], check=True)
    subprocess.run([
        AAPT2, 'link',
        '-I', ANDROID_JAR,
        '--manifest', manifest_path,
        '-A', assets_dir,
        '--java', r_java_dir,
        '-o', unsigned_res_apk,
        compiled_zip
    ], check=True)
    print('aapt2 link succeeded!')

    # 4. javac compile MainActivity.java + R.java
    java_main = os.path.join(java_dir, 'MainActivity.java')
    open(java_main, 'w', encoding='utf-8').write(MAIN_ACTIVITY_JAVA)
    r_java = os.path.join(java_dir, 'R.java')

    subprocess.run([
        JAVAC, '--release', '11', '-encoding', 'UTF-8',
        '-cp', ANDROID_JAR,
        '-d', classes_dir,
        r_java, java_main
    ], check=True)
    print('javac succeeded!')

    # 5. D8 compile .class -> classes.dex
    class_files = []
    for dp, _, fns in os.walk(classes_dir):
        for fn in fns:
            if fn.endswith('.class'):
                class_files.append(os.path.join(dp, fn))

    subprocess.run([
        JAVA, '-cp', R8_JAR, 'com.android.tools.r8.D8',
        '--min-api', '24',
        '--lib', ANDROID_JAR,
        '--output', dex_dir
    ] + class_files, check=True)
    dex_file = os.path.join(dex_dir, 'classes.dex')
    assert os.path.exists(dex_file), 'classes.dex not created!'
    print('D8 succeeded! classes.dex size:', os.path.getsize(dex_file))

    # 6. Merge classes.dex into linked APK and 4-byte zipalign
    merged_apk = os.path.join(build_dir, 'merged.apk')
    shutil.copyfile(unsigned_res_apk, merged_apk)
    with zipfile.ZipFile(merged_apk, 'a', compression=zipfile.ZIP_DEFLATED) as zf:
        zf.write(dex_file, 'classes.dex')

    aligned_apk = os.path.join(build_dir, 'aligned.apk')
    write_zipaligned_apk(merged_apk, aligned_apk)
    print('4-byte zipalign succeeded!')

    # 7. Sign with official Google apksig (APK Signature Scheme v1 + v2 + v3!)
    ks_path = os.path.join(build_dir, 'studio.p12')
    subprocess.run([
        KEYTOOL, '-genkeypair',
        '-keystore', ks_path,
        '-storetype', 'PKCS12',
        '-storepass', 'recipelab',
        '-keypass', 'recipelab',
        '-alias', 'studio',
        '-keyalg', 'RSA',
        '-keysize', '2048',
        '-sigalg', 'SHA256withRSA',
        '-startdate', '2020/01/01 00:00:00',
        '-validity', '10000',
        '-dname', 'CN=RecipeLab Studio, O=Companion'
    ], check=True)

    sign_helper_java = os.path.join(build_dir, 'ApkSignRunner.java')
    open(sign_helper_java, 'w', encoding='utf-8').write(r"""
import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;
import java.io.*;
import java.nio.file.*;
import java.security.*;
import java.security.cert.X509Certificate;
import java.util.*;

public class ApkSignRunner {
    public static void main(String[] args) throws Exception {
        File ksFile = new File(args[0]);
        File inApk = new File(args[1]);
        File outApk = new File(args[2]);

        KeyStore ks = KeyStore.getInstance("PKCS12");
        try (InputStream is = new FileInputStream(ksFile)) {
            ks.load(is, "recipelab".toCharArray());
        }
        PrivateKey pk = (PrivateKey) ks.getKey("studio", "recipelab".toCharArray());
        X509Certificate cert = (X509Certificate) ks.getCertificate("studio");

        ApkSigner.SignerConfig sc = new ApkSigner.SignerConfig.Builder(
                "CERT", pk, Collections.singletonList(cert)).build();

        ApkSigner signer = new ApkSigner.Builder(Collections.singletonList(sc))
                .setInputApk(inApk)
                .setOutputApk(outApk)
                .setMinSdkVersion(24)
                .setV1SigningEnabled(true)
                .setV2SigningEnabled(true)
                .setV3SigningEnabled(true)
                .build();
        signer.sign();

        ApkVerifier.Result res = new ApkVerifier.Builder(outApk).build().verify();
        System.out.println("ApkVerifier verified=" + res.isVerified()
                + " v1=" + res.isVerifiedUsingV1Scheme()
                + " v2=" + res.isVerifiedUsingV2Scheme()
                + " v3=" + res.isVerifiedUsingV3Scheme());
        if (!res.isVerified()) {
            for (ApkVerifier.IssueWithParams err : res.getErrors()) {
                System.err.println("ERROR: " + err);
            }
            throw new RuntimeException("APK verification failed!");
        }
    }
}
""")
    subprocess.run([JAVAC, '-cp', APKSIG_JAR, sign_helper_java], check=True)
    v_res = subprocess.run([
        JAVA, '-cp', build_dir + os.pathsep + APKSIG_JAR,
        'ApkSignRunner', ks_path, aligned_apk, OUT_APK
    ], check=True, capture_output=True, text=True)
    print(v_res.stdout.strip())
    print('FINAL ANDROID APK:', OUT_APK, 'size:', os.path.getsize(OUT_APK), 'bytes')


if __name__ == '__main__':
    main()
