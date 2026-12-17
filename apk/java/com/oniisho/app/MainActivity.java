package com.oniisho.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;

import androidx.webkit.WebViewAssetLoader;

/**
 * oniShop1 v1.0.0-beta.2 shell — serves the static export (assets/www) at the
 * stable origin https://localhost via androidx.webkit.WebViewAssetLoader, so
 * localStorage survives app updates. Absolutely nothing in onCreate may crash
 * the process: any failure shows a readable error screen instead.
 */
public class MainActivity extends Activity {

    private static final int FILE_CHOOSER_CODE = 4201;
    private static final String DOMAIN = "localhost";

    private WebView web;
    private ValueCallback<Uri[]> fileUploadCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            setupShell();
        } catch (Throwable t) {
            showErrorScreen(t);
        }
    }

    private void setupShell() {
        final WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .setDomain(DOMAIN)
                .setHttpAllowed(false)
                .addPathHandler("/", new WwwPathHandler())
                .build();

        web = new WebView(this);
        web.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setDefaultTextEncodingName("utf-8");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (DOMAIN.equals(uri.getHost()) && "https".equals(uri.getScheme())) {
                    try {
                        return assetLoader.shouldInterceptRequest(uri);
                    } catch (Throwable t) {
                        return emptyResponse(404);
                    }
                }
                return null;
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                /* same behaviour as Capacitor: the PWA must not register its service worker */
                view.evaluateJavascript("window.Capacitor={isNative:true,platform:'android'}", null);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                view.evaluateJavascript("window.Capacitor={isNative:true,platform:'android'}", null);
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(android.webkit.PermissionRequest request) {
                runOnUiThread(() -> request.deny());
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (fileUploadCallback != null) fileUploadCallback.onReceiveValue(null);
                fileUploadCallback = callback;
                try {
                    Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("image/*");
                    startActivityForResult(Intent.createChooser(intent, "انتخاب تصویر"), FILE_CHOOSER_CODE);
                } catch (Throwable t) {
                    fileUploadCallback = null;
                    return false;
                }
                return true;
            }
        });

        web.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
            /* blob: downloads are handled by the OniishoNative bridge; the rest → browser */
            if (url != null && !url.startsWith("blob:")) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (Throwable ignored) {
                }
            }
        });

        web.addJavascriptInterface(new NativeBridge(), "OniishoNative");

        setContentView(web);
        web.loadUrl("https://" + DOMAIN + "/");
    }

    /** Serves assets/www with an explicit MIME table, SPA fallback and /sw.js blocked. */
    private class WwwPathHandler implements WebViewAssetLoader.PathHandler {
        @Override
        public WebResourceResponse handle(String path) {
            try {
                if (path == null || path.contains("..")) return emptyResponse(404);
                if (path.startsWith("/")) path = path.substring(1);
                if (path.isEmpty()) path = "index.html";

                /* the shell is fully offline; a service worker would only add risk */
                if (path.equals("sw.js")) return emptyResponse(404);

                WebResourceResponse r = tryOpen(path);
                if (r == null && !path.endsWith(".html") && !path.contains(".")) {
                    r = tryOpen(path + ".html");
                }
                if (r == null) r = tryOpen("index.html");
                if (r == null) return emptyResponse(404);
                return r;
            } catch (Throwable t) {
                return emptyResponse(404);
            }
        }

        private WebResourceResponse tryOpen(String rel) {
            try {
                InputStream in = getAssets().open("www/" + rel);
                String mime = mimeFor(rel);
                String encoding = (mime.startsWith("text/") || mime.contains("json")
                        || mime.contains("javascript") || mime.contains("svg")) ? "utf-8" : null;
                return new WebResourceResponse(mime, encoding, in);
            } catch (Throwable t) {
                return null;
            }
        }

        private String mimeFor(String p) {
            String q = p.toLowerCase();
            if (q.endsWith(".html") || q.endsWith(".htm")) return "text/html";
            if (q.endsWith(".js") || q.endsWith(".mjs")) return "text/javascript";
            if (q.endsWith(".css")) return "text/css";
            if (q.endsWith(".json")) return "application/json";
            if (q.endsWith(".map")) return "application/json";
            if (q.endsWith(".txt")) return "text/plain";
            if (q.endsWith(".webmanifest")) return "application/manifest+json";
            if (q.endsWith(".svg")) return "image/svg+xml";
            if (q.endsWith(".png")) return "image/png";
            if (q.endsWith(".jpg") || q.endsWith(".jpeg")) return "image/jpeg";
            if (q.endsWith(".gif")) return "image/gif";
            if (q.endsWith(".webp")) return "image/webp";
            if (q.endsWith(".ico")) return "image/x-icon";
            if (q.endsWith(".woff2")) return "font/woff2";
            if (q.endsWith(".woff")) return "font/woff";
            if (q.endsWith(".ttf")) return "font/ttf";
            if (q.endsWith(".otf")) return "font/otf";
            return "application/octet-stream";
        }
    }

    private WebResourceResponse emptyResponse(int status) {
        return new WebResourceResponse("text/plain", "utf-8", status,
                status == 404 ? "Not Found" : "Error",
                new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }

    /** Bridge used by the app (Settings → تهیهٔ فایل پشتیبان) to save backups. */
    private class NativeBridge {
        @android.webkit.JavascriptInterface
        public void saveFile(final String name, final String content) {
            try {
                final String saved;
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                    cv.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    if (uri == null) throw new IllegalStateException("insert failed");
                    OutputStream os = getContentResolver().openOutputStream(uri);
                    os.write(content.getBytes(StandardCharsets.UTF_8));
                    os.close();
                    saved = "Downloads/" + name;
                } else {
                    File dir = getExternalFilesDir("Download");
                    if (dir == null) dir = getFilesDir();
                    File f = new File(dir, name);
                    FileOutputStream fo = new FileOutputStream(f);
                    fo.write(content.getBytes(StandardCharsets.UTF_8));
                    fo.close();
                    saved = f.getAbsolutePath();
                }
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "پشتیبان ذخیره شد:\n" + saved, Toast.LENGTH_LONG).show());
            } catch (final Throwable t) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "ذخیرهٔ فایل ناموفق بود: " + t.getMessage(), Toast.LENGTH_LONG).show());
            }
        }
    }

    /** Readable error screen instead of a silent crash-on-start. */
    private void showErrorScreen(Throwable t) {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        int pad = (int) (24 * getResources().getDisplayMetrics().density);
        root.setPadding(pad, pad, pad, pad);
        root.setBackgroundColor(0xFFF7F7F6);

        TextView title = new TextView(this);
        title.setText("خطا در راه‌اندازی oniShop1");
        title.setTextSize(18);
        title.setTextColor(0xFF0F766E);
        root.addView(title);

        TextView msg = new TextView(this);
        msg.setText("پیام خطا:\n" + t);
        msg.setTextSize(13);
        msg.setTextColor(0xFF292524);
        msg.setPadding(0, pad / 2, 0, pad);
        root.addView(msg);

        Button retry = new Button(this);
        retry.setText("تلاش دوباره");
        retry.setOnClickListener(v -> recreate());
        root.addView(retry);

        setContentView(new ScrollView(this));
        ((ViewGroup) findViewById(android.R.id.content)).addView(root);
    }

    @Override
    public void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == FILE_CHOOSER_CODE && fileUploadCallback != null) {
            fileUploadCallback.onReceiveValue(
                    WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            fileUploadCallback = null;
        } else {
            super.onActivityResult(requestCode, resultCode, data);
        }
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
