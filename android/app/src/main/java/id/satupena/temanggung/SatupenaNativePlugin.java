package id.satupena.temanggung;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.concurrent.Executor;

@CapacitorPlugin(
    name = "SatupenaNative",
    permissions = {
        @Permission(
            alias = "notifications",
            strings = { Manifest.permission.POST_NOTIFICATIONS }
        )
    }
)
public class SatupenaNativePlugin extends Plugin {

    @PluginMethod
    public void checkBiometric(PluginCall call) {
        Context ctx = getContext();
        PackageManager pm = ctx.getPackageManager();
        boolean hasFingerprint = pm.hasSystemFeature(PackageManager.FEATURE_FINGERPRINT);
        boolean hasFace = pm.hasSystemFeature(PackageManager.FEATURE_FACE);

        BiometricManager manager = BiometricManager.from(ctx);
        int authenticators =
            BiometricManager.Authenticators.BIOMETRIC_STRONG |
            BiometricManager.Authenticators.BIOMETRIC_WEAK;
        int canAuth = manager.canAuthenticate(authenticators);
        boolean available = (canAuth == BiometricManager.BIOMETRIC_SUCCESS);

        String status;
        switch (canAuth) {
            case BiometricManager.BIOMETRIC_SUCCESS:
                status = "AVAILABLE";
                break;
            case BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE:
                status = "NO_HARDWARE";
                break;
            case BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE:
                status = "HW_UNAVAILABLE";
                break;
            case BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED:
                status = "NONE_ENROLLED";
                break;
            default:
                status = "UNAVAILABLE";
                break;
        }

        JSObject ret = new JSObject();
        ret.put("available", available);
        ret.put("hasFingerprint", hasFingerprint);
        ret.put("hasFace", hasFace);
        ret.put("status", status);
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
                int authenticators = allowDeviceCredential && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                    ? (BiometricManager.Authenticators.BIOMETRIC_STRONG
                        | BiometricManager.Authenticators.BIOMETRIC_WEAK
                        | BiometricManager.Authenticators.DEVICE_CREDENTIAL)
                    : (BiometricManager.Authenticators.BIOMETRIC_STRONG
                        | BiometricManager.Authenticators.BIOMETRIC_WEAK);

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
