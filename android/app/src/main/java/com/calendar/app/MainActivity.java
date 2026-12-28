package com.calendar.app;

import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.webkit.WebView;
import androidx.core.content.ContextCompat;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.WindowCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** 承接系统启动页，并让原生窗口和日历页面使用同一底色。 */
public class MainActivity extends BridgeActivity {
    // 保留上一次实际显示的主题，供 WebView 还没有加载时使用。
    private static final String APPEARANCE_PREFS = "calendar_appearance";
    private static final String DARK_KEY = "dark";
    private static final String SYSTEM_DARK_KEY = "system_dark";

    // 正常启动以 WebView 首帧为准。前端异常时最多保留 4 秒系统启动页。
    private static final long SPLASH_TIMEOUT_MS = 4000L;
    private boolean firstFrameReady;

    /** 进入系统启动页后直接交给 Capacitor 初始化 WebView。 */
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        long splashDeadline = SystemClock.uptimeMillis() + SPLASH_TIMEOUT_MS;
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        registerPlugin(NativeAppearance.class);
        super.onCreate(savedInstanceState);

        boolean systemDark = isSystemDark();
        SharedPreferences prefs = getSharedPreferences(APPEARANCE_PREFS, MODE_PRIVATE);
        boolean dark = prefs.getBoolean(SYSTEM_DARK_KEY, systemDark) == systemDark
            ? prefs.getBoolean(DARK_KEY, systemDark)
            : systemDark;
        applySurfaceColor(dark);
        splash.setKeepOnScreenCondition(() ->
            bridge != null && !firstFrameReady && SystemClock.uptimeMillis() < splashDeadline
        );
    }

    /** 读取系统深浅色，系统主题变动时优先采用新主题。 */
    private boolean isSystemDark() {
        int mode = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return mode == Configuration.UI_MODE_NIGHT_YES;
    }

    /** 对齐窗口、WebView 和系统栏，恢复应用时也有对应主题底色。 */
    @SuppressWarnings("deprecation")
    private void applySurfaceColor(boolean dark) {
        int color = ContextCompat.getColor(this, dark ? R.color.surface_dark : R.color.surface_light);
        getWindow().setBackgroundDrawableResource(dark ? R.color.surface_dark : R.color.surface_light);
        View content = findViewById(android.R.id.content);
        if (content != null) content.setBackgroundColor(color);
        if (bridge != null) bridge.getWebView().setBackgroundColor(color);
        getWindow().setStatusBarColor(color);
        getWindow().setNavigationBarColor(color);
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())
            .setAppearanceLightStatusBars(!dark);
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())
            .setAppearanceLightNavigationBars(!dark);
    }

    /** 等 WebView 可以画出已挂载的页面，立即交接系统启动页。 */
    private void waitForFirstFrame() {
        if (firstFrameReady || bridge == null) return;
        WebView webView = bridge.getWebView();
        webView.postVisualStateCallback(0L, new WebView.VisualStateCallback() {
            @Override
            public void onComplete(long requestId) {
                firstFrameReady = true;
                webView.invalidate();
            }
        });
    }

    /** 接收网页已解析的实际主题，包括用户手动选定的深浅色。 */
    @CapacitorPlugin(name = "NativeAppearance")
    public static class NativeAppearance extends Plugin {
        /** 在 UI 线程更新原生底色，并写入下一次启动使用的记录。 */
        @PluginMethod
        public void setTheme(PluginCall call) {
            MainActivity activity = (MainActivity) getActivity();
            if (activity == null) {
                call.reject("日历窗口还未就绪");
                return;
            }
            boolean dark = Boolean.TRUE.equals(call.getBoolean(DARK_KEY));
            activity.runOnUiThread(() -> {
                activity.applySurfaceColor(dark);
                activity.waitForFirstFrame();
                activity.getSharedPreferences(APPEARANCE_PREFS, MODE_PRIVATE).edit()
                    .putBoolean(DARK_KEY, dark)
                    .putBoolean(SYSTEM_DARK_KEY, activity.isSystemDark())
                    .apply();
                call.resolve();
            });
        }
    }
}
