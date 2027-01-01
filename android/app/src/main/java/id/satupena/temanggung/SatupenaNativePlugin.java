package id.satupena.temanggung;

import android.Manifest;
import android.app.Activity;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import androidx.fragment.app.FragmentActivity;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.concurrent.Executor;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(
    name = "SatupenaNative",
    permissions = {
        @Permission(
            alias = "notifications",
            strings = { Manifest.permission.POST_NOTIFICATIONS }
        ),
        @Permission(
            alias = "camera",
            strings = { Manifest.permission.CAMERA }
        ),
        @Permission(
            alias = "storageLegacy",
            strings = {
                Manifest.permission.WRITE_EXTERNAL_STORAGE,
                Manifest.permission.READ_EXTERNAL_STORAGE
            }
        ),
        @Permission(
            alias = "storageMedia",
            strings = { Manifest.permission.READ_MEDIA_IMAGES }
        )
    }
)
public class SatupenaNativePlugin extends Plugin {

    private File pendingPhotoFile;
    private final ExecutorService downloadExecutor = Executors.newSingleThreadExecutor();

    private int getAllowedAuthenticators(boolean allowDeviceCredential) {
        if (allowDeviceCredential && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            return BiometricManager.Authenticators.BIOMETRIC_STRONG
                | BiometricManager.Authenticators.BIOMETRIC_WEAK
                | BiometricManager.Authenticators.DEVICE_CREDENTIAL;
        }
        return BiometricManager.Authenticators.BIOMETRIC_STRONG
            | BiometricManager.Authenticators.BIOMETRIC_WEAK;
    }

    private String mapBiometricStatus(int canAuth) {
        switch (canAuth) {
            case BiometricManager.BIOMETRIC_SUCCESS:
                return "AVAILABLE";
            case BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE:
                return "NO_HARDWARE";
            case BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE:
                return "HW_UNAVAILABLE";
            case BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED:
                return "NONE_ENROLLED";
            default:
                return "UNAVAILABLE";
        }
    }

