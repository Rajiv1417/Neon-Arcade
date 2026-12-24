package com.rajiv.neonarcade;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Updates the app from inside the app (same way as CouchBox): the new APK goes into the app's own
 * cache, straight to Android's installer, and is deleted right after. Nothing lands in Downloads.
 * Events: updProgress {pct}, updState {s: 'installing' | 'cancelled' | 'error', msg}.
 */
@CapacitorPlugin(name = "NeonUpdate")
public class NeonUpdatePlugin extends Plugin {
    private static final String FROM = "https://github.com/Rajiv1417/Neon-Arcade/releases/";
    private static volatile NeonUpdatePlugin active;
    private volatile boolean busy = false;

    @Override
    public void load() {
        active = this;
        new Thread(this::clean).start();   // left over if the app was closed mid-download
    }

    private File dir() { return new File(getContext().getCacheDir(), "updates"); }

    private void clean() {
        if (busy) return;
        File[] old = dir().listFiles();
        if (old != null) for (File f : old) f.delete();
    }

    private void state(String s, String msg) {
        JSObject j = new JSObject();
        j.put("s", s);
        j.put("msg", msg == null ? "" : msg);
        notifyListeners("updState", j);
    }

    /** Newest build number, read from where /releases/latest points: GitHub's API allows only 60 asks an hour per network. */
    @PluginMethod
    public void latest(PluginCall call) {
        new Thread(() -> {
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(FROM + "latest").openConnection();
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(10000);
                c.setReadTimeout(10000);
                c.setRequestProperty("User-Agent", "NeonArcade-updater");
                String to = c.getHeaderField("Location");
                String tag = to == null ? "" : to.substring(to.lastIndexOf('/') + 1);
                int n = tag.matches("apk-\\d+") ? Integer.parseInt(tag.substring(4)) : 0;
                if (n == 0) throw new IOException("no release found");
                JSObject r = new JSObject();
                r.put("n", n);
                r.put("url", FROM + "download/" + tag + "/NeonArcade.apk");
                call.resolve(r);
            } catch (Exception e) {
                call.reject(e.getMessage());
            } finally {
                if (c != null) c.disconnect();
            }
        }, "neon-latest").start();
    }

    @PluginMethod
    public void canInstall(PluginCall call) {
        JSObject r = new JSObject();
        r.put("ok", Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls());
        call.resolve(r);
    }

    /** Opens the "install unknown apps" switch for this app. */
    @PluginMethod
    public void askPermission(PluginCall call) {
        String[] screens = { Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Settings.ACTION_SECURITY_SETTINGS, Settings.ACTION_SETTINGS };
        for (String s : screens) {
            try {
                Intent i = new Intent(s);
                if (s.equals(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES)) i.setData(Uri.parse("package:" + getContext().getPackageName()));
                getActivity().startActivity(i);
                call.resolve();
                return;
            } catch (Exception ignored) {
                // try the next screen
            }
        }
        call.reject("no settings screen");
    }

    @PluginMethod
    public void install(PluginCall call) {
        final String url = call.getString("url", "");
        final long size = call.getData().optLong("size", -1);
        if (url == null || !url.startsWith(FROM)) { call.reject("wrong address"); return; }
        if (busy) { call.resolve(); return; }
        busy = true;
        call.resolve();
        new Thread(() -> {
            File apk = null;
            try {
                apk = download(url, size);
                state("installing", null);
                commit(apk);
            } catch (Exception e) {
                state("error", e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName());
            } finally {
                if (apk != null) apk.delete();   // the installer has its own copy now
                busy = false;
            }
        }, "neon-update").start();
    }

    private File download(String url, long size) throws IOException {
        File dir = dir();
        dir.mkdirs();
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
        File out = new File(dir, "update.apk");
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setInstanceFollowRedirects(true);
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setRequestProperty("User-Agent", "NeonArcade-updater");
        try {
            if (c.getResponseCode() != 200) throw new IOException("download answered " + c.getResponseCode());
            long total = size > 0 ? size : c.getContentLength(), done = 0;
            int last = -1, n;
            byte[] buf = new byte[64 * 1024];
            try (InputStream in = c.getInputStream(); OutputStream o = new FileOutputStream(out)) {
                while ((n = in.read(buf)) >= 0) {
                    o.write(buf, 0, n);
                    done += n;
                    int pct = total > 0 ? (int) (done * 100 / total) : 0;
                    if (pct != last) {
                        last = pct;
                        JSObject j = new JSObject();
                        j.put("pct", pct);
                        notifyListeners("updProgress", j);
                    }
                }
            }
            if (size > 0 && out.length() != size) throw new IOException("download incomplete");
            return out;
        } catch (IOException e) {
            out.delete();
            throw e;
        } finally {
            c.disconnect();
        }
    }

    private void commit(File apk) throws IOException {
        Context ctx = getContext().getApplicationContext();
        PackageInstaller pi = ctx.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(ctx.getPackageName());
        int id = pi.createSession(p);
        try (PackageInstaller.Session s = pi.openSession(id)) {
            try (InputStream in = new FileInputStream(apk); OutputStream o = s.openWrite("base.apk", 0, apk.length())) {
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) >= 0) o.write(buf, 0, n);
                s.fsync(o);
            }
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            s.commit(PendingIntent.getBroadcast(ctx, id, new Intent(ctx, Result.class), flags).getIntentSender());
        } catch (IOException | RuntimeException e) {
            try { pi.abandonSession(id); } catch (Exception ignored) { }
            throw e;
        }
    }

    /** The installer's answer: shows Android's own "Update this app?" screen when it asks for that. */
    public static class Result extends BroadcastReceiver {
        @Override
        public void onReceive(Context ctx, Intent i) {
            int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            NeonUpdatePlugin a = active;
            if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                @SuppressWarnings("deprecation") Intent ask = i.getParcelableExtra(Intent.EXTRA_INTENT);
                if (ask == null) return;
                ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try { ctx.startActivity(ask); } catch (Exception e) { if (a != null) a.state("error", e.getMessage()); }
            } else if (a != null && st == PackageInstaller.STATUS_FAILURE_ABORTED) a.state("cancelled", null);
            else if (a != null && st != PackageInstaller.STATUS_SUCCESS) a.state("error", i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
        }
    }
}
