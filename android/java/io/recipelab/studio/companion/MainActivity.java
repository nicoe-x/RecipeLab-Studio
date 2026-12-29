package io.recipelab.studio.companion;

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
