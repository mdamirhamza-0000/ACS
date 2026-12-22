package co.avrok.acs;

import android.webkit.JavascriptInterface;

/** Methods the website can call as window.AvrokNative. */
public class AvrokNativeBridge {
    private final MainActivity activity;

    AvrokNativeBridge(MainActivity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public void googleSignIn(String serverClientId) {
        activity.runOnUiThread(() -> activity.startGoogleSignIn(serverClientId));
    }

    @JavascriptInterface
    public void saveFile(String base64, String filename, String mimeType, boolean open) {
        activity.saveFile(base64, filename, mimeType, open);
    }
}
