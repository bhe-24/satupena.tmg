package id.satupena.temanggung;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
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
import java.util.concurrent.Executor;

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
        )
    }
)
public class SatupenaNativePlugin extends Plugin {

    private File pendingPhotoFile;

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
