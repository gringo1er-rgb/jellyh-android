package app.jellyh.android;

import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.net.URLConnection;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public final class JellyHActivity extends Activity {
    private static final int OBSIDIAN = Color.rgb(7, 9, 17);
    private static final int NAV_BAR = Color.rgb(11, 15, 26);
    private static final String HOST = "appassets.androidplatform.net";
    // Virtual origin: all requests to this host are intercepted, never sent to the network.
    // HTTP origin allows HTTP Jellyfin video and artwork on a private LAN without mixed content.
    private static final String HOME = "http://" + HOST + "/www/index.html";
    private static final String CSP = "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; "
        + "style-src 'self' 'unsafe-inline'; connect-src 'self' http: https: ws: wss:; "
        + "img-src 'self' data: blob: http: https:; media-src 'self' blob: data: http: https:; font-src 'self' data:; "
        + "worker-src 'self' blob:; frame-src https://www.youtube.com https://www.youtube-nocookie.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'";

    private FrameLayout root;
    private WebView web;
    private DownloadsBridge downloads;
    private View video;
    private WebChromeClient.CustomViewCallback videoEnd;
    private boolean backPending;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        applySystemBars();
        root = new FrameLayout(this);
        root.setBackgroundColor(OBSIDIAN);
        web = new WebView(this);
        web.setBackgroundColor(OBSIDIAN);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setSupportMultipleWindows(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        downloads = new DownloadsBridge(this, web);
        web.addJavascriptInterface(downloads, "JellyHDownloads");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return request.isForMainFrame() && !isApp(request.getUrl());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!HOST.equals(url.getHost())) return null;
                if (!isApp(url) || !"GET".equals(request.getMethod())) return missing();
                String path = url.getPath();
                if (path == null || !path.matches("/[A-Za-z0-9._@+/~-]+")) return missing();
                for (String part : path.split("/")) if (part.equals("..") || part.equals(".")) return missing();
                try {
                    String mime = mime(path);
                    Map<String, String> headers = new HashMap<>();
                    headers.put("Content-Security-Policy", CSP);
                    headers.put("X-Content-Type-Options", "nosniff");
                    return new WebResourceResponse(mime, "UTF-8", 200, "OK", headers, getAssets().open("client" + path));
                } catch (IOException e) { return missing(); }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest request) { request.deny(); }
            @Override public void onShowCustomView(View view, CustomViewCallback callback) {
                if (video != null) { callback.onCustomViewHidden(); return; }
                video = view;
                videoEnd = callback;
                web.setVisibility(View.GONE);
                root.addView(view, new FrameLayout.LayoutParams(-1, -1));
                setFullscreen(true);
            }
            @Override public void onHideCustomView() { closeVideo(); }
        });
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::navigateBack);
        }
        if (state == null || web.restoreState(state) == null) web.loadUrl(HOME);
    }

    @SuppressWarnings("deprecation")
    private void applySystemBars() {
        getWindow().setStatusBarColor(OBSIDIAN);
        getWindow().setNavigationBarColor(NAV_BAR);
    }

    @SuppressWarnings("deprecation")
    private void setFullscreen(boolean enable) {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController ctrl = getWindow().getInsetsController();
            if (ctrl != null) {
                if (enable) {
                    ctrl.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                    ctrl.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                } else {
                    ctrl.show(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                }
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(enable ? 5894 : 0);
        }
    }

    private static boolean isApp(Uri url) {
        return "http".equals(url.getScheme()) && HOST.equals(url.getAuthority());
    }

    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private static String mime(String path) {
        String s = path.toLowerCase(Locale.ROOT);
        if (s.endsWith(".js") || s.endsWith(".mjs")) return "application/javascript";
        if (s.endsWith(".css")) return "text/css";
        if (s.endsWith(".json")) return "application/json";
        if (s.endsWith(".wasm")) return "application/wasm";
        if (s.endsWith(".svg")) return "image/svg+xml";
        if (s.endsWith(".woff2")) return "font/woff2";
        if (s.endsWith(".woff")) return "font/woff";
        if (s.endsWith(".ttf")) return "font/ttf";
        String type = URLConnection.guessContentTypeFromName(s);
        return type == null ? "application/octet-stream" : type;
    }

    private void closeVideo() {
        if (video == null) return;
        root.removeView(video);
        video = null;
        web.setVisibility(View.VISIBLE);
        setFullscreen(false);
        WebChromeClient.CustomViewCallback callback = videoEnd;
        videoEnd = null;
        if (callback != null) callback.onCustomViewHidden();
    }

    @Override public void onBackPressed() { navigateBack(); }

    private void navigateBack() {
        if (video != null) { closeVideo(); return; }
        if (backPending) return;
        backPending = true;
        web.evaluateJavascript("window.jellyhAndroidBack?.()", action -> {
            backPending = false;
            if (isFinishing() || isDestroyed() || "\"handled\"".equals(action)) return;
            if ("\"root\"".equals(action)) { moveTaskToBack(true); return; }
            if (web.canGoBack()) web.goBack();
            else if ("\"content\"".equals(action)) web.loadUrl(HOME + "#/home");
            else if ("\"history\"".equals(action)) moveTaskToBack(true);
        });
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, android.content.Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        downloads.onActivityResult(requestCode, resultCode, data);
    }

    @Override protected void onSaveInstanceState(Bundle state) { super.onSaveInstanceState(state); web.saveState(state); }
    @Override protected void onDestroy() {
        closeVideo();
        ((ViewGroup) web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }
}
