package com.sabbogota.idiger;

import android.content.Context;
import android.content.res.Configuration;
import android.os.Build;
import android.webkit.JavascriptInterface;
import java.util.Locale;

/**
 * The app's language: the phone's, or the app's own where it was set apart (Android 13 and later, Settings, Apps,
 * SAB Monitor, Language). Spanish of any region is Spanish, everything else English (src/i18n.ts does the same).
 */
public final class Lang {
    private Lang() {}

    static Locale locale(Context ctx) {
        Configuration now = ctx.getResources().getConfiguration();
        return Build.VERSION.SDK_INT >= 24 ? now.getLocales().get(0) : now.locale;
    }

    /** The words in the language of now. */
    static String t(Context ctx, String es, String en) {
        return "es".equals(locale(ctx).getLanguage()) ? es : en;
    }

    /** window.SabLang.tag(): "es-CO", for the page to pick its words before it draws. */
    public static final class Bridge {
        private final Context ctx;

        Bridge(Context ctx) {
            this.ctx = ctx;
        }

        @JavascriptInterface
        public String tag() {
            return locale(ctx).toLanguageTag();
        }
    }
}
