package com.afreenpoly.mindglitch;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

public final class MainActivity extends Activity {
    private WebView game;
    private static final String BASE = "https://appassets.androidplatform.net/";

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        game = new WebView(this);
        setContentView(game);
        game.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        game.setWebViewClient(new WebViewClient());
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccess(false);
        settings.setBlockNetworkLoads(true);
        // The document embeds every asset. There is no network permission or JavaScript bridge.
        try (InputStream stream = getAssets().open("index.html");
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int n;
            while ((n = stream.read(buffer)) != -1) output.write(buffer, 0, n);
            game.loadDataWithBaseURL(BASE, new String(output.toByteArray(), StandardCharsets.UTF_8),
                    "text/html", null, BASE);
        } catch (IOException ex) {
            throw new IllegalStateException("Bundled game missing", ex);
        }
    }

    @Override protected void onPause() {
        game.evaluateJavascript("if(typeof pause==='function')pause()", null);
        game.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        game.onResume();
    }
    @Override protected void onDestroy() {
        game.destroy();
        super.onDestroy();
    }
}
