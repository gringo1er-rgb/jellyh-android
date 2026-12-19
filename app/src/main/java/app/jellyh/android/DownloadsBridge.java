package app.jellyh.android;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.DocumentsContract;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Pont de téléchargement pour l'onglet « Téléchargements » du client Android.
 * Les fichiers sont écrits soit dans le dossier privé de l'app (défaut), soit
 * dans un dossier choisi par l'utilisateur via l'explorateur système (SAF).
 * L'état est persisté en SharedPreferences ; la page web reçoit des évènements
 * JSON via window.jellyhDlEvent.
 */
public final class DownloadsBridge {
    private static final int REQ_TREE = 4711;
    private static final String PREFS = "jellyh_dl";

    private final Activity activity;
    private final WebView web;
    private final SharedPreferences prefs;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService pool = Executors.newSingleThreadExecutor();
    private final Map<String, Boolean> cancelled = new HashMap<>();
    private final JSONArray items = new JSONArray();

    DownloadsBridge(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
        this.prefs = activity.getSharedPreferences(PREFS, 0);
        synchronized (items) {
            try {
                String saved = prefs.getString("items", "[]");
                JSONArray arr = new JSONArray(saved);
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject o = arr.getJSONObject(i);
                    // Une reprise après redémarrage laisse les téléchargements interrompus en erreur.
                    if ("downloading".equals(o.optString("state"))) o.put("state", "error").put("error", "interrompu");
                    items.put(o);
                }
            } catch (Exception e) { /* état illisible : on repart à vide */ }
        }
    }

    // ---- API JS ----

    @JavascriptInterface public String capabilities() { return "1"; }

    @JavascriptInterface public String list() {
        synchronized (items) { return items.toString(); }
    }

    @JavascriptInterface public String folder() {
        String tree = prefs.getString("tree", null);
        if (tree != null) {
            try { return Uri.decode(DocumentsContract.getTreeDocumentId(Uri.parse(tree))); }
            catch (Exception e) { return tree; }
        }
        return defaultDir().getAbsolutePath();
    }

    @JavascriptInterface public void pickFolder() {
        main.post(() -> {
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
            String tree = prefs.getString("tree", null);
            if (tree != null) intent.setDataAndType(Uri.parse(tree), "document/tree");
            try { activity.startActivityForResult(intent, REQ_TREE); }
            catch (Exception e) { emitSimple("error", "message", "explorateur indisponible"); }
        });
    }

    @JavascriptInterface public void start(String id, String name, String url, String token) {
        if (id == null || id.isEmpty()) return;
        if (url != null) url = url.trim().replace(" ", "%20");
        if (url == null || !url.startsWith("http")) {
            JSONObject bad;
            synchronized (items) {
                bad = find(id);
                if (bad == null) {
                    bad = new JSONObject();
                    try { bad.put("id", id).put("name", name == null || name.isEmpty() ? "Téléchargement" : name).put("url", "").put("progress", 0); items.put(bad); } catch (Exception e) { return; }
                }
                try { bad.put("state", "error").put("error", "URL de téléchargement non fournie par la page"); } catch (Exception e) { return; }
                persist();
            }
            emitSimple("removed", null, null); // force un refresh de la liste côté page
            return;
        }
        JSONObject entry;
        synchronized (items) {
            entry = find(id);
            if (entry == null) {
                entry = new JSONObject();
                try {
                    entry.put("id", id).put("name", name == null || name.isEmpty() ? "Téléchargement" : name).put("url", url).put("progress", 0);
                    items.put(entry);
                } catch (Exception e) { return; }
            }
            try { entry.put("state", "downloading").put("progress", 0).put("error", JSONObject.NULL); } catch (Exception e) { }
            persist();
        }
        cancelled.remove(id);
        final String fname = entry.optString("name", "telechargement");
        final String furl = url;
        final String ftok = token == null ? "" : token;
        pool.execute(() -> download(id, fname, furl, ftok));
    }

    @JavascriptInterface public void cancel(String id) {
        cancelled.put(id, true);
        remove(id);
    }

    @JavascriptInterface public void remove(String id) {
        synchronized (items) {
            for (int i = 0; i < items.length(); i++) {
                JSONObject o = items.optJSONObject(i);
                if (o != null && id.equals(o.optString("id"))) {
                    deleteTarget(o);
                    items.remove(i);
                    persist();
                    break;
                }
            }
        }
        emitSimple("removed", "id", id);
    }

    // ---- Activity hooks ----

    void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode != REQ_TREE || resultCode != Activity.RESULT_OK || data == null || data.getData() == null) return;
        Uri tree = data.getData();
        try {
            activity.getContentResolver().takePersistableUriPermission(tree,
                Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            prefs.edit().putString("tree", tree.toString()).apply();
            emitSimple("folder", "folder", folder());
        } catch (Exception e) {
            emitSimple("error", "message", "dossier refusé");
        }
    }

    // ---- téléchargement ----

    private void download(String id, String name, String url, String token) {
        long total = -1;
        try {
            HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(30000);
            conn.setInstanceFollowRedirects(true);
            // Jellyfin ≥ 10.9 ignore l'api_key en query : seule l'en-tête MediaBrowser authentifie la requête.
            if (token != null && !token.isEmpty()) {
                conn.setRequestProperty("Authorization", "MediaBrowser Client=\"JellyH Android\", Device=\"Android\", DeviceId=\"jellyh\", Token=\"" + token + "\"");
            }
            int code = conn.getResponseCode();
            if (code < 200 || code >= 400) throw new IOException("HTTP " + code);
            total = conn.getContentLength();
            String ctype = conn.getContentType() == null ? "" : conn.getContentType();
            String ext = ctype.contains("matroska") ? ".mkv" : ctype.contains("webm") ? ".webm" : ctype.contains("mp4") ? ".mp4" : ".bin";
            String safe = name.replaceAll("[/\\\\:*?\"<>|]", "_");
            long got = 0, lastEmit = 0;
            String tree = prefs.getString("tree", null);
            OutputStream out;
            String target;
            if (tree != null) {
                Uri treeUri = Uri.parse(tree);
                Uri parent = treeUri;
                try {
                    // La forme canonique attendue par la plupart des fournisseurs : l'URI « document » racine de l'arbre.
                    parent = DocumentsContract.buildDocumentUriUsingTree(treeUri, DocumentsContract.getTreeDocumentId(treeUri));
                } catch (Exception e) { parent = treeUri; }
                Uri doc = null;
                String docErr = null;
                for (String mime : new String[] { ctype, "application/octet-stream", "video/*" }) {
                    if (mime == null || mime.isEmpty()) continue;
                    try { doc = DocumentsContract.createDocument(activity.getContentResolver(), parent, mime, safe + ext); if (doc != null) break; }
                    catch (Exception e) { docErr = e.getClass().getSimpleName() + ": " + e.getMessage(); }
                }
                if (doc == null) throw new IOException("dossier refusé par l'explorateur" + (docErr == null ? "" : " (" + docErr + ")") + " — choisis-en un autre avec « Changer… »");
                out = activity.getContentResolver().openOutputStream(doc);
                target = doc.toString();
            } else {
                File dir = defaultDir();
                if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("dossier inaccessible");
                File f = new File(dir, safe + ext);
                int n = 1;
                while (f.exists()) { f = new File(dir, safe + " (" + (n++) + ")" + ext); }
                out = new FileOutputStream(f);
                target = f.getAbsolutePath();
            }
            setState(id, "downloading", 0, target, null);
            byte[] buf = new byte[64 * 1024];
            try (InputStream in = conn.getInputStream()) {
                int r;
                while ((r = in.read(buf)) > 0) {
                    if (Boolean.TRUE.equals(cancelled.get(id))) { out.close(); deleteTarget(find(id)); return; }
                    out.write(buf, 0, r);
                    got += r;
                    int progress = total > 0 ? (int) (got * 100 / total) : 0;
                    long now = System.currentTimeMillis();
                    if (now - lastEmit > 250) { lastEmit = now; setState(id, "downloading", progress, null, null); }
                }
            }
            out.close();
            if (tree == null) { /* fichier déjà au bon nom */ }
            setState(id, "done", 100, null, null);
            conn.disconnect();
        } catch (java.net.MalformedURLException me) {
            setState(id, "error", 0, null, "URL invalide (" + safeUrl(url) + ")");
        } catch (Exception e) {
            String m = e.getMessage() == null ? e.getClass().getSimpleName() : e.getClass().getSimpleName() + ": " + e.getMessage();
            StackTraceElement[] st = e.getStackTrace();
            if (st.length > 0) m += " @" + st[0].getFileName() + ":" + st[0].getLineNumber();
            setState(id, "error", 0, null, m + " [" + safeUrl(url) + "]");
        } finally {
            cancelled.remove(id);
        }
    }

    private static String safeUrl(String url) {
        int q = url.indexOf('?');
        return q > 0 ? url.substring(0, q) : url;
    }

    private void setState(String id, String state, int progress, String target, String error) {
        synchronized (items) {
            JSONObject o = find(id);
            if (o == null) return;
            try {
                o.put("state", state).put("progress", progress);
                if (target != null) o.put("target", target);
                o.put("error", error == null ? JSONObject.NULL : error);
            } catch (Exception e) { return; }
            persist();
        }
        try {
            JSONObject o = new JSONObject().put("type", "dl").put("id", id).put("state", state).put("progress", progress);
            if (error != null) o.put("error", error);
            emit(o);
        } catch (Exception e) { /* jamais bloquant */ }
    }

    private JSONObject find(String id) {
        for (int i = 0; i < items.length(); i++) {
            JSONObject o = items.optJSONObject(i);
            if (o != null && id.equals(o.optString("id"))) return o;
        }
        return null;
    }

    private void deleteTarget(JSONObject entry) {
        if (entry == null) return;
        String target = entry.optString("target", "");
        try {
            if (target.startsWith("content://")) activity.getContentResolver().delete(Uri.parse(target), null, null);
            else if (!target.isEmpty()) new File(target).delete();
        } catch (Exception e) { /* fichier déjà parti */ }
    }

    private File defaultDir() {
        File base = activity.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (base == null) base = activity.getFilesDir();
        return new File(base, "JellyH");
    }

    private void persist() {
        prefs.edit().putString("items", items.toString()).apply();
    }

    private void emitSimple(String type, String key, String value) {
        try {
            JSONObject o = new JSONObject().put("type", type);
            if (key != null) o.put(key, value);
            emit(o);
        } catch (Exception e) { /* jamais bloquant */ }
    }

    private void emit(JSONObject payload) {
        final String js = "window.jellyhDlEvent&&window.jellyhDlEvent(" + payload + ")";
        main.post(() -> {
            try { web.evaluateJavascript(js, null); } catch (Exception e) { /* webview morte */ }
        });
    }
}
