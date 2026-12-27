package co.avrok.acs.lite;

import android.Manifest;
import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.TimeUnit;

/**
 * Background update check (same idea as the SKC Physics app). Every few hours it asks GitHub for the
 * newest "build-N" release and shows a notification if N is higher than this APK's version code.
 * A release is only published when the Android code changes, so web-only changes never notify.
 */
public class UpdateChecker {
    private static final String CHANNEL = "app_updates";

    static int myBuild(Context c) {
        try {
            return (int) c.getPackageManager().getPackageInfo(c.getPackageName(), 0).getLongVersionCode();
        } catch (Exception e) {
            return 0;
        }
    }

    static void init(Activity a) {
        try {
            if (Build.VERSION.SDK_INT >= 33
                    && a.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                a.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 4711);
            }
            Constraints net = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
            WorkManager.getInstance(a.getApplicationContext()).enqueueUniquePeriodicWork("avrok-update-check",
                    ExistingPeriodicWorkPolicy.KEEP,
                    new PeriodicWorkRequest.Builder(CheckWorker.class, 6, TimeUnit.HOURS).setConstraints(net).build());
        } catch (Throwable ignored) {
        }
    }

    public static class CheckWorker extends Worker {
        public CheckWorker(Context context, WorkerParameters params) {
            super(context, params);
        }

        @Override
        public Result doWork() {
            try {
                Context c = getApplicationContext();
                HttpURLConnection con = (HttpURLConnection) new URL(
                        "https://api.github.com/repos/mdamirhamza-0000/ACS/releases/latest").openConnection();
                con.setConnectTimeout(15000);
                con.setReadTimeout(15000);
                con.setRequestProperty("Accept", "application/vnd.github+json");
                con.setRequestProperty("User-Agent", "avrok-acs-app");
                if (con.getResponseCode() != 200) return Result.success();
                StringBuilder sb = new StringBuilder();
                try (BufferedReader r = new BufferedReader(new InputStreamReader(con.getInputStream(), "UTF-8"))) {
                    String line;
                    while ((line = r.readLine()) != null) sb.append(line);
                }
                String tag = new JSONObject(sb.toString()).optString("tag_name", "");
                if (!tag.matches("build-\\d+")) return Result.success();
                int latest = Integer.parseInt(tag.substring(6));
                SharedPreferences sp = c.getSharedPreferences("update_checker", Context.MODE_PRIVATE);
                if (latest <= myBuild(c) || latest <= sp.getInt("notified", 0)) return Result.success();

                NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm == null || !nm.areNotificationsEnabled()) return Result.success();
                nm.createNotificationChannel(new NotificationChannel(CHANNEL, "App updates", NotificationManager.IMPORTANCE_HIGH));
                Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
                PendingIntent pi = PendingIntent.getActivity(c, latest, open,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                nm.notify(7001, new Notification.Builder(c, CHANNEL)
                        .setSmallIcon(android.R.drawable.stat_sys_download_done)
                        .setContentTitle("AVROK Cooling System update available")
                        .setContentText("Tap to open the app and update.")
                        .setAutoCancel(true)
                        .setContentIntent(pi)
                        .build());
                sp.edit().putInt("notified", latest).apply();
            } catch (Throwable ignored) {
            }
            return Result.success();
        }
    }
}