    private boolean isNotificationsGranted(Context ctx) {
        boolean systemEnabled = NotificationManagerCompat.from(ctx).areNotificationsEnabled();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            return systemEnabled;
        }
        boolean permGranted =
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED;
        return permGranted && systemEnabled;
    }

    private boolean isStorageGranted(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_MEDIA_IMAGES)
                == PackageManager.PERMISSION_GRANTED;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            return ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_EXTERNAL_STORAGE)
                == PackageManager.PERMISSION_GRANTED;
        }
        return ContextCompat.checkSelfPermission(ctx, Manifest.permission.WRITE_EXTERNAL_STORAGE)
            == PackageManager.PERMISSION_GRANTED;
    }

    @PluginMethod
    public void getPermissionStatus(PluginCall call) {
        Context ctx = getContext();
        BiometricManager manager = BiometricManager.from(ctx);
        int canAuth = manager.canAuthenticate(getAllowedAuthenticators(true));
        boolean biometricAvailable = (canAuth == BiometricManager.BIOMETRIC_SUCCESS);

        boolean cameraGranted =
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.CAMERA)
                == PackageManager.PERMISSION_GRANTED;

        String versionName = "";
        long versionCode = 0L;
        try {
            PackageInfo info = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            if (info.versionName != null) {
                versionName = info.versionName;
            }
            versionCode = PackageInfoCompat.getLongVersionCode(info);
        } catch (Exception ignored) {
            // Abaikan bila metadata paket tidak terbaca
        }

        JSObject ret = new JSObject();
        ret.put("notifications", isNotificationsGranted(ctx));
        ret.put("camera", cameraGranted);
        ret.put("storage", isStorageGranted(ctx));
        ret.put("biometricAvailable", biometricAvailable);
        ret.put("biometricStatus", mapBiometricStatus(canAuth));
        ret.put("versionName", versionName);
        ret.put("versionCode", versionCode);
        ret.put("packageName", ctx.getPackageName());
        call.resolve(ret);
    }

    @PluginMethod
    public void checkBiometric(PluginCall call) {
        Context ctx = getContext();
        PackageManager pm = ctx.getPackageManager();
        boolean hasFingerprint = pm.hasSystemFeature(PackageManager.FEATURE_FINGERPRINT);
        boolean hasFace = pm.hasSystemFeature(PackageManager.FEATURE_FACE);

        BiometricManager manager = BiometricManager.from(ctx);
        int canAuth = manager.canAuthenticate(getAllowedAuthenticators(true));
        boolean available = (canAuth == BiometricManager.BIOMETRIC_SUCCESS);

        JSObject ret = new JSObject();
        ret.put("available", available);
        ret.put("hasFingerprint", hasFingerprint);
        ret.put("hasFace", hasFace);
        ret.put("status", mapBiometricStatus(canAuth));
        call.resolve(ret);
    }

    @PluginMethod
    public void authenticateBiometric(PluginCall call) {
        final String title = call.getString("title", "Verifikasi Satupena Pengurus");
        final String subtitle = call.getString("subtitle", "Gunakan sidik jari atau wajah perangkat");
        final String description = call.getString("description", "");
        final boolean allowDeviceCredential = Boolean.TRUE.equals(
            call.getBoolean("allowDeviceCredential", true)
        );

        FragmentActivity activity = getActivity();
        if (activity == null) {
            JSObject ret = new JSObject();
            ret.put("verified", false);
            ret.put("error", "Activity belum siap.");
            call.resolve(ret);
            return;
        }

        activity.runOnUiThread(() -> {
            try {
                BiometricManager manager = BiometricManager.from(activity);
                int authenticators = getAllowedAuthenticators(allowDeviceCredential);

                int canAuth = manager.canAuthenticate(authenticators);
                if (canAuth != BiometricManager.BIOMETRIC_SUCCESS) {
                    JSObject ret = new JSObject();
                    ret.put("verified", false);
                    ret.put("error",
                        canAuth == BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED
                            ? "Sidik jari atau kunci layar belum didaftarkan di Pengaturan HP Anda."
                            : "Sensor biometrik tidak tersedia di perangkat ini."
                    );
                    call.resolve(ret);
                    return;
                }

                Executor executor = ContextCompat.getMainExecutor(activity);
                BiometricPrompt prompt = new BiometricPrompt(
                    activity,
                    executor,
                    new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                            JSObject ret = new JSObject();
                            ret.put("verified", true);
                            call.resolve(ret);
                        }

                        @Override
                        public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
                            JSObject ret = new JSObject();
                            ret.put("verified", false);
                            ret.put("error", errString.toString());
                            call.resolve(ret);
                        }

                        @Override
                        public void onAuthenticationFailed() {
                            // Biarkan pengguna mencoba ulang sampai dialog selesai
                        }
                    }
                );

                BiometricPrompt.PromptInfo.Builder builder = new BiometricPrompt.PromptInfo.Builder()
                    .setTitle(title)
                    .setSubtitle(subtitle)
                    .setAllowedAuthenticators(authenticators);

                if (!description.isEmpty()) {
                    builder.setDescription(description);
                }

                if (!(allowDeviceCredential && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R)) {
                    builder.setNegativeButtonText("Batal");
                }

                prompt.authenticate(builder.build());
            } catch (Exception e) {
                JSObject ret = new JSObject();
                ret.put("verified", false);
                ret.put("error", e.getMessage() != null ? e.getMessage() : "Verifikasi biometrik gagal.");
                call.resolve(ret);
            }
        });
    }

    @PluginMethod
    public void requestCameraPermission(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.CAMERA)
                == PackageManager.PERMISSION_GRANTED) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            ret.put("status", "granted");
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("camera", call, "cameraPermsCallback");
    }

    @PermissionCallback
    private void cameraPermsCallback(PluginCall call) {
        boolean granted =
            ContextCompat.checkSelfPermission(getContext(), Manifest.permission.CAMERA)
                == PackageManager.PERMISSION_GRANTED;
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        ret.put("status", granted ? "granted" : "denied");
        call.resolve(ret);
    }

    @PluginMethod
    public void captureFrontPhoto(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.CAMERA)
                != PackageManager.PERMISSION_GRANTED) {
            requestPermissionForAlias("camera", call, "captureCameraPermsCallback");
            return;
        }
        launchCameraIntent(call);
    }

    @PermissionCallback
    private void captureCameraPermsCallback(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.CAMERA)
                != PackageManager.PERMISSION_GRANTED) {
            JSObject ret = new JSObject();
            ret.put("captured", false);
            ret.put("error", "Izin kamera ditolak. Izinkan akses kamera di Pengaturan HP.");
            call.resolve(ret);
            return;
        }
        launchCameraIntent(call);
    }

    private void launchCameraIntent(PluginCall call) {
        try {
            Context ctx = getContext();
            File photoFile = File.createTempFile("satupena_face_", ".jpg", ctx.getCacheDir());
            pendingPhotoFile = photoFile;
            Uri photoUri = FileProvider.getUriForFile(
                ctx,
                ctx.getPackageName() + ".fileprovider",
                photoFile
            );

            Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            intent.putExtra(MediaStore.EXTRA_OUTPUT, photoUri);
            intent.putExtra("android.intent.extras.CAMERA_FACING", 1);
            intent.putExtra("android.intent.extras.LENS_FACING_FRONT", 1);
            intent.putExtra("android.intent.extra.USE_FRONT_CAMERA", true);
            intent.addFlags(
                Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION
            );

            startActivityForResult(call, intent, "handleCapturePhotoResult");
        } catch (Exception e) {
            cleanupPendingPhoto();
            JSObject ret = new JSObject();
            ret.put("captured", false);
            ret.put(
                "error",
                e.getMessage() != null
                    ? "Tidak dapat membuka aplikasi kamera: " + e.getMessage()
                    : "Aplikasi kamera tidak tersedia di perangkat ini."
            );
            call.resolve(ret);
        }
    }

    @ActivityCallback
    private void handleCapturePhotoResult(PluginCall call, ActivityResult result) {
        File photoFile = pendingPhotoFile;
        pendingPhotoFile = null;

        if (call == null) {
            if (photoFile != null && photoFile.exists()) {
                photoFile.delete();
            }
            return;
        }

        if (result.getResultCode() != Activity.RESULT_OK
                || photoFile == null
                || !photoFile.exists()
                || photoFile.length() == 0) {
            if (photoFile != null && photoFile.exists()) {
                photoFile.delete();
            }
            JSObject ret = new JSObject();
            ret.put("captured", false);
            ret.put("error", "Pengambilan foto dibatalkan.");
            call.resolve(ret);
            return;
        }

        try {
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeFile(photoFile.getAbsolutePath(), bounds);

            int maxDim = Math.max(bounds.outWidth, bounds.outHeight);
            int sampleSize = 1;
            while (maxDim / sampleSize > 720) {
                sampleSize *= 2;
            }

            BitmapFactory.Options decodeOpts = new BitmapFactory.Options();
            decodeOpts.inSampleSize = sampleSize;
            Bitmap decoded = BitmapFactory.decodeFile(photoFile.getAbsolutePath(), decodeOpts);
            if (decoded == null) {
                throw new IllegalStateException("Gagal membaca hasil foto kamera.");
            }

            int width = decoded.getWidth();
            int height = decoded.getHeight();
            int targetMax = 640;
            Bitmap finalBitmap = decoded;
            if (Math.max(width, height) > targetMax) {
                float scale = (float) targetMax / (float) Math.max(width, height);
                int scaledW = Math.max(1, Math.round(width * scale));
                int scaledH = Math.max(1, Math.round(height * scale));
                finalBitmap = Bitmap.createScaledBitmap(decoded, scaledW, scaledH, true);
                if (finalBitmap != decoded) {
                    decoded.recycle();
                }
            }

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            finalBitmap.compress(Bitmap.CompressFormat.JPEG, 85, out);
            finalBitmap.recycle();

            String b64 = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
            JSObject ret = new JSObject();
            ret.put("captured", true);
            ret.put("dataUrl", "data:image/jpeg;base64," + b64);
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("captured", false);
            ret.put("error", "Gagal memproses foto wajah.");
            call.resolve(ret);
        } finally {
            if (photoFile.exists()) {
                photoFile.delete();
            }
        }
    }

    private void cleanupPendingPhoto() {
        if (pendingPhotoFile != null && pendingPhotoFile.exists()) {
            pendingPhotoFile.delete();
        }
        pendingPhotoFile = null;
    }

    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            boolean enabled = NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
            JSObject ret = new JSObject();
            ret.put("granted", enabled);
            ret.put("status", enabled ? "granted" : "denied");
            call.resolve(ret);
            return;
        }

        if (getPermissionState("notifications") == PermissionState.GRANTED) {
            boolean enabled = NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
            JSObject ret = new JSObject();
            ret.put("granted", enabled);
            ret.put("status", enabled ? "granted" : "denied");
            call.resolve(ret);
            return;
        }

        requestPermissionForAlias("notifications", call, "notificationsPermsCallback");
    }

    @PermissionCallback
    private void notificationsPermsCallback(PluginCall call) {
        boolean granted =
            getPermissionState("notifications") == PermissionState.GRANTED &&
            NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        ret.put("status", granted ? "granted" : "denied");
        call.resolve(ret);
    }

    private boolean canPostNotifications(Context ctx) {
        if (!NotificationManagerCompat.from(ctx).areNotificationsEnabled()) {
            return false;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED;
        }
        return true;
    }

    private void postProgressNotification(
        Context ctx,
        int notifId,
        String title,
        String message,
        int progress,
        boolean indeterminate
    ) {
        if (!canPostNotifications(ctx)) {
            return;
        }
        int clamped = Math.max(0, Math.min(100, progress));
        String contentText =
            (message != null && !message.isEmpty())
                ? message + " (" + clamped + "%)"
                : clamped + "% selesai";

        NotificationCompat.Builder builder =
            new NotificationCompat.Builder(ctx, MainActivity.DOWNLOAD_CHANNEL_ID)
                .setSmallIcon(android.R.drawable.stat_sys_download)
                .setContentTitle(title != null && !title.isEmpty() ? title : "Mengunduh berkas...")
                .setContentText(contentText)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setProgress(100, clamped, indeterminate);

        try {
            NotificationManagerCompat.from(ctx).notify(notifId, builder.build());
        } catch (SecurityException ignored) {
            // Izin notifikasi dicabut saat proses berlangsung
        }
    }

    private void postCompletionNotification(
        Context ctx,
        int progressNotifId,
        String displayTitle,
        String relativePath,
        Uri savedUri,
        String mimeType
    ) {
        NotificationManagerCompat nm = NotificationManagerCompat.from(ctx);
        nm.cancel(progressNotifId);
        if (!canPostNotifications(ctx)) {
            return;
        }

        Intent viewIntent = new Intent(Intent.ACTION_VIEW);
        viewIntent.setDataAndType(savedUri, mimeType);
        viewIntent.addFlags(
            Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK
        );
        PendingIntent pendingIntent = PendingIntent.getActivity(
            ctx,
            progressNotifId,
            viewIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String body = (displayTitle != null && !displayTitle.isEmpty() ? displayTitle + "\n" : "")
            + "Tersimpan di: " + relativePath;

        NotificationCompat.Builder builder =
            new NotificationCompat.Builder(ctx, MainActivity.NOTIFICATION_CHANNEL_ID)
                .setSmallIcon(android.R.drawable.stat_sys_download_done)
                .setContentTitle("Unduhan Selesai")
                .setContentText("Tersimpan di " + relativePath)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setOngoing(false)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT);

        try {
            nm.notify(progressNotifId + 1000, builder.build());
        } catch (SecurityException ignored) {
            // Abaikan bila izin notifikasi dicabut
        }
    }

    @PluginMethod
    public void requestStoragePermission(PluginCall call) {
        Context ctx = getContext();
        if (isStorageGranted(ctx)) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            ret.put("status", "granted");
            call.resolve(ret);
            return;
        }
        String alias =
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                ? "storageMedia"
                : "storageLegacy";
        requestPermissionForAlias(alias, call, "storagePermsCallback");
    }

    @PermissionCallback
    private void storagePermsCallback(PluginCall call) {
        boolean granted = isStorageGranted(getContext());
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        ret.put("status", granted ? "granted" : "denied");
        call.resolve(ret);
    }

    @PluginMethod
    public void notifyDownloadProgress(PluginCall call) {
        int notifId = call.getInt("downloadId", 4101);
        String title = call.getString("title", "Mengunduh berkas...");
        String message = call.getString("message", "");
        int progress = call.getInt("progress", 0);
        boolean indeterminate = Boolean.TRUE.equals(call.getBoolean("indeterminate", false));
        postProgressNotification(getContext(), notifId, title, message, progress, indeterminate);
        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void saveFileToDownloads(PluginCall call) {
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q
                && ContextCompat.checkSelfPermission(ctx, Manifest.permission.WRITE_EXTERNAL_STORAGE)
                    != PackageManager.PERMISSION_GRANTED) {
            requestPermissionForAlias("storageLegacy", call, "saveFileStorageCallback");
            return;
        }
        performSaveFileToDownloads(call);
    }

    @PermissionCallback
    private void saveFileStorageCallback(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q
                && ContextCompat.checkSelfPermission(
                        getContext(),
                        Manifest.permission.WRITE_EXTERNAL_STORAGE
                    ) != PackageManager.PERMISSION_GRANTED) {
            JSObject ret = new JSObject();
            ret.put("saved", false);
            ret.put("error", "Izin penyimpanan ditolak. Izinkan akses penyimpanan di Pengaturan HP.");
            call.resolve(ret);
            return;
        }
        performSaveFileToDownloads(call);
    }

    private void performSaveFileToDownloads(PluginCall call) {
        final Context ctx = getContext().getApplicationContext();
        final String rawName = call.getString("fileName", "satupena-file.pdf");
        final String safeName = rawName != null && !rawName.trim().isEmpty()
            ? rawName.trim().replaceAll("[\\\\/:*?\"<>|]", "-")
            : "satupena-file.pdf";
        final String mimeType = call.getString("mimeType", "application/octet-stream");
        final String contentEncoded = call.getString("contentEncoded", "");
        final int notifId = call.getInt("downloadId", 4101);
        final String displayTitle = call.getString("displayTitle", safeName);

        if (contentEncoded == null || contentEncoded.isEmpty()) {
            JSObject ret = new JSObject();
            ret.put("saved", false);
            ret.put("error", "Data berkas kosong.");
            call.resolve(ret);
            return;
        }

        downloadExecutor.execute(() -> {
            try {
                postProgressNotification(
                    ctx,
                    notifId,
                    displayTitle,
                    "Menyimpan ke penyimpanan ponsel...",
                    88,
                    false
                );

                byte[] bytes = Base64.decode(contentEncoded, Base64.DEFAULT);
                String relativePath = "Download/Satupena/" + safeName;
                Uri savedUri;

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentResolver resolver = ctx.getContentResolver();
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                    values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
                    values.put(
                        MediaStore.Downloads.RELATIVE_PATH,
                        Environment.DIRECTORY_DOWNLOADS + "/Satupena"
                    );
                    values.put(MediaStore.Downloads.IS_PENDING, 1);

                    savedUri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (savedUri == null) {
                        throw new IllegalStateException("Tidak dapat membuat berkas di folder Download.");
                    }

                    try (OutputStream out = resolver.openOutputStream(savedUri)) {
                        if (out == null) {
                            throw new IllegalStateException("Gagal membuka jalur tulis penyimpanan.");
                        }
                        int chunkSize = 65536;
                        int offset = 0;
                        int lastReported = 88;
                        while (offset < bytes.length) {
                            int len = Math.min(chunkSize, bytes.length - offset);
                            out.write(bytes, offset, len);
                            offset += len;
                            int pct = 90 + Math.min(9, (int) Math.round((offset * 9.0) / bytes.length));
                            if (pct > lastReported) {
                                lastReported = pct;
                                postProgressNotification(
                                    ctx,
                                    notifId,
                                    displayTitle,
                                    "Menyimpan berkas...",
                                    pct,
                                    false
                                );
                            }
                        }
                        out.flush();
                    } catch (Exception writeErr) {
                        resolver.delete(savedUri, null, null);
                        throw writeErr;
                    }

                    ContentValues doneValues = new ContentValues();
                    doneValues.put(MediaStore.Downloads.IS_PENDING, 0);
                    resolver.update(savedUri, doneValues, null, null);
                } else {
                    File downloadsRoot = Environment.getExternalStoragePublicDirectory(
                        Environment.DIRECTORY_DOWNLOADS
                    );
                    File satupenaDir = new File(downloadsRoot, "Satupena");
                    if (!satupenaDir.exists() && !satupenaDir.mkdirs()) {
                        throw new IllegalStateException("Gagal membuat folder Download/Satupena.");
                    }
                    File outFile = new File(satupenaDir, safeName);
                    try (FileOutputStream out = new FileOutputStream(outFile)) {
                        int chunkSize = 65536;
                        int offset = 0;
                        int lastReported = 88;
                        while (offset < bytes.length) {
                            int len = Math.min(chunkSize, bytes.length - offset);
                            out.write(bytes, offset, len);
                            offset += len;
                            int pct = 90 + Math.min(9, (int) Math.round((offset * 9.0) / bytes.length));
                            if (pct > lastReported) {
                                lastReported = pct;
                                postProgressNotification(
                                    ctx,
                                    notifId,
                                    displayTitle,
                                    "Menyimpan berkas...",
                                    pct,
                                    false
                                );
                            }
                        }
                        out.flush();
                    }
                    MediaScannerConnection.scanFile(
                        ctx,
                        new String[] { outFile.getAbsolutePath() },
                        new String[] { mimeType },
                        null
                    );
                    savedUri = FileProvider.getUriForFile(
                        ctx,
                        ctx.getPackageName() + ".fileprovider",
                        outFile
                    );
                }

                postCompletionNotification(
                    ctx,
                    notifId,
                    displayTitle,
                    relativePath,
                    savedUri,
                    mimeType
                );

                JSObject ret = new JSObject();
                ret.put("saved", true);
                ret.put("fileName", safeName);
                ret.put("relativePath", relativePath);
                ret.put("uri", savedUri.toString());
                call.resolve(ret);
            } catch (Exception e) {
                NotificationManagerCompat.from(ctx).cancel(notifId);
                if (canPostNotifications(ctx)) {
                    NotificationCompat.Builder errBuilder =
                        new NotificationCompat.Builder(ctx, MainActivity.NOTIFICATION_CHANNEL_ID)
                            .setSmallIcon(android.R.drawable.stat_notify_error)
                            .setContentTitle("Unduhan Gagal")
                            .setContentText(
                                e.getMessage() != null ? e.getMessage() : "Gagal menyimpan berkas."
                            )
                            .setAutoCancel(true);
                    try {
                        NotificationManagerCompat.from(ctx).notify(notifId + 1000, errBuilder.build());
                    } catch (SecurityException ignored) {
                        // Abaikan
                    }
                }
                JSObject ret = new JSObject();
                ret.put("saved", false);
                ret.put("error", e.getMessage() != null ? e.getMessage() : "Gagal menyimpan berkas.");
                call.resolve(ret);
            }
        });
    }

    @PluginMethod
    public void openAppNotificationSettings(PluginCall call) {
        Context ctx = getContext();
        Intent intent;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, ctx.getPackageName());
        } else {
            intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
                .setData(Uri.fromParts("package", ctx.getPackageName(), null));
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Context ctx = getContext();
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
            .setData(Uri.fromParts("package", ctx.getPackageName(), null));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(intent);
        call.resolve();
    }
}
