package co.avrok.acs.lite;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.os.Message;
import android.provider.Settings;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.WindowInsets;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.common.api.ApiException;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

public class MainActivity extends Activity {
    private static final String HOST = "avrok-acs-electrician.vercel.app";
    private static final String HOME = "https://" + HOST + "/";
    private static final String FOLDER = "AVROK COOLING SYSTEM";
    private static final String APK_PREFIX = "https://github.com/mdamirhamza-0000/ACS/releases/download/";
    private volatile boolean updating;
    private volatile String pickSource; // "camera", "gallery" or "file", set by the page for its next file chooser
    private Uri cameraUri;
    private static final int PICK_FILE = 1, SIGN_IN = 2, LOCATION = 3;

    /* Sends every "download" link (bill PDF, images, text) to the native saver. */
    private static final String DOWNLOAD_SHIM =
        "(function(){if(window.__avShim)return;window.__avShim=1;"
      + "function save(a){var n=a.getAttribute('download')||'AVROK-file';"
      + "fetch(a.href).then(function(r){return r.blob()}).then(function(b){var f=new FileReader();"
      + "f.onload=function(){AvrokNative.saveFile(String(f.result).split(',')[1],n,b.type||'application/octet-stream')};f.readAsDataURL(b)})}"
      + "function ours(a){return a&&a.hasAttribute&&a.hasAttribute('download')&&/^(blob|data):/.test(a.href)}"
      + "var c=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(ours(this))save(this);else c.call(this)};"
      + "var d=HTMLAnchorElement.prototype.dispatchEvent;HTMLAnchorElement.prototype.dispatchEvent=function(e){if(e.type==='click'&&ours(this)){save(this);return true}return d.call(this,e)};"
      + "document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a');if(ours(a)){e.preventDefault();save(a)}},true)})();";

    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private GeolocationPermissions.Callback geoCallback;
    private String geoOrigin;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        web = new WebView(this);
        web.setBackgroundColor(0xFF020C0D);
        root.addView(web);
        setContentView(root);
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            root.setOnApplyWindowInsetsListener((v, in) -> {
                Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }

        setup(web.getSettings());
        web.addJavascriptInterface(new Bridge(), "AvrokNative");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                openOutside(u);
                return true;
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                v.evaluateJavascript(DOWNLOAD_SHIM, null);
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) {
                    v.loadDataWithBaseURL(HOME, "<body style='background:#020c0d;color:#fff;font-family:sans-serif;text-align:center;padding-top:40vh'>"
                            + "No internet connection<br><br><a style='color:#2dd4bf' href='" + HOME + "'>Try again</a></body>", "text/html", "utf-8", null);
                }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            /* window.open(): WhatsApp, UPI and other links open in their own apps. */
            @Override
            public boolean onCreateWindow(WebView v, boolean dialog, boolean gesture, Message msg) {
                WebView popup = new WebView(MainActivity.this);
                popup.setWebViewClient(new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView p, WebResourceRequest r) {
                        openOutside(r.getUrl());
                        p.destroy();
                        return true;
                    }
                });
                ((WebView.WebViewTransport) msg.obj).setWebView(popup);
                msg.sendToTarget();
                return true;
            }

            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = cb;
                String source = pickSource;
                pickSource = null;
                cameraUri = null;
                try {
                    startActivityForResult(pickIntent(source, params), PICK_FILE);
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                if (!origin.contains(HOST)) {
                    cb.invoke(origin, false, false);
                } else if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                    cb.invoke(origin, true, false);
                } else {
                    geoOrigin = origin;
                    geoCallback = cb;
                    requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, LOCATION);
                }
            }
        });
        if (state == null || web.restoreState(state) == null) web.loadUrl(HOME);
        UpdateChecker.init(this);
    }

    private Intent pickIntent(String source, WebChromeClient.FileChooserParams params) throws Exception {
        if ("camera".equals(source)) {
            File dir = new File(getCacheDir(), "camera");
            dir.mkdirs();
            cameraUri = FileProvider.getUriForFile(this, getPackageName() + ".share", new File(dir, "photo.jpg"));
            Intent shot = new Intent(MediaStore.ACTION_IMAGE_CAPTURE)
                    .putExtra(MediaStore.EXTRA_OUTPUT, cameraUri)
                    .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            shot.setClipData(ClipData.newRawUri("photo", cameraUri));
            return shot;
        }
        if ("gallery".equals(source)) {
            return android.os.Build.VERSION.SDK_INT >= 33
                    ? new Intent(MediaStore.ACTION_PICK_IMAGES)
                    : new Intent(Intent.ACTION_PICK, MediaStore.Images.Media.EXTERNAL_CONTENT_URI);
        }
        if ("file".equals(source)) {
            return new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
        }
        return params.createIntent();
    }

    private static void setup(WebSettings s) {
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setSupportMultipleWindows(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setAllowFileAccess(false);
    }

    private void openOutside(Uri u) {
        String scheme = u.getScheme();
        if (scheme == null || scheme.equals("about") || scheme.equals("javascript") || scheme.equals("file") || scheme.equals("content")) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u));
        } catch (Exception e) {
            Toast.makeText(this, "No app found to open this link", Toast.LENGTH_SHORT).show();
        }
    }

    private class Bridge {
        @JavascriptInterface
        public void setPickSource(String source) {
            pickSource = source;
        }

        @JavascriptInterface
        public void googleSignIn(String webClientId) {
            runOnUiThread(() -> {
                GoogleSignInClient client = GoogleSignIn.getClient(MainActivity.this,
                        new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                                .requestIdToken(webClientId).requestEmail().build());
                client.signOut().addOnCompleteListener(t -> startActivityForResult(client.getSignInIntent(), SIGN_IN));
            });
        }

        @JavascriptInterface
        public int appBuild() {
            return UpdateChecker.myBuild(MainActivity.this);
        }

        @JavascriptInterface
        public void installUpdate(String url) {
            if (url == null || !url.startsWith(APK_PREFIX)) {
                updateState("failed", 0);
                return;
            }
            if (!getPackageManager().canRequestPackageInstalls()) {
                runOnUiThread(() -> {
                    try {
                        startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                Uri.parse("package:" + getPackageName())));
                    } catch (Exception ignored) {
                    }
                });
                updateState("permission", 0);
                return;
            }
            if (updating) return;
            updating = true;
            new Thread(() -> downloadUpdate(url)).start();
        }

        /* Opens the phone's share sheet (WhatsApp, mail...) with the file attached. */
        @JavascriptInterface
        public void shareFile(String base64, String name, String mime) {
            try {
                File dir = new File(getCacheDir(), "share");
                dir.mkdirs();
                File file = new File(dir, safeName(name));
                try (OutputStream out = new FileOutputStream(file)) {
                    out.write(Base64.decode(base64, Base64.DEFAULT));
                }
                Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".share", file);
                Intent send = new Intent(Intent.ACTION_SEND).setType(mime)
                        .putExtra(Intent.EXTRA_STREAM, uri)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                send.setClipData(ClipData.newRawUri(name, uri));
                runOnUiThread(() -> startActivity(Intent.createChooser(send, "Share PDF")));
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Could not share the file", Toast.LENGTH_LONG).show());
            }
        }

        @JavascriptInterface
        public void saveFile(String base64, String name, String mime) {
            try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Downloads.DISPLAY_NAME, safeName(name));
                v.put(MediaStore.Downloads.MIME_TYPE, mime);
                v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/" + FOLDER);
                Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                    out.write(Base64.decode(base64, Base64.DEFAULT));
                }
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Saved to Downloads/" + FOLDER, Toast.LENGTH_LONG).show());
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Could not save the file", Toast.LENGTH_LONG).show());
            }
        }
    }

    /* Downloads the new APK and opens Android's installer. Progress goes back to the page. */
    private void downloadUpdate(String url) {
        try {
            File dir = new File(getCacheDir(), "updates");
            dir.mkdirs();
            File out = new File(dir, "update.apk");
            HttpURLConnection con = (HttpURLConnection) new URL(url).openConnection();
            con.setConnectTimeout(20000);
            con.setReadTimeout(30000);
            con.setRequestProperty("User-Agent", "avrok-acs-app");
            if (con.getResponseCode() != 200) throw new Exception("http " + con.getResponseCode());
            long total = con.getContentLengthLong(), done = 0, last = 0;
            try (InputStream in = con.getInputStream(); OutputStream os = new FileOutputStream(out)) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) {
                    os.write(buf, 0, n);
                    done += n;
                    if (System.currentTimeMillis() - last > 250) {
                        last = System.currentTimeMillis();
                        updateState("progress", total > 0 ? (int) (done * 100 / total) : 0);
                    }
                }
            }
            if (total > 0 && done != total) throw new Exception("incomplete");
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".share", out);
            Intent install = new Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            updateState("ready", 100);
            runOnUiThread(() -> startActivity(install));
        } catch (Exception e) {
            updateState("failed", 0);
        } finally {
            updating = false;
        }
    }

    private void updateState(String state, int percent) {
        runOnUiThread(() -> web.evaluateJavascript(
                "window.__avrokUpdate&&window.__avrokUpdate('" + state + "'," + percent + ")", null));
    }

    private static String safeName(String name) {
        return name.replaceAll("[\\\\/:*?\"<>|]", "-");
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == PICK_FILE && fileCallback != null) {
            // The camera writes into our file and may return no data.
            fileCallback.onReceiveValue(cameraUri != null
                    ? (result == RESULT_OK ? new Uri[]{cameraUri} : null)
                    : WebChromeClient.FileChooserParams.parseResult(result, data));
            cameraUri = null;
            fileCallback = null;
        } else if (code == SIGN_IN) {
            JSONObject json = new JSONObject();
            try {
                try {
                    String token = GoogleSignIn.getSignedInAccountFromIntent(data).getResult(ApiException.class).getIdToken();
                    json.put("success", token != null).put("idToken", token);
                } catch (ApiException e) {
                    json.put("success", false).put("error", "Google sign-in error code " + e.getStatusCode());
                }
            } catch (Exception ignored) {
            }
            web.evaluateJavascript("window.__avrokGoogleResult&&window.__avrokGoogleResult(" + json + ")", null);
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        if (code == LOCATION && geoCallback != null) {
            boolean ok = false;
            for (int g : r) ok |= g == PackageManager.PERMISSION_GRANTED;
            geoCallback.invoke(geoOrigin, ok, false);
            geoCallback = null;
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
