package com.sabbogota.idiger;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    /** The cards' near-black, which the tab bar has too: it goes on under the phone's own bar. */
    private static final int CARD = 0xFF0A0B0B;

    /** The status bar's height, in the page's pixels: the map runs under it, the first card starts under it. */
    private volatile float top;

    /** window.SabInsets.top(), for the page to have it before it draws (src/main.tsx). */
    private final class StatusBar {
        @JavascriptInterface
        public float top() {
            return top;
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(RainAlertsPlugin.class);
        registerPlugin(FeelPlugin.class);
        super.onCreate(savedInstanceState);
        final WebView web = getBridge().getWebView();
        web.getSettings().setTextZoom(100); // Nova's type is set to the pixel; the phone's font size would break its layout
        web.addJavascriptInterface(new StatusBar(), "SabInsets");
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(CARD);
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setAppearanceLightStatusBars(false);
        bars.setAppearanceLightNavigationBars(false);
        final View content = findViewById(android.R.id.content);
        content.getRootView().setBackgroundColor(CARD);
        ViewCompat.setOnApplyWindowInsetsListener(content, (v, windowInsets) -> {
            Insets i = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            v.setPadding(i.left, 0, i.right, i.bottom);
            top = i.top / getResources().getDisplayMetrics().density;
            web.post(() -> web.evaluateJavascript("window.dispatchEvent(new Event('sab-insets'))", null));
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(content);
    }
}
